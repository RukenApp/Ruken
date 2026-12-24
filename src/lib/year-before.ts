// Beside clock.ts, which stays as V1 has it.
/** The same moment a year earlier, in UTC. */
export function yearBefore(at: Date): Date {
  const before = new Date(at);
  before.setUTCFullYear(before.getUTCFullYear() - 1);
  return before;
}
