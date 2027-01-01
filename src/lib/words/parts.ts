// Which words a browser fetches with a page, by the first part of its address, so that the feed doesn't bring the Studio's.
// `tests/lib/words/parts.test.ts` reads the code's imports and says what is missing here.
const GAME = "actions creators gamepage sends",
  PUBLIC = "public",
  MONEY = "money moneypages",
  STUDIO = `${GAME} ${MONEY} maker changes editions gamelanguages history kinds moves notices numbers paying people picking profiles reviews selling store studios talks tries versions`;

/** What the frame around every page says. */
export const FRAME = "app computers email helpers invites settings using you";

export const PARTS: Record<string, string> = {
  "": PUBLIC,
  "@": `${GAME} ${MONEY} people picking profiles store studios`,
  about: `${PUBLIC} company`,
  accessibility: `${PUBLIC} contact`,
  agree: "agree",
  apps: `${PUBLIC} apps`,
  c: GAME,
  changelog: `${PUBLIC} changelog company`,
  contact: `${PUBLIC} contact`,
  cookies: `${PUBLIC} legal site`,
  copyright: `${PUBLIC} contact`,
  feed: GAME,
  "for-makers": `${PUBLIC} makerpages`,
  "forgot-password": GAME,
  g: `${GAME} changes editions gethelp kinds maker paying people picking profiles reviews store talks tries asktoplay`,
  held: `${MONEY} actions gamepage site`,
  help: `${PUBLIC} help joining maker`,
  "how-makers-are-paid": `${PUBLIC} makerpages`,
  "how-we-choose": `${PUBLIC} makerpages`,
  inbox: `${GAME} gethelp helpchat inbox people picking profiles studios talks`,
  join: "joining paying store",
  legal: `${STUDIO} ${PUBLIC}`,
  locked: `${MONEY} locked site`,
  make: `${STUDIO} browser gethelp helpchat inbox asktoplay`,
  me: "actions gamepage people profiles store studios",
  licenses: `${PUBLIC} company`,
  parent: "parents",
  play: "actions browser changes editions gamepage kinds maker paying reviews store",
  press: `${PUBLIC} company`,
  privacy: `${PUBLIC} legal site`,
  rules: `${PUBLIC} contact rules site`,
  search: `${GAME} people`,
  settings: `${MONEY} actions gamepage joining maker paying people playernews profiles store studios texts`,
  "sign-in": GAME,
  "sign-up": GAME,
  staff: `${GAME} ${MONEY} browser changes editions gamelanguages gethelp inbox kinds maker people picking profiles reviews selling sentback site store talks`,
  "stop-emails": `${PUBLIC} playernews`,
  studio: STUDIO,
  terms: `${PUBLIC} legal site`,
  try: `${GAME} browser changes editions kinds maker reviews store tries asktoplay`,
  waiting: `${MONEY} site`,
};

/** The folders a page at this address says words from, or null when only all of them will do. */
export function foldersAt(path: string): Set<string> | null {
  const first = path.startsWith("/@") ? "@" : path.split("/")[1]!;
  return Object.hasOwn(PARTS, first) ? new Set(["", ...`${FRAME} ${PARTS[first]}`.split(" ")]) : null;
}
