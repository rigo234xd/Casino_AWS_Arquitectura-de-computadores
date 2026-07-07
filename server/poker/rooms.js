import { PokerRoom } from './room.js';

// Registro en memoria de mesas activas. Se pierde si el servidor se
// reinicia (por ejemplo al redeployar) — aceptado como simplificación
// inicial para jugar entre amigos.
const rooms = new Map();

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I para evitar confusiones

function generateCode() {
  let code;
  do {
    code = Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  } while (rooms.has(code));
  return code;
}

export function createRoom(hostUserId) {
  const code = generateCode();
  const room = new PokerRoom(code, hostUserId);
  rooms.set(code, room);
  return room;
}

export function getRoom(code) {
  return rooms.get((code || '').toUpperCase()) || null;
}

export function deleteRoomIfEmpty(code) {
  const room = rooms.get(code);
  if (room && room.isEmpty()) {
    rooms.delete(code);
    return true;
  }
  return false;
}
