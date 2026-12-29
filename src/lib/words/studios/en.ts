// The words of a studio's team (slice 4b): Your studios, starting one, the team, an invite, and leaving.
const people = (n: number) => n === 1 ? "Just you" : `${n} people`;
const games = (n: number) => n === 1 ? "1 game" : `${n} games`;
/** "Pixel Fern's", and "Frog Friends'". */
const of = (name: string) => name + (/s$/i.test(name) ? "'" : "'s");

export const words = {
  locale: "en",
  role: { owner: "Owner", edit: "Can edit", numbers: "Can see numbers" },
  roleLine: {
    owner: "Everything, including the team, prices and taking a game off Ruken.",
    edit: "Game pages, clips, updates, achievements and talks. An Owner says yes to each change before we check it. Not the team, prices or taking a game off.",
    numbers: "Numbers and reviews only. Can't change anything.",
  },
  /** The way to the team, on Your games. */
  tile: { own: "Your own studio", team: (role: string) => `${role} · team and settings`, switch: "Your studios", yours: "You work in" },
  numbersOnly: "You can see numbers here. Tap a game to see its numbers and reviews. You can't change anything.",
  notLive: "It isn't live yet, so there are no numbers or reviews to see.",
  noGames: "No games here yet. An Owner adds them.",
  switch: {
    title: "Your studios", line: "Pick the one you want to work in.", own: "Just you", row: (role: string, n: number) => `${role} · ${games(n)}`,
    now: "You work here now", start: "Start a new studio", team: (studio: string) => `${of(studio)} team`,
  },
  /** A studio Ruken paused, for its team. */
  paused: {
    title: (studio: string) => `${studio} is paused`, closed: (studio: string) => `${studio} is closed`, row: (role: string) => `${role} · paused by Ruken`,
    askOwner: "Its Owners know why.", stays: "Its games stay where they are. The studio opens again by itself.", leaveLine: "If it opens again, an Owner can ask you back.",
    // As the page of a paused account says them (words/site, `held`), which only the pages about the site may read.
    until: (day: string) => `Until ${day}.`, forGood: "It's closed for good.", why: "Why",
    reasons: {
      hateful: "Being mean or hateful", sexual: "Sexual content", scam: "A scam, or taking people's info", copied: "Copying someone else's work",
      harassment: "Going after someone", fraud: "Fraud", threats: "Threats", other: "Breaking our rules",
    },
    asked: "We'll look again. We'll tell you soon.", kept: "We looked again. Our call stands.", help: "Get help",
  },
  start: {
    title: "What's your studio called?", line: "A new studio has its own page, games and team. Your own page and games stay as they are.",
    name: "Studio name", address: "Its address", hint: (handle: string) => `Its page: ruken.io/@${handle || "..."}`,
    go: "Start the studio", busy: "Starting", young: "You can start a studio once you're 18. A friend can ask you onto theirs before that.",
  },
  team: {
    title: (studio: string) => `${of(studio)} team`, count: people, back: "Your games", you: (name: string) => `${name} (you)`,
    shown: "shown on the page", hidden: "hidden from the page", show: "Show me on the studio's page", young: "You aren't on the studio's page while you're under 18.",
    invite: "Invite someone", waiting: (role: string) => `${role} · waiting for a yes`, takeBack: "Take back", takeBackOf: (name: string) => `Take back the invite to ${name}`,
    change: (name: string) => `Change what ${name} can do`, who: "Who can do what", page: "The studio's page",
    money: "Being on the team never changes anyone's share of the money.", leave: (studio: string) => `Leave ${studio}`,
  },
  invite: {
    title: (studio: string) => `Invite to ${studio}`, address: "Their Ruken name or link", example: "leo or ruken.io/@leo", role: "What they can do",
    go: "Send invite", busy: "Sending", sent: (name: string) => `Invite sent to ${name}`, back: (name: string) => `Invite to ${name} taken back`,
  },
  change: {
    title: (name: string) => `What ${name} can do`, save: "Save", busy: "Saving", remove: (name: string) => `Remove ${name} from the team`,
    owner: (name: string) => `Make ${name} an Owner?`, ownerLine: (name: string) => `${name} can then change prices and the team, and take games off Ruken. You can change it back any time.`,
    ownerYes: "Make Owner", keep: "Keep it as it is",
    removeAsk: (name: string) => `Remove ${name} from the team?`, removeLine: (name: string) => `${name} can't open the studio's games any more. What ${name} made stays.`, removeYes: "Remove",
    saved: { owner: (name: string) => `${name} is an Owner now`, edit: (name: string) => `${name} can edit now`, numbers: (name: string) => `${name} can now see numbers only` }, removed: (name: string) => `${name} is off the team`,
    notOwner: "They can't be an Owner right now.", notEditor: "They can only see numbers right now.",
  },
  leave: {
    ask: (studio: string) => `Leave ${studio}?`, line: "You can't open its games any more. An Owner can ask you back.", yes: "Leave", stay: "Stay on the team",
    who: (studio: string) => `Who takes over ${studio}?`, whoLine: "You're its only Owner, so someone has to look after its games when you go. They become Owner right away, and we tell them.",
    heir: "Becomes Owner. Everything stays as it is.",
    keep: "Give the games to Ruken", keepLine: "The studio closes. We keep its games up, so players keep their saves and what they bought.",
    off: "Take the games off Ruken", offLine: "The studio closes. Players can't find or play its games any more.",
    go: (name: string) => `Make ${name} an Owner and leave`, busy: "Leaving", next: "Next",
    sure: (studio: string) => `Close ${studio} for good?`, sureKeep: "Its page and its team go, and Ruken looks after its games. Nobody can undo this.", sureOff: "Its page, its team and its games go. Nobody can undo this.", sureYes: "Close it",
  },
  join: {
    title: (by: string, studio: string) => `${by} asked you to join ${studio}`,
    as: { owner: "You'd be an Owner. You can change everything, including the team, prices and taking a game off Ruken.",
      edit: "You'd be able to edit: you change game pages, clips, updates, achievements and talks, and an Owner says yes to each change before Ruken checks it.",
      numbers: "You'd see the studio's numbers and reviews. You can't change anything." },
    seen: "Your name and photo show on the studio's page. You can turn that off any time.", seenYoung: "The team can see your name. You aren't on the studio's page while you're under 18.",
    yes: (studio: string) => `Join ${studio}`, no: "No thanks", busy: "Joining",
    gone: "This invite was taken back", goneLine: "Ask whoever sent it if you think that's a mistake.", inbox: "Back to your inbox", inboxName: "Inbox",
  },
  notice: {
    asked: (by: string, studio: string) => `${by} asked you to join ${studio}`, askedLine: "See what you could do there",
    handed: (studio: string) => `You're an Owner of ${studio} now`, handedLine: "You can change everything there.",
    held: (studio: string) => `Ruken paused ${studio}`, back: (studio: string) => `${studio} is back`, warned: (studio: string) => `${studio} got a warning`,
    joined: (name: string) => `${name} joined the team`,
  },
  wrong: {
    name: "Give it a name of 1 to 40 letters.", handle: "Use 3 to 30 small letters or numbers.", taken: "That address is taken. Try another one.",
    most: "You own as many studios as one person can.", young: "You have to be 18 or over for this.",
    person: "You can't ask anyone by that name. Check the spelling, or ask them for their ruken.io link.", notOwner: "They can't be an Owner right now.", notEditor: "They can only see numbers right now.",
    member: "They're already on the team.", asked: "They have an invite already. It waits for their yes.", full: "The team is full.",
    last: "Say who takes over first.", gone: "That changed while you were looking. Load the page again.", many: "That's a lot at once. Wait a while and try again.",
    failed: "That didn't go through. Check your Wi-Fi or data, then try again.", signedOut: "You're signed out. Sign in and try again.",
  },
  cli: {
    ownStudio: "You're working in your own studio, which has no team. Run npx @ruken/cli studios to see the others.", noStudio: "You can't work in a studio by that name. Run npx @ruken/cli studios to see yours.",
    noInvite: "There's no invite from that studio. Run npx @ruken/cli invites to see yours.", noMember: "There's nobody by that name on the team, or you can't change them here.",
    badRole: "Someone you ask can see numbers, or edit. Make someone an Owner on ruken.io.",
    numbersOnly: "You can only see numbers in this studio. Ask an Owner to change something.", ownerOnly: "You can't do that in this studio. Ask an Owner.",
  },
} as const;
