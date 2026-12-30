/**
 * A count of players as anyone but Ruken may read it: to the nearest 10, or null under 10. An exact one would give a small group away:
 * 53 players this week with 50 of them on one day is three people, and so is one more than before a reload.
 */
export const tens = (n: number): number | null => (n < 10 ? null : 10 * Math.round(n / 10));

/** One count in 100 of another, or null when either is under 10. It is worked out from what `tens` says of them, so it says nothing more. */
export function percentOfTens(n: number, of: number): number | null {
  const [part, whole] = [tens(n), tens(of)];
  return part === null || whole === null ? null : Math.min(100, Math.round((100 * part) / whole));
}
