/** What an extra can cost, in cents. The database allows the same twelve ("GameExtra_priceCents_check"). */
export const EXTRA_PRICES = [99, 199, 299, 399, 499, 699, 999, 1499, 1999, 2499, 2999, 3999] as const;

/** About what a maker gets from one sale, in cents: 70% of what is left after the card fee. Coinflow's real fee sets it at paid launch. */
export const takeHome = (cents: number) => Math.round(cents * 0.68) - 21;
