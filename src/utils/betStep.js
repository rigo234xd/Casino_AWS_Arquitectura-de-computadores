// Calcula el incremento a usar para +/- según el monto actual de la apuesta,
// para que subir apuestas grandes sea más rápido: pasos chicos cuando la
// apuesta es baja, y pasos cada vez más grandes a medida que crece.
export function stepFor(amount) {
  if (amount < 100) return 10;
  if (amount < 1000) return 50;
  if (amount < 10000) return 100;
  return 500;
}
