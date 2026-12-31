/** What names a person's own link: an invite, a parent's answer, a try or a play token. */
export const OWN_LINK = /\/(i|p|parent|try)\/[^/]+/;

/** Whether whoever has this address could use somebody's own link. */
export const isOwnLink = (address: string): boolean => OWN_LINK.test(address.replace(/[?#].*$/s, ""));
