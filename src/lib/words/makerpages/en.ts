// How we choose and For makers (docs/mockups/player/public.html). Each sentence is true today: section 7 of the public
// pages spec says what each waits for. Every `person` and `ai` pair is one thing said two ways, and check.ts picks.
const personLooks = "A person looks at every game sent in";
const personPlays = "Nothing gets in without a person playing it.";
const obvious = "turns down only the obvious noes, such as a game that doesn't start or has ads.";
const restPlayed = "A person plays everything else";
const asks = "Is it fun? Does it work? Is it the game you see on its page?";

const sent = { title: "The maker sends it in", detail: "With clips of the game being played, and answers about what's in it." };
const decided = [
  { title: "It goes out, or it goes back", detail: "If it goes back, the maker gets a note that says why." },
  { title: "Every change is checked too", detail: "Players keep playing the old version while the maker waits." },
] as const;

export const words = {
  looks: {
    person: `${personLooks}. ${personPlays}`,
    ai: `Our AI looks first and ${obvious} ${restPlayed}.`,
  },
  /** Stands in for a game's name in the notes makers get. */
  yourGame: "Your game",
  choose: {
    title: "How we choose - Ruken", description: "How a game gets on Ruken, and why some are sent back.",
    headline: "Nothing gets in until a person plays it.",
    intro: "Ruken is picky. Not every game gets in. Getting in means something.",
    see: "See the games", send: "Send your game in",
    path: "What happens to a game",
    steps: {
      person: [sent, { title: personLooks, detail: `${personPlays} ${asks}` }, ...decided],
      ai: [sent, { title: "Our AI looks first", detail: `It ${obvious}` }, { title: restPlayed, detail: asks }, ...decided],
    },
    getsIn: "What gets a game in",
    reasons: [
      "It's fun. We wanted another go.",
      "It starts, and it keeps going.",
      "It's a game, and it's the one you saw on its page.",
      "It works with a gamepad.",
      "Its name, words and pictures are its own.",
      "The age on it is right.",
      "It has no pornography, gambling or ads.",
    ],
    sentBack: "What gets one sent back", notes: "These are the notes makers get, word for word.",
    notYet: "When it isn't good enough yet",
    example: "Nothing happens for the first minute, so start with the first jump.",
    exampleNote: "The underlined part is an example. The person who played the game writes it.",
    again: "Sent back isn't the end", fix: "The note says what to fix. Fix it, then send it again.",
    tools: "How it was made doesn't matter",
    anyTools: "Makers can use any tools they like, AI too. We judge the game, not how it was made. And nobody can pay to move a game up the feed.",
    close: "See what got in.",
  },
  makers: {
    title: "For makers - Ruken", description: "Put your game on Ruken. A person plays every game before it goes out.",
    headline: "Your game, next to good ones.",
    intro: "Ruken is picky. A person plays every game before it goes out, so yours sits next to good ones.",
    send: "Send your game in", guide: "Read the maker guide",
    decides: "A person decides what gets in.", note: "If something needs fixing, you get a note that says what.",
    noteTitle: "A note makers get", choose: "How we choose",
    tools: "Made with AI? Welcome. Slop? Not here.",
    anyTools: "Use any tools you like. We judge the game, not how it was made. If it runs in a browser, you can send it.",
    engines: ["Three.js", "PixiJS", "Godot", "Unity", "Unreal", "GameMaker", "Bevy"],
    yours: "It's still your game.", keep: "Not exclusive. Keep it on itch.io or anywhere else too. You can take it off Ruken any time.",
    find: "Players find it.",
    feed: "New games go near the top so they get seen. Good games rise because people play them. Nobody can pay to move a game up the feed.",
    computer: "The Ruken feed on a computer: Floor Fifty's clip fills the screen, with its name and a Play button",
    phone: "The Ruken feed on a phone: Floor Fifty's upright clip, with its name and a Play button",
    pictures: "The feed, on a computer and on a phone. Your clip fills the screen, and Play is right there. Anyone can watch without signing in.",
    paid: "Two ways to get paid.",
    ways: [
      "Keep 70% of every extra you sell. Extras aren't open yet.",
      "Half of every membership goes to makers, shared by how long people play. Nobody pays yet: Ruken is free in the public beta.",
    ],
    fees: "Tax and payment fees come off first. Ruken's own games take nothing from the makers' pool.",
    agreement: "Read the maker agreement",
    how: "How to send a game in",
    join: { title: "Join Ruken", detail: "With a US or Canadian phone number. It's free." },
    add: { title: "Add your game", detail: "Open Studio, connect GitHub and choose your game's files. Add clips of it being played." },
    try: { title: "Try it, then send it", detail: "Play it on Ruken yourself first. Then press Send for a check." },
    /** The sentence from `looks` comes before this one. */
    wait: { title: "Wait to hear", detail: "Studio shows the next decision day." },
    out: { title: "Players find it", detail: "Your clip goes in the feed, and your game gets its own link to share." },
    close: "Made a game?",
  },
} as const;
