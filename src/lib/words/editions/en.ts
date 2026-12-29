// Every word about the versions players pick from (Slice 4b): the game's page, Studio and what is said when something is wrong.
export const words = {
  /** On the game's page. */
  pick: {
    title: "Which one?", everyone: "For everyone", usual: "The usual one", line: (game: string) => `${game} as most people play it.`, play: "Play",
  },
  card: {
    title: "Versions players pick from", everyone: "For everyone", these: "These files", its: "Its own files", noFiles: "No files yet",
    from: (branch: string) => `branch ${branch}`, main: "main branch", adults: "grown-ups only", all: "for everyone",
    ages: (name: string) => `${name}: its own age answers`, must: "Must come out 18+", says: (age: string) => `It comes out ${age}`,
    answer: "Answer", change: "Change", changeOf: (name: string) => `Change ${name}`, add: "Add a version",
    line: "Add as many as you like, each with its own name and files. Players pick which one to play. A version for grown-ups only shows to " +
      "people who have shown their age, and only a maker 18 or older can send one. Our team looks at each one before it goes live. " +
      "Clips and pictures are the same for all of them, so keep them safe for everyone.",
    failed: "Your other versions didn't load. Try again in a minute.",
  },
  add: {
    title: "Add a version", name: "What's it called?", nameHint: "Like Uncensored version.",
    line: "What's different, in a few words?", lineHint: "Players read this when they pick. Like: More blood and scarier bosses.",
    who: "Who is it for?", everyone: "Everyone", everyoneLine: "Anyone your answers say it's OK for can pick it.",
    adults: "Grown-ups only", adultsLine: "Only people who have shown they're 18 or older see it.",
    young: "Only a maker 18 or older can add one for grown-ups.", go: "Add it",
  },
  page: {
    words: "Name and words", files: "Its files", filesNone: "Pick where its files come from.", get: "Get these files", getting: "Getting them…", got: "We have its files.",
    ages: "What's in it", agesNone: "Tell us what's in it, and we work out its age.", save: "Save", saved: "Saved.",
    send: "Send it for a check", sending: "Sending…", again: "Send it again", play: "Try it",
    left: "Before you can send it", needs: { files: "Add its files.", ages: "Say what's in it.", live: "Get your game on Ruken first." },
    waiting: "Our team is looking", waitingLine: "Our team looks at every version before it goes live. If you change it now, send it again.",
    waitingAdults: "Our team looks at every 18+ version before it goes live. Only grown-ups who have shown their age get this one.",
    live: "Live", liveLine: "Players can pick it now.", newer: "You changed it. Players keep what they have until you send it and we say yes.",
    draft: "Not sent yet", sentBack: "Sent back", sent: (days: string) => `Sent ${days}`, since: (days: string) => `Players got it ${days}`,
    off: "Throw it away", ask: (name: string) => `Throw ${name} away?`, askLine: "Its files are deleted, and nobody can play it any more. You can't undo this.",
    keep: "Keep it", failed: "That didn't save. Try again.", back: "Versions", from: (where: string) => `from ${where}`,
  },
  wrong: {
    name: "Type a name with 3 to 40 letters.", same: "You have a version with that name already. Pick another.",
    line: "Say what's different, in up to 60 letters.", who: "Say who it's for.",
    fixed: "Players have this version, so who it's for stays the same. Add another version instead.",
    adult: "Only a maker 18 or older can have a version for grown-ups.",
    young: "This version is for grown-ups, so it must come out 18+. Yours comes out younger. Make it a version for everyone, or change your answers.",
    old: "That comes out 18+, and this version is for everyone. Add one for grown-ups instead.",
    files: "Add its files first.", ages: "Say what's in it first.", live: "You can send it once your game is on Ruken.",
    sites: "The websites your game uses changed. Get this version's files again, then send it.",
    nothing: "Players have this already. Change something first.", missing: "We can't find that version.", many: "That's 20 versions already. Throw one away first.",
    invalid: "That didn't work. Try again.",
  },
};
