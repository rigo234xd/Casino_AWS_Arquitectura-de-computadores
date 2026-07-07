import { createDeck, shuffle } from './deck.js';
import { evaluateBest, compareEvaluations, categoryName } from './handEval.js';

const MAX_SEATS = 6;
const DEFAULT_SMALL_BLIND = 10;
const DEFAULT_BIG_BLIND = 20;
// Tiempo que tiene cada jugador para actuar en su turno antes de que la mesa
// lo pase automáticamente (pasa si puede, si no se retira).
const TURN_TIME_MS = 30000;

// Mesa de póker Texas Hold'em simplificada (sin side pots): si alguien va
// all-in con menos fichas que el resto, el pozo completo se reparte igual
// entre quienes lleguen al showdown. Es una simplificación aceptada para
// jugar informalmente entre amigos.
export class PokerRoom {
  constructor(code, hostUserId) {
    this.code = code;
    this.hostUserId = hostUserId;
    this.seats = new Array(MAX_SEATS).fill(null);
    this.phase = 'waiting'; // waiting | preflop | flop | turn | river
    this.communityCards = [];
    this.deck = [];
    this.pot = 0;
    this.currentBet = 0;
    this.lastRaiseSize = DEFAULT_BIG_BLIND;
    this.dealerSeat = -1;
    this.turnSeat = -1;
    // turnToken se incrementa cada vez que cambia a quién le toca actuar (o
    // cuando la mano termina). Sirve para que un temporizador de turno
    // programado externamente (en socket.js) pueda detectar si ya quedó
    // obsoleto antes de disparar una acción automática.
    this.turnToken = 0;
    this.turnDeadline = null;
    this.smallBlind = DEFAULT_SMALL_BLIND;
    this.bigBlind = DEFAULT_BIG_BLIND;
    this.lastResult = null;
  }

  // Centraliza el cambio de turno para mantener turnToken/turnDeadline
  // siempre sincronizados con turnSeat.
  setTurnSeat(seatIdx) {
    this.turnSeat = seatIdx;
    this.turnToken += 1;
    this.turnDeadline = seatIdx === -1 ? null : Date.now() + TURN_TIME_MS;
  }

  // Marca a un jugador como conectado/desconectado (visible para los demás
  // en la mesa). No afecta el turno: si le toca actuar y no vuelve a tiempo,
  // el temporizador de turno se encarga de pasarlo automáticamente.
  markConnected(userId, connected) {
    const idx = this.findSeatByUserId(userId);
    if (idx !== -1) this.seats[idx].connected = connected;
  }

  findSeatByUserId(userId) {
    return this.seats.findIndex((s) => s && s.userId === userId);
  }

  seatedPlayers() {
    return this.seats.filter(Boolean);
  }

  isEmpty() {
    return this.seatedPlayers().length === 0;
  }

  addPlayer(userId, username, buyIn) {
    if (this.findSeatByUserId(userId) !== -1) throw new Error('Ya estás sentado en esta mesa');
    const idx = this.seats.findIndex((s) => s === null);
    if (idx === -1) throw new Error('La mesa está llena');
    this.seats[idx] = {
      userId,
      username,
      stack: buyIn,
      holeCards: [],
      status: 'sitout',
      committed: 0,
      totalCommitted: 0,
      hasActed: false,
      pendingLeave: false,
      connected: true,
    };
    return idx;
  }

  // Marca la salida de un jugador. Si la mesa está esperando (sin mano en
  // curso), libera el asiento de inmediato y devuelve el stack a repartir.
  // Si hay una mano en juego, se retira su mano actual (fold forzado) y el
  // asiento se libera recién cuando la mano en curso termine.
  requestLeave(userId) {
    const idx = this.findSeatByUserId(userId);
    if (idx === -1) throw new Error('No estás en esta mesa');
    const seat = this.seats[idx];

    if (this.phase === 'waiting') {
      this.seats[idx] = null;
      return seat.stack;
    }

    if (seat.status === 'active') {
      seat.status = 'folded';
      if (this.turnSeat === idx) {
        seat.pendingLeave = true;
        this.advanceTurnOrPhase();
        return null;
      }
    }
    seat.pendingLeave = true;
    return null;
  }

  // Debe llamarse después de que una mano termina (phase vuelve a 'waiting').
  // Libera asientos marcados para salir y devuelve la lista de stacks a
  // acreditar de vuelta al saldo real de cada usuario.
  collectPendingLeaves() {
    if (this.phase !== 'waiting') return [];
    const leaving = [];
    this.seats.forEach((s, i) => {
      if (s && s.pendingLeave) {
        leaving.push({ userId: s.userId, username: s.username, stack: s.stack });
        this.seats[i] = null;
      }
    });
    return leaving;
  }

  canStart() {
    return this.phase === 'waiting' && this.seatedPlayers().filter((s) => s.stack > 0).length >= 2;
  }

  nextOccupiedSeat(fromIdx) {
    let idx = fromIdx;
    for (let i = 0; i < MAX_SEATS; i++) {
      idx = (idx + 1) % MAX_SEATS;
      if (this.seats[idx] && this.seats[idx].status !== 'sitout') return idx;
    }
    throw new Error('No hay suficientes jugadores para iniciar');
  }

