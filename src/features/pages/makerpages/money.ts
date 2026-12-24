const TEN_DOLLARS = 1000;

/** `cents` shared by the size of each part. */
function shared(cents: number, parts: readonly number[]) {
  const whole = parts.reduce((sum, part) => sum + part, 0);
  return parts.map((part) => cents * part / whole);
}

/** Round examples of how makers are paid, in cents. Each starts from $10 left after tax and payment fees: no payment
 *  company's fee is agreed, so no amount may rest on one. */
export const extra = shared(TEN_DOLLARS, [70, 30]);
export const membership = shared(TEN_DOLLARS, [50, 50]);
/** The hours one member played three games, and the makers' half shared by them. */
export const hours = [6, 3, 1] as const;
export const played = shared(membership[0]!, hours);
