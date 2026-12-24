/**
 * The Owner has read a Privacy page that says what staff's lock keeps of a post, a private message, a name, a line, a link, or a clip or
 * a picture in a game. This turns to true with that page and never before it. Until then ruken.io has no such lock: a card says to tell
 * the Owner. The lock for a person's own photo and banner is older, and stays open. The same page has to say what an ask to look again
 * at a private message keeps, and that staff read the message again, so that waits for it too (`asking`).
 */
const PRIVACY_SAYS_LOCKS: boolean = false;

/** Whether that lock is shut. Previews and tests have it, so it can be looked at before it opens. */
export const locksShut = ({ auth }: { auth?: { production?: boolean } }) => !!auth?.production && !PRIVACY_SAYS_LOCKS;
