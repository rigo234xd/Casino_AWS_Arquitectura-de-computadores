// Representa una carta como { rank, suit }.
// rank: 2-14 (11=J, 12=Q, 13=K, 14=A). suit: 'h' (corazones), 'd' (diamantes), 'c' (tréboles), 's' (picas)
const SUITS = ['h', 'd', 'c', 's'];
const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ rank, suit });
    }
  }
  return deck;
}

// Fisher-Yates
export function shuffle(deck) {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const RANK_LABELS = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export function cardLabel(card) {
  const rankLabel = RANK_LABELS[card.rank] || String(card.rank);
  return `${rankLabel}${card.suit}`;
}
