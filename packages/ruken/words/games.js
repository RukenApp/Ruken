import { PREFIX } from "./prefix.js";

const VALUES = /** @type {Record<string, string>} */ ({
  players: "alone",
  offline: "yes or no",
  madeWith: "custom_web, godot, unity, unreal, gamemaker, bevy or other",
  release: "now",
  about: '"What players do in it"',
  line: '"What it is, in one line"',
  content: "none, or what it has, like fighting=cartoon",
});

/** What to type to answer one question. @param {string} game @param {string} question */
function howTo(game, question) {
  if (question === "files") return `${PREFIX} files ${game} <owner/repo or game.zip>`;
  if (question === "upright" || question === "wide") return `${PREFIX} video ${game} ${question} <file>`;
  if (question === "pictures") return `${PREFIX} pictures add ${game} <file>, until it has 3`;
  return `${PREFIX} set ${game} ${question} ${VALUES[question] ?? "<value>"}`;
}

export const games = {
  offline: "Say yes or no.",
  /** @param {Record<string, string[]>} topics */
  content: topics =>
    [
      "Say what's in your game, each with one of its answers:",
      ...Object.entries(topics).map(([topic, answers]) => `  ${topic}: ${answers.join(", ")}`),
      `Name the ones it has and the rest are none: ${PREFIX} set <game> content fighting=cartoon,scary=little`,
      `When it has none of these: ${PREFIX} set <game> content none. Add words for players with --note.`,
    ].join("\n"),
  /** @param {string} path @param {number} bytes */
  file: (path, bytes) => `${path} (${bytes} bytes)`,
  /** @param {{fileCount:number, totalBytes:number, unlistedHosts:string[]}} scan */
  scan: ({ fileCount, totalBytes, unlistedHosts }) =>
    `${fileCount} files, ${totalBytes} bytes. Unlisted websites: ${unlistedHosts.join(", ") || "none"}.`,
  noFiles: "No files yet.",
  none: `You have no games yet. Start one with: ${PREFIX} new "<name>"`,
  /** @param {string} name @param {string} address @param {string} words */
  listLine: (name, address, words) => `${name} (${address}): ${words}`,
  /** @param {string} name @param {string} address */
  oneName: (name, address) => `${name} (${address})`,
  /** @param {string} words */
  stateLine: words => `Where it is: ${words}`,
  /** @param {string} reason */
  reasonLine: reason => `Why: ${reason}`,
  /** @param {string} question */
  nextQuestion: question => `Next to answer: ${question}`,
  nothingLeft: "Every question is answered.",
  /** @param {string} title @param {string} words */
  fixLine: (title, words) => `To fix: ${title}. ${words}`,
  /** @param {string} shape @param {boolean} added @param {boolean} waits */
  videoLine: (shape, added, waits) =>
    `${shape === "upright" ? "Upright" : "Wide"} video: ${added ? (waits ? "added, waiting for review" : "added") : "not added yet"}`,
  waitsForReview: "It is waiting for review.",
  /** @param {string} line */
  lineLine: line => `One line: ${line}`,
  /** @param {string} rating @param {string | null} held */
  ratingLine: (rating, held) => `Who it is for: ${rating}${held === null ? "" : `. Waiting for review: ${held}`}`,
  /** @param {string} repo @param {string | null} branch @param {string} folder */
  filesLine: (repo, branch, folder) =>
    `Files: ${repo}${branch === null ? "" : `, branch ${branch}`}${folder === "" ? "" : `, folder ${folder}`}`,
  /** @param {string} name */
  zipLine: name => `Files: ${name}`,
  /** @param {string} size @param {string} most */
  zipTooBig: (size, most) => `That .zip is ${size}. Games can be up to ${most}. Make it smaller, then try again.`,
  /** @param {string} name @param {string} game */
  zipIn: (name, game) => `Sent. It starts. See ${name} with: ${PREFIX} game ${game}`,
  /** @param {string} game */
  zipNext: game => `Players keep the version they have until you send this one for review: ${PREFIX} update ${game}`,
  versionsUsage: `${PREFIX} versions <game>, or ${PREFIX} versions use <game> <version, like 1.3>`,
  noVersions: "You haven't sent a version yet.",
  /** @param {{ label: string, name: string | null, size: string, days: number, state: string, ready: boolean }} row */
  version: ({ label, name, size, days, state, ready }) => {
    const said = /** @type {Record<string, string>} */ ({
      live: "players have this",
      waiting: "waiting for review",
      sentBack: "sent back",
      unused: "players never had it",
      before: ready ? "you can go back to it" : "players had it",
    });
    const ago = days === 0 ? "today" : days === 1 ? "1 day ago" : `${days} days ago`;
    return [label, ...(name ? [name] : []), said[state], ago, size].join(" · ");
  },
  /** @param {string} label */
  playersHave: label => `Players have ${label} again.`,
  /** @param {string[]} hosts */
  websitesLine: hosts => `Other websites: ${hosts.length === 0 ? "none" : hosts.join(", ")}`,
  /** What it says about itself, by the names `set` takes. What the server didn't mention has no line. @param {Record<string, any>} game */
  answerLines: ({ madeWith, plays, players, servers, languages, offline }) =>
    [
      ["Made with", madeWith],
      ["Plays with", plays?.join(", ")],
      ["Who can play", players?.join(", ")],
      ["Servers", servers?.join(", ") || undefined],
      ["Languages", languages?.join(", ")],
      ["Works offline", typeof offline === "boolean" ? (offline ? "yes" : "no") : offline],
    ].flatMap(([title, said]) => (said === undefined ? [] : [`${title}: ${said || "not answered"}`])),
  /** @param {boolean} on */
  playerCountLine: on => `Player count on its page: ${on ? "on" : "off"}`,
  /** @param {string} problem */
  copyProblem: problem => `Last copy from GitHub: ${problem}`,
  needsGame: `Say which game. ${PREFIX} games lists them.`,
  videoUsage: `${PREFIX} video <game> upright|wide <file>`,
  keepOldUsage: `${PREFIX} keep-old <game> upright|wide|age`,
  gameUsage: `${PREFIX} game <game>`,
  badShape: "Say upright or wide.",
  badPart: "Say upright, wide or age.",
  notAVideo: "Ruken takes MP4, WebM or MOV videos.",
  /** @param {string} size @param {string} most */
  tooBig: (size, most) =>
    `That video is ${size}. Videos can be up to ${most}. Make it shorter or smaller, then try again.`,
  /** @param {string} file */
  cantFind: file => `I can't find ${file}.`,
  /** @param {string} file */
  cantRead: file => `I can't read ${file}.`,
  /** @param {string} file @param {string} size */
  sending: (file, size) => `Sending ${file} (${size})`,
  /** @param {string} name @param {string} shape @param {string} game */
  sentWaits: (name, shape, game) =>
    `Sent. ${name}'s new ${shape} video waits for review. See it with: ${PREFIX} game ${game}`,
  /** @param {string} name @param {string} shape @param {string} game */
  sentIn: (name, shape, game) => `Added. ${name}'s ${shape} video is in. See it with: ${PREFIX} game ${game}`,
  /** @param {string} name */
  keptOld: name => `Kept the old one. Players of ${name} still see what they saw.`,
  newUsage: `${PREFIX} new "<name>"`,
  setUsage: `${PREFIX} set <game> name|line|age|marks|websites|about|kind|plays|players|servers|languages|offline|alsoTrue|content|release|madeWith|address <value> [--note <words>]`,
  filesUsage: `${PREFIX} files <game> <owner/repo> [--branch <branch>] [--folder <folder>], or ${PREFIX} files <game> <game.zip>`,
  agreeUsage: `${PREFIX} agree <game>`,
  sendUsage: `${PREFIX} send <game>`,
  updateUsage: `${PREFIX} update <game>`,
  playerCountUsage: `${PREFIX} player-count <game> on|off`,
  takeOffUsage: `${PREFIX} take-off <game>`,
  putBackUsage: `${PREFIX} put-back <game>`,
  lookAgainUsage: `${PREFIX} look-again <game> "<why you think we got it wrong>"`,
  deleteFilesUsage: `${PREFIX} delete-files <game>`,
  throwAwayUsage: `${PREFIX} throw-away <game>`,
  needsName: `Say the game's name, like: ${PREFIX} new "Floor Fifty"`,
  badQuestion: `Choose a question with ${PREFIX} help set.`,
  needsValue: "Say what to set it to.",
  badAge: "Who is it for? Say 3, 7, 12, 16 or 18.",
  /** @param {string} word */
  badMark: word => `I don't know the mark "${word}". Say sex, gore, drugs or none.`,
  badOnOff: "Say on or off.",
  /** @param {string} name @param {string} game */
  started: (name, game) =>
    `Started ${name}. Its address is ${game}. Next: ${PREFIX} set ${game} line "<what it is, in one line>"`,
  /** @param {string} name @param {string} game */
  saved: (name, game) => `Saved. See ${name} with: ${PREFIX} game ${game}`,
  /** @param {string} game */
  needsMarks: game =>
    `Choose its 18+ marks too: ${PREFIX} set ${game} age 18 --marks <marks>. Marks are sex, gore, drugs or none.`,
  /** @param {string} name @param {boolean} on */
  playerCountSet: (name, on) => `Done. ${name} ${on ? "shows" : "no longer shows"} its player count.`,
  /** @param {string} name @param {string} game */
  sentForReview: (name, game) => `Sent. ${name} waits for review. See it with: ${PREFIX} game ${game}`,
  /** @param {string} name @param {string} game */
  sentNewVersion: (name, game) => `Sent. ${name}'s new version waits for review. See it with: ${PREFIX} game ${game}`,
  /** @param {string} name @param {string} game */
  sentChanges: (name, game) =>
    `Sent. What you changed in ${name} waits for review, with the files it already has. See it with: ${PREFIX} game ${game}`,
  /** @param {string} problem @param {string} game */
  sendAgainInstead: (problem, game) => `${problem} Send what you have again with: ${PREFIX} send ${game}`,
  /** @param {string} problem @param {string} game */
  sendNewestInstead: (problem, game) => `${problem} Send its newest files with: ${PREFIX} update ${game}`,
  /** @param {string} question */
  typeMine: question => `${question} Type yes, or anything else to stop:`,
  /** @param {string} game */
  notMine: game => `Nothing was sent. Only you can say yes, in a terminal: ${PREFIX} send ${game}`,
  /** @param {string} problem @param {string} game */
  agreeFirst: (problem, game) => `${problem} Read it and agree with: ${PREFIX} agree ${game}`,
  /** @param {string} problem @param {string} game @param {string} question */
  openQuestion: (problem, game, question) => `${problem} Next: ${howTo(game, question)}`,
  /** @param {string} game @param {string[]} missing */
  stillToAnswer: (game, missing) =>
    ["Still to answer before you can send it:", ...missing.map(question => `  ${howTo(game, question)}`)].join("\n"),
  /** @param {string} game @param {string[]} missing */
  newFilesNeed: (game, missing) =>
    [
      "What you change can go for review by itself. New files also need:",
      ...missing.map(question => `  ${howTo(game, question)}`),
    ].join("\n"),
  /** @param {string} game @param {string} question @param {string[]} now @param {string[]} choices */
  choices: (game, question, now, choices) => {
    const one = question === "madeWith";
    return [
      `Now: ${now.join(", ") || "not answered"}`,
      `${one ? "Pick one" : "Pick from"}: ${choices.join(", ")}`,
      one
        ? `Set it with: ${PREFIX} set ${game} ${question} ${choices[0]}`
        : `Name all you want, with commas between them: ${PREFIX} set ${game} ${question} ${choices.slice(0, 2).join(",")}`,
    ].join("\n");
  },
  /** @param {string} name @param {string} game */
  tookOff: (name, game) => `${name} is off Ruken. Put it back with: ${PREFIX} put-back ${game}`,
  /** @param {string} name @param {string} game */
  putBack: (name, game) => `Put back. ${name} waits for review. See it with: ${PREFIX} game ${game}`,
  /** @param {string} name */
  askedAgain: name => `We'll look at ${name} again. We'll tell you in your Studio inbox.`,
  /** @param {string} name */
  filesDeleted: name => `Deleted the files ${name} left behind.`,
  /** @param {string} name */
  thrownAway: name => `${name} is thrown away.`,
  /** @param {string} name */
  typeName: name => `Type the game's name (${name}) to go on:`,
  notConfirmed: "That wasn't the name, so nothing was done.",
  /** @param {string} name */
  keepNothing: name => `Nothing was waiting for ${name}.`,
};