  nextActingSeat(fromIdx) {
    let idx = fromIdx;
    for (let i = 0; i < MAX_SEATS; i++) {
      idx = (idx + 1) % MAX_SEATS;
      if (this.seats[idx] && this.seats[idx].status === 'active') return idx;
    }
    return -1;
  }

  startHand() {
    if (!this.canStart()) throw new Error('Se necesitan al menos 2 jugadores con fichas para empezar');

    this.seats.forEach((s) => {
      if (!s) return;
      s.status = s.stack > 0 ? 'active' : 'sitout';
      s.holeCards = [];
      s.committed = 0;
      s.totalCommitted = 0;
      s.hasActed = false;
    });

    this.deck = shuffle(createDeck());
    this.communityCards = [];
    this.pot = 0;
    this.lastResult = null;

    this.dealerSeat = this.nextOccupiedSeat(this.dealerSeat === -1 ? -1 : this.dealerSeat);

    const activeCount = this.seats.filter((s) => s && s.status === 'active').length;
    for (let round = 0; round < 2; round++) {
      let idx = this.dealerSeat;
      for (let i = 0; i < activeCount; i++) {
        idx = this.nextOccupiedSeat(idx);
        this.seats[idx].holeCards.push(this.deck.pop());
      }
    }

    const sbSeat = this.nextOccupiedSeat(this.dealerSeat);
    const bbSeat = this.nextOccupiedSeat(sbSeat);
    this.postBet(sbSeat, this.smallBlind);
    this.postBet(bbSeat, this.bigBlind);

    this.currentBet = this.bigBlind;
    this.lastRaiseSize = this.bigBlind;
    this.phase = 'preflop';
    this.setTurnSeat(this.nextActingSeat(bbSeat));
  }

  postBet(seatIdx, amount) {
    const seat = this.seats[seatIdx];
    const actual = Math.min(amount, seat.stack);
    seat.stack -= actual;
    seat.committed += actual;
    seat.totalCommitted += actual;
    this.pot += actual;
    if (seat.stack === 0 && seat.status !== 'folded') seat.status = 'allin';
  }

  playersInHand() {
    return this.seats.filter((s) => s && (s.status === 'active' || s.status === 'allin'));
  }

  getLegalActionsForUser(userId) {
    const idx = this.findSeatByUserId(userId);
    if (idx === -1 || idx !== this.turnSeat) return null;
    const seat = this.seats[idx];
    const toCall = Math.min(this.currentBet - seat.committed, seat.stack);
    return {
      canCheck: this.currentBet === seat.committed,
      canCall: toCall > 0,
      toCall,
      canRaise: seat.stack > toCall,
      minRaiseTo: this.currentBet + this.lastRaiseSize,
      maxRaiseTo: seat.committed + seat.stack,
      canAllIn: seat.stack > 0,
    };
  }

  act(userId, action, amount) {
    const idx = this.findSeatByUserId(userId);
    if (idx === -1) throw new Error('No estás sentado en esta mesa');
    if (this.turnSeat !== idx) throw new Error('No es tu turno');
    const seat = this.seats[idx];
    if (seat.status !== 'active') throw new Error('No puedes actuar en este momento');

    const toCall = this.currentBet - seat.committed;

    if (action === 'fold') {
      seat.status = 'folded';
    } else if (action === 'check') {
      if (toCall > 0) throw new Error('No puedes pasar, hay una apuesta que igualar');
      seat.hasActed = true;
    } else if (action === 'call') {
      if (toCall <= 0) throw new Error('No hay nada que igualar');
      this.postBet(idx, toCall);
      seat.hasActed = true;
    } else if (action === 'raise') {
      const raiseTo = Number(amount);
      if (!Number.isFinite(raiseTo) || raiseTo <= this.currentBet) {
        throw new Error('La subida debe ser mayor a la apuesta actual');
      }
      const raiseIncrement = raiseTo - this.currentBet;
      if (raiseIncrement < this.lastRaiseSize) {
        throw new Error(`La subida mínima es ${this.lastRaiseSize}`);
      }
      const needed = raiseTo - seat.committed;
      if (needed > seat.stack) throw new Error('No tienes fichas suficientes para esa subida');
      this.postBet(idx, needed);
      this.currentBet = seat.committed;
      this.lastRaiseSize = raiseIncrement;
      this.seats.forEach((s, i) => {
        if (s && i !== idx && s.status === 'active') s.hasActed = false;
      });
      seat.hasActed = true;
    } else if (action === 'allin') {
      const amountAllIn = seat.stack;
      if (amountAllIn <= 0) throw new Error('No tienes fichas para ir all-in');
      this.postBet(idx, amountAllIn);
      if (seat.committed > this.currentBet) {
        const raiseIncrement = seat.committed - this.currentBet;
        if (raiseIncrement > 0) this.lastRaiseSize = Math.max(this.lastRaiseSize, raiseIncrement);
        this.currentBet = seat.committed;
        this.seats.forEach((s, i) => {
          if (s && i !== idx && s.status === 'active') s.hasActed = false;
        });
      }
      seat.hasActed = true;
    } else {
      throw new Error('Acción inválida');
    }

    this.advanceTurnOrPhase();
  }

