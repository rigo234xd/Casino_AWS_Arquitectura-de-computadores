import { Server } from 'socket.io';
import { verifyToken } from './auth.js';
import { adjustUserBalance, addHistoryEntry } from './db.js';
import { createRoom, getRoom, deleteRoomIfEmpty } from './poker/rooms.js';

const roomChannel = (code) => `poker:${code}`;

async function debitForBuyIn(username, amount) {
  try {
    return await adjustUserBalance(username, -amount);
  } catch (err) {
    if (err.name === 'ConditionalCheckFailedException') {
      throw new Error('Saldo insuficiente para ese buy-in');
    }
    throw err;
  }
}

// Cancela el temporizador de turno pendiente de una mesa, si lo hay.
function clearRoomTimer(room) {
  if (room._turnTimeoutHandle) {
    clearTimeout(room._turnTimeoutHandle);
    room._turnTimeoutHandle = null;
  }
}

export function attachPokerSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: '*' },
  });

  // Autenticación: el cliente manda el mismo JWT que usa para la API REST.
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No autenticado'));
      const payload = verifyToken(token);
      socket.data.userId = payload.id;
      socket.data.username = payload.username;
      next();
    } catch {
      next(new Error('Token inválido o expirado'));
    }
  });

  // Envía a cada socket de la mesa su propia vista del estado (oculta las
  // cartas ajenas), y acredita de vuelta al saldo real a quien haya
  // quedado pendiente de retirarse una vez la mano en curso termina.
  function broadcastState(room) {
    const leaving = room.collectPendingLeaves();

    const socketIds = io.sockets.adapter.rooms.get(roomChannel(room.code));
    if (socketIds) {
      for (const socketId of socketIds) {
        const sock = io.sockets.sockets.get(socketId);
        if (sock) sock.emit('poker:state', room.getStateForUser(sock.data.userId));
      }
    }

    leaving.forEach(({ userId, username, stack }) => {
      if (stack <= 0) return;
      adjustUserBalance(username, stack)
        .then(() => addHistoryEntry(userId, {
          juego: 'Poker',
          tipo: 'ganancia',
          monto: stack,
          detalle: `Retiro de la mesa ${room.code}`,
        }))
        .catch((err) => console.error('Error acreditando retiro de poker:', err));
    });

    if (room.isEmpty()) {
      clearRoomTimer(room);
      deleteRoomIfEmpty(room.code);
    } else {
      scheduleTurnTimer(room);
    }
  }

  // Si alguien no actúa a tiempo, la mesa lo pasa automáticamente: pasa si
  // puede (nadie apostó todavía en esta ronda) o se retira. `turnToken` deja
  // registrado a qué turno correspondía este temporizador, así que si el
  // turno ya cambió para cuando dispare (porque el jugador sí actuó a
  // tiempo), simplemente no hace nada.
  function scheduleTurnTimer(room) {
    clearRoomTimer(room);
    if (room.turnSeat === -1 || !room.turnDeadline) return;

    const token = room.turnToken;
    const delay = Math.max(0, room.turnDeadline - Date.now());

    room._turnTimeoutHandle = setTimeout(() => {
      const current = getRoom(room.code);
      if (!current || current.turnToken !== token || current.turnSeat === -1) return;
      const seat = current.seats[current.turnSeat];
      if (!seat) return;
      try {
        const legal = current.getLegalActionsForUser(seat.userId);
        const action = legal && legal.canCheck ? 'check' : 'fold';
        current.act(seat.userId, action);
      } catch (err) {
        console.error('Error en la acción automática por tiempo agotado:', err);
      }
      broadcastState(current);
    }, delay);
  }

  io.on('connection', (socket) => {
    const { userId, username } = socket.data;

    socket.on('poker:create', async ({ buyIn }, ack) => {
      try {
        const amount = Number(buyIn);
        if (!Number.isFinite(amount) || amount <= 0) throw new Error('Buy-in inválido');

        const room = createRoom(userId);
        try {
          await debitForBuyIn(username, amount);
        } catch (err) {
          deleteRoomIfEmpty(room.code);
          throw err;
        }
        await addHistoryEntry(userId, {
          juego: 'Poker',
          tipo: 'apuesta',
          monto: -amount,
          detalle: `Buy-in mesa ${room.code}`,
        });
        room.addPlayer(userId, username, amount);

        socket.join(roomChannel(room.code));
        socket.data.roomCode = room.code;
        ack?.({ ok: true, code: room.code });
        broadcastState(room);
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('poker:join', async ({ code, buyIn }, ack) => {
      try {
        const room = getRoom(code);
        if (!room) throw new Error('Esa mesa no existe');

        const alreadySeated = room.findSeatByUserId(userId) !== -1;
        if (!alreadySeated) {
          const amount = Number(buyIn);
          if (!Number.isFinite(amount) || amount <= 0) throw new Error('Buy-in inválido');
          await debitForBuyIn(username, amount);
          await addHistoryEntry(userId, {
            juego: 'Poker',
            tipo: 'apuesta',
            monto: -amount,
            detalle: `Buy-in mesa ${room.code}`,
          });
          room.addPlayer(userId, username, amount);
        } else {
          // Reconexión: el usuario ya tenía asiento (por ejemplo, se cortó la
          // conexión y volvió a entrar con el mismo código).
          room.markConnected(userId, true);
        }

        socket.join(roomChannel(room.code));
        socket.data.roomCode = room.code;
        ack?.({ ok: true, code: room.code });
        broadcastState(room);
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('poker:start', ({ code }, ack) => {
      try {
        const room = getRoom(code);
        if (!room) throw new Error('Esa mesa no existe');
        if (room.hostUserId !== userId) throw new Error('Solo quien creó la mesa puede iniciar la mano');
        room.startHand();
        ack?.({ ok: true });
        broadcastState(room);
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('poker:action', ({ code, action, amount }, ack) => {
      try {
        const room = getRoom(code);
        if (!room) throw new Error('Esa mesa no existe');
        room.act(userId, action, amount);
        ack?.({ ok: true });
        broadcastState(room);
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('poker:leave', async ({ code }, ack) => {
      try {
        const room = getRoom(code);
        if (!room) return ack?.({ ok: true });

        const stackToReturn = room.requestLeave(userId);
        socket.leave(roomChannel(code));
        socket.data.roomCode = null;

        if (stackToReturn && stackToReturn > 0) {
          await adjustUserBalance(username, stackToReturn);
          await addHistoryEntry(userId, {
            juego: 'Poker',
            tipo: 'ganancia',
            monto: stackToReturn,
            detalle: `Retiro de la mesa ${room.code}`,
          });
        }

        ack?.({ ok: true });
        broadcastState(room);
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    // Si se corta la conexión no se libera el asiento: el jugador puede
    // reconectarse (mismo usuario, mismo código) y retoma su lugar en la
    // mesa. Solo marcamos el asiento como desconectado (visible para los
    // demás) si no queda ninguna otra pestaña/dispositivo del mismo usuario
    // todavía conectado a esa mesa. Si le toca actuar y no vuelve, el
    // temporizador de turno lo pasa automáticamente.
    socket.on('disconnect', () => {
      const code = socket.data.roomCode;
      if (!code) return;
      const room = getRoom(code);
      if (!room) return;

      const socketIds = io.sockets.adapter.rooms.get(roomChannel(code));
      const stillConnected = Boolean(
        socketIds &&
          Array.from(socketIds).some((id) => {
            if (id === socket.id) return false;
            const other = io.sockets.sockets.get(id);
            return other && other.data.userId === userId;
          })
      );
      if (stillConnected) return;

      const idx = room.findSeatByUserId(userId);
      if (idx === -1) return;
      room.markConnected(userId, false);
      broadcastState(room);
    });
  });

  return io;
}
