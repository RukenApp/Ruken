// Which words a browser fetches with a page, by the first part of its address, so that the feed doesn't bring the Studio's.
// `tests/lib/words/parts.test.ts` reads the code's imports and says what is missing here.
const GAME = "actions creators gamepage sends",
  PUBLIC = "public",
  MONEY = "maker money moneypages",
  STUDIO = `${GAME} ${MONEY} changes editions gamelanguages history kinds moves notices numbers people profiles reviews selling store studios talks tries versions`;

/** What the frame around every page says. */
export const FRAME = "app computers email helpers invites settings you";

export const PARTS: Record<string, string> = {
  "": PUBLIC,
  "@": `${GAME} ${MONEY} people profiles store studios`,
  about: `${PUBLIC} company`,
  accessibility: `${PUBLIC} contact`,
  agree: "agree",
  apps: `${PUBLIC} apps`,
  c: GAME,
  contact: `${PUBLIC} contact`,
  cookies: `${PUBLIC} legal maker site`,
  copyright: `${PUBLIC} contact`,
  feed: GAME,
  "for-makers": `${PUBLIC} makerpages`,
  "forgot-password": GAME,
  g: `${GAME} changes editions gethelp kinds maker people profiles reviews store talks tries`,
  held: `${MONEY} actions gamepage site`,
  help: `${PUBLIC} help joining maker`,
  "how-makers-are-paid": `${PUBLIC} makerpages`,
  "how-we-choose": `${PUBLIC} makerpages`,
  inbox: `${GAME} gethelp helpchat inbox maker people profiles studios talks`,
  join: "joining store",
  legal: `${STUDIO} ${PUBLIC}`,
  locked: `${MONEY} locked site`,
  make: `${STUDIO} browser gethelp helpchat inbox`,
  me: "actions gamepage people profiles store studios",
  licenses: `${PUBLIC} company`,
  news: `${PUBLIC} company`,
  parent: "parents",
  play: "actions browser changes editions gamepage kinds maker reviews store",
  press: `${PUBLIC} company`,
  privacy: `${PUBLIC} legal maker site`,
  rules: `${PUBLIC} contact maker rules site`,
  search: `${GAME} people`,
  settings: `${MONEY} actions gamepage joining people playernews profiles store studios texts`,
  "sign-in": GAME,
  "sign-up": GAME,
  staff: `${GAME} ${MONEY} browser changes editions gamelanguages gethelp inbox kinds people profiles reviews selling sentback site store talks`,
  "stop-emails": `${PUBLIC} playernews`,
  studio: STUDIO,
  terms: `${PUBLIC} legal maker site`,
  try: `${GAME} browser changes editions kinds maker reviews store tries`,
  waiting: `${MONEY} site`,
};

/** The folders a page at this address says words from, or null when only all of them will do. */
export function foldersAt(path: string): Set<string> | null {
  const first = path.startsWith("/@") ? "@" : path.split("/")[1]!;
  return Object.hasOwn(PARTS, first) ? new Set(["", ...`${FRAME} ${PARTS[first]}`.split(" ")]) : null;
}
