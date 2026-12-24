/**
 * The UTC day the live Privacy page first said what Ruken keeps of a post that could harm a child, as "2027-01-31". Null until it does,
 * and until then nobody can lock a post, in production or on a preview: staff hide it and tell the Owner. A picture's lock doesn't wait
 * for it. Set it in the commit that takes the mark off those words, and nowhere else: a test holds them together.
 */
export const POST_LOCK_SINCE: string | null = null;
