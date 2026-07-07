// Evaluador de manos de póker: determina la mejor combinación de 5 cartas
// entre las 7 disponibles (2 propias + 5 comunitarias) y permite comparar
// manos entre jugadores para decidir el ganador de una mano.

function combinations(arr, k) {
  const results = [];
  const combo = [];
  function backtrack(start) {
    if (combo.length === k) {
      results.push([...combo]);
      return;
    }
    for (let i = start; i < arr.length; i++) {
      combo.push(arr[i]);
      backtrack(i + 1);
      combo.pop();
    }
  }
  backtrack(0);
  return results;
}

// Evalúa exactamente 5 cartas. Devuelve { category, tiebreakers }.
// category: 8 escalera de color, 7 póker, 6 full house, 5 color, 4 escalera,
// 3 trío, 2 dos pares, 1 pareja, 0 carta alta. Mayor categoría = mejor mano.
function evaluateFive(cards) {
  const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
  const suits = cards.map((c) => c.suit);
  const isFlush = suits.every((s) => s === suits[0]);

  const uniqueRanks = [...new Set(ranks)];
  let straightHigh = null;
  if (uniqueRanks.length === 5) {
    if (uniqueRanks[0] - uniqueRanks[4] === 4) {
      straightHigh = uniqueRanks[0];
    } else if (uniqueRanks.join(',') === '14,5,4,3,2') {
      straightHigh = 5; // escalera baja A-2-3-4-5: el As cuenta como 1
    }
  }

  const counts = {};
  ranks.forEach((r) => {
    counts[r] = (counts[r] || 0) + 1;
  });
  const groups = Object.entries(counts)
    .map(([rank, count]) => ({ rank: Number(rank), count }))
    .sort((a, b) => b.count - a.count || b.rank - a.rank);
  const pattern = groups.map((g) => g.count).join('');

  if (straightHigh && isFlush) return { category: 8, tiebreakers: [straightHigh] };
  if (pattern === '41') return { category: 7, tiebreakers: [groups[0].rank, groups[1].rank] };
  if (pattern === '32') return { category: 6, tiebreakers: [groups[0].rank, groups[1].rank] };
  if (isFlush) return { category: 5, tiebreakers: ranks };
  if (straightHigh) return { category: 4, tiebreakers: [straightHigh] };
  if (pattern === '311') return { category: 3, tiebreakers: [groups[0].rank, ...groups.slice(1).map((g) => g.rank)] };
  if (pattern === '221') return { category: 2, tiebreakers: [groups[0].rank, groups[1].rank, groups[2].rank] };
  if (pattern === '2111') return { category: 1, tiebreakers: [groups[0].rank, ...groups.slice(1).map((g) => g.rank)] };
  return { category: 0, tiebreakers: ranks };
}

// Compara dos evaluaciones: > 0 si a es mejor, < 0 si b es mejor, 0 si empatan.
export function compareEvaluations(a, b) {
  if (a.category !== b.category) return a.category - b.category;
  const len = Math.max(a.tiebreakers.length, b.tiebreakers.length);
  for (let i = 0; i < len; i++) {
    const diff = (a.tiebreakers[i] || 0) - (b.tiebreakers[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

// Recibe 5, 6 o 7 cartas y devuelve la mejor evaluación posible combinando de a 5.
export function evaluateBest(cards) {
  const combos = cards.length <= 5 ? [cards] : combinations(cards, 5);
  let best = null;
  for (const combo of combos) {
    const result = evaluateFive(combo);
    if (!best || compareEvaluations(result, best) > 0) {
      best = result;
    }
  }
  return best;
}

const CATEGORY_NAMES = {
  8: 'Escalera de color',
  7: 'Póker',
  6: 'Full house',
  5: 'Color',
  4: 'Escalera',
  3: 'Trío',
  2: 'Dos pares',
  1: 'Pareja',
  0: 'Carta alta',
};

export function categoryName(category) {
  return CATEGORY_NAMES[category] ?? 'Carta alta';
}
