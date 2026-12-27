/**
 * A count of players as anyone but Ruken may read it: to the nearest 10, or null under 10. An exact one would give a small group away:
 * 53 players this week with 50 of them on one day is three people, and so is one more than before a reload.
 */
export const tens = (n: number): number | null => n < 10 ? null : 10 * Math.round(n / 10);
