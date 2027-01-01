/**
 * The Terms people agree to now, named by the day they start. A change that matters to people gets a new day here, 30 days after they were
 * emailed about it, and everyone is asked again. A smaller one leaves it alone.
 */
export const TERMS_VERSION = "2026-12-31";
/** What an account keeps of a yes to them. */
export const agreedAt = (at: Date) => ({ termsVersion: TERMS_VERSION, termsAgreedAt: at });
