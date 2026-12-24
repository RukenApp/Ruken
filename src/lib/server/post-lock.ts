/**
 * The UTC day the live Privacy page first said what Ruken keeps of a post, a private message, a name, a line, a link, or a clip or a
 * picture of a game or in its store that could harm a child, as "2027-01-31". Null until it does, and until then nobody can lock one, in
 * production or on a preview: staff tell the Owner, and each card says what else to do. The lock of a person's own photo and banner
 * doesn't wait for it.
 * The same page has to say what an ask to look again at a private message keeps, and that staff read the message again, so that waits
 * too. Set it in the commit that takes the mark off those words, and nowhere else: a test holds them together.
 */
export const POST_LOCK_SINCE: string | null = null;
