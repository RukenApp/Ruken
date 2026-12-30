// What the commands that make extras and achievements both say.
export const making = {
  /** For a code that a new name changed too. @param {string} from @param {string} to */
  newCode: (from, to) => `Its code changed from ${from} to ${to}.`,
  /** For one that was sent back, in the list. Its own answers leave it out. @param {string | null} [why] */
  why: why => (why ? `\n  Why we sent it back: ${why}` : ""),
  asked: "We'll tell you in your Studio inbox when it's checked.",
};
