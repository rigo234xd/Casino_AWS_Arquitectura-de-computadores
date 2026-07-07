const RANK_LABELS = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const SUIT_SYMBOLS = { h: '♥', d: '♦', c: '♣', s: '♠' };

export function rankLabel(rank) {
  return RANK_LABELS[rank] || String(rank);
}

export function suitSymbol(suit) {
  return SUIT_SYMBOLS[suit] || suit;
}

export function isRedSuit(suit) {
  return suit === 'h' || suit === 'd';
}