  bettingRoundComplete() {
    const activePlayers = this.seats.filter((s) => s && s.status === 'active');
    if (activePlayers.length === 0) return true;
    return activePlayers.every((s) => s.hasActed && s.committed === this.currentBet);
  }

  advanceTurnOrPhase() {
    const inHand = this.playersInHand();
    if (inHand.length <= 1) {
      this.finishHandByFold();
      return;
    }

    if (this.bettingRoundComplete()) {
      this.moveToNextStreet();
      return;
    }

    const next = this.nextActingSeat(this.turnSeat);
    if (next === -1) {
      this.moveToNextStreet();
      return;
    }
    this.setTurnSeat(next);
  }

  dealCommunity(n) {
    for (let i = 0; i < n; i++) this.communityCards.push(this.deck.pop());
  }

  moveToNextStreet() {
    this.seats.forEach((s) => {
      if (s) s.committed = 0;
    });
    this.currentBet = 0;
    this.lastRaiseSize = this.bigBlind;
    this.seats.forEach((s) => {
      if (s && s.status === 'active') s.hasActed = false;
    });

    if (this.phase === 'preflop') {
      this.dealCommunity(3);
      this.phase = 'flop';
    } else if (this.phase === 'flop') {
      this.dealCommunity(1);
      this.phase = 'turn';
    } else if (this.phase === 'turn') {
      this.dealCommunity(1);
      this.phase = 'river';
    } else if (this.phase === 'river') {
      this.showdown();
      return;
    }

    const activePlayers = this.seats.filter((s) => s && s.status === 'active');
    if (activePlayers.length <= 1) {
      // Todos (o todos menos uno) ya están all-in: se reparten las calles
      // restantes automáticamente hasta el showdown, sin más apuestas.
      this.moveToNextStreet();
      return;
    }

    this.setTurnSeat(this.nextActingSeat(this.dealerSeat));
  }

  finishHandByFold() {
    const winner = this.playersInHand()[0];
    winner.stack += this.pot;
    this.lastResult = {
      type: 'fold',
      winners: [{ userId: winner.userId, username: winner.username, amountWon: this.pot }],
      potWon: this.pot,
      reveals: [],
    };
    this.pot = 0;
    this.phase = 'waiting';
    this.setTurnSeat(-1);
  }

  showdown() {
    const contenders = this.playersInHand();
    const evaluated = contenders.map((s) => ({
      seat: s,
      evaluation: evaluateBest([...s.holeCards, ...this.communityCards]),
    }));

    let bestEval = evaluated[0].evaluation;
    for (const e of evaluated) {
      if (compareEvaluations(e.evaluation, bestEval) > 0) bestEval = e.evaluation;
    }
    const winners = evaluated.filter((e) => compareEvaluations(e.evaluation, bestEval) === 0);
    const share = Math.floor(this.pot / winners.length);
    const remainder = this.pot - share * winners.length;

    winners.forEach((w, i) => {
      const amount = share + (i === 0 ? remainder : 0);
      w.seat.stack += amount;
    });

    this.lastResult = {
      type: 'showdown',
      winners: winners.map((w) => ({
        userId: w.seat.userId,
        username: w.seat.username,
        amountWon: share,
        category: categoryName(w.evaluation.category),
      })),
      potWon: this.pot,
      reveals: contenders.map((s) => ({ userId: s.userId, username: s.username, holeCards: s.holeCards })),
    };
    this.pot = 0;
    this.phase = 'waiting';
    this.setTurnSeat(-1);
  }

  // Vista del estado pensada para UN usuario en particular: oculta las
  // cartas de los demás jugadores salvo que se llegue a un showdown.
  getStateForUser(userId) {
    const isShowdown = this.phase === 'waiting' && this.lastResult && this.lastResult.type === 'showdown';
    return {
      code: this.code,
      hostUserId: this.hostUserId,
      phase: this.phase,
      communityCards: this.communityCards,
      pot: this.pot,
      currentBet: this.currentBet,
      turnSeat: this.turnSeat,
      turnDeadline: this.turnDeadline,
      dealerSeat: this.dealerSeat,
      smallBlind: this.smallBlind,
      bigBlind: this.bigBlind,
      lastResult: this.lastResult,
      canStart: this.canStart(),
      legalActions: this.getLegalActionsForUser(userId),
      seats: this.seats.map((s) => {
        if (!s) return null;
        const showCards = s.userId === userId || (isShowdown && (s.status === 'active' || s.status === 'allin' || s.status === 'folded' === false));
        return {
          userId: s.userId,
          username: s.username,
          stack: s.stack,
          status: s.status,
          committed: s.committed,
          totalCommitted: s.totalCommitted,
          holeCards: showCards ? s.holeCards : s.holeCards.map(() => null),
          isYou: s.userId === userId,
          connected: s.connected !== false,
        };
      }),
    };
  }
}

export { MAX_SEATS, TURN_TIME_MS };
