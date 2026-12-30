import { PREFIX } from "./prefix.js";

export const staff = {
  usage: `${PREFIX} staff [--code <code>] | staff game <game> | staff game <game> let-in <mark> | staff game <game> send-back <mark> <part>:<reason>[:<words>]... | staff report game|page|review|answer|talk|reply|message <id> | staff report <kind> <id> leave-up <mark> | staff report <kind> <id> take-down <mark> [<reason>] [--why <words>] | staff chat <id> | staff chat <id> answer <mark> <words> | staff chat <id> close <mark>`,
  summary: "If you work at Ruken: check games and answer reports and questions. Each one asks for the code in your staff app.",
  code: "The six numbers in your staff app:",
  noCode: "That isn't six numbers. Nothing was sent.",
  games: "Games to check", reports: "Reports", chats: "Questions", none: "Nothing is waiting.",
  kinds: { game: "New game", back: "Back again", update: "Update" },
  listings: (/** @type {number} */ n) => `${n} more in To check: extras, achievements and versions. Open ruken.io/staff/games`,
  clips: (/** @type {number} */ n) => `${n} more ${n === 1 ? "report" : "reports"} to watch. Open ruken.io/staff/reports`,
  count: (/** @type {number} */ n) => n === 1 ? "1 report" : `${n} reports`,
  since: "since", by: (/** @type {string} */ name) => `by ${name}`,
  before: "Players see now", changes: "What changed", findings: "What we found in the files", files: "Files", sites: "Websites", outside: "Websites found in the files", updates: "News", asked: "The maker says", ai: "Our AI", earlier: "Earlier messages",
  look: (/** @type {string} */ at) => `Look at its pictures and clips first: ruken.io${at}`,
  play: (/** @type {string} */ at) => `Play it before you let it in: ruken.io${at}`,
  harm: (/** @type {string} */ at) => `If it could harm a child, decide on it there and not here: ruken.io${at}`,
  open: (/** @type {string} */ at) => `Open it: ruken.io${at}`,
  reasons: "Reasons", asks: "add your own words", decide: "To decide", words: "<words>", reason: "<reason>", part: "<part>:<reason>", isDown: "It's down already.",
  gist: "In short", draft: "Our AI would say",
  line: (/** @type {string} */ rest) => `${PREFIX} staff ${rest}`,
};
