import { PREFIX } from "./prefix.js";

const reasons =
  "hateful, scam or other. A game or a page can also be sexual or copied, a game also gambling, ads, violence or broken, and a talk, an answer or a review also not_for_kids or private_info";

export const player = {
  nothing: "Nothing here yet.",
  done: "Done.",
  more: "There's more on ruken.io.",
  search: {
    usage: `${PREFIX} search <words>`,
    summary: "Find games, makers and people.",
    games: "Games",
    makers: "Makers",
    people: "People",
    none: "We didn't find anything.",
    by: (/** @type {string} */ maker) => `by ${maker}`,
  },
  see: {
    usage: `${PREFIX} see <game> | see <game> reviews|talks | see @<name>`,
    summary: "Read a game's page, its reviews and talks, or someone's page.",
    made: "Games",
    about: "About",
    kind: "Kind",
    plays: "Plays with",
    players: "Players",
    languages: "Languages",
    age: "For ages",
    marks: "Has",
    versions: "Versions",
    news: "News",
    earn: "Achievements",
    secret: "A secret one",
    more: "More from this maker",
    yours: "You",
    check: "You need an age check on ruken.io before you can play this.",
    score: (/** @type {number} */ count, /** @type {number | null} */ mean) =>
      `${count} ${count === 1 ? "review" : "reviews"}${mean === null ? "" : ` · ${mean} of 5`}`,
    own: "It's yours",
    wishlisted: "On your wishlist",
    followsGame: "You follow its news",
    followsMaker: "You follow its maker",
    reposted: "You reposted it",
    counts: (/** @type {{followers:number,following:number}} */ { followers, following }) =>
      `${followers} ${followers === 1 ? "follower" : "followers"} · follows ${following}`,
    friend: "You're friends.",
    blocked: "You blocked them.",
    muted: "You muted them.",
    restricted: "You restricted them.",
    stars: (/** @type {number} */ stars) => `${stars} of 5`,
    mine: "yours",
    closed: "closed",
    pinned: "pinned",
    hidden: "This was taken down.",
    answers: (/** @type {number} */ n) => (n === 1 ? "1 answer" : `${n} answers`),
  },
  marks: {
    like: { summary: "Like a game.", on: "Liked.", off: "Like taken back." },
    save: { summary: "Save a game for later.", on: "Saved.", off: "No longer saved." },
    repost: { summary: "Repost a game.", on: "Reposted.", off: "Repost taken back." },
    wishlist: {
      summary: "Put a game that isn't out yet on your wishlist.",
      on: "It's on your wishlist.",
      off: "It's off your wishlist.",
    },
    usage: (/** @type {string} */ name) => `${PREFIX} ${name} <game> [off]`,
  },
  follow: {
    usage: `${PREFIX} follow <game> [off] | follow @<name> [off]`,
    summary: "Follow a game's news, or a person.",
    on: "You follow them now.",
    off: "You don't follow them any more.",
    gameOn: "We'll tell you when it has news.",
    gameOff: "You won't get its news any more.",
  },
  taste: {
    usage: `${PREFIX} taste | taste <game> more|less|none [game|maker|genre|mood] | taste forget <id> | taste fresh`,
    summary: "See and change what your feed shows you.",
    more: "More like",
    less: "Less like",
    saved: "Saved.",
    forgotten: "Forgotten.",
    fresh: "Your feed starts over.",
    none: "You haven't told your feed anything yet.",
  },
  library: {
    usage: `${PREFIX} library [saved|liked|reposts|sent|bought]`,
    summary: "See your games.",
    played: "Played",
    wishlist: "Wishlist",
    playtests: "Playtests",
    minutes: (/** @type {number} */ seconds) =>
      seconds < 3600 ? `${Math.max(1, Math.round(seconds / 60))} min` : `${(seconds / 3600).toFixed(1)} hours`,
    out: "comes out",
    gone: "not on Ruken any more",
    older: "Some things you own are for when you're older.",
  },
  review: {
    usage: `${PREFIX} review <game> <1-5> ["Words"] [--tell-a-friend yes|no] [--show-played yes|no] | review delete <game> | review useful <review> yes|no|none`,
    summary: "Review a game you played, take your review back, or say one was useful.",
    saved: "Review saved.",
    deleted: "Review deleted.",
    voted: "Thanks.",
  },
  talk: {
    usage: `${PREFIX} talk read <talk> | talk start <game> <title> [--body <body>] | talk answer <talk> <words> [--under <answer>] | talk change <talk> <title> [--body <body>] | talk change --answer <answer> <words> | talk like <talk> [off] | talk like --answer <answer> [off] | talk delete <talk> | talk delete --answer <answer>`,
    summary: "Read a talk and join in as a player.",
    started: "Talk started.",
    answered: "Answer sent.",
    changed: "Changed.",
    deleted: "Deleted.",
    liked: "Liked.",
    unliked: "Like taken back.",
  },
  ask: {
    usage: `${PREFIX} ask <game> wont_start|save|other <words> | ask read <question> | ask again <question> <words> | ask fixed|open <question>`,
    summary: "Ask a game's maker for help, just between you and them.",
    sent: "Sent. The answer comes to your inbox.",
    fixed: "Marked as fixed.",
    open: "Open again.",
    you: "You",
    hidden: "This message was taken down.",
  },
  friends: {
    usage: `${PREFIX} friends`,
    summary: "See your friends: people you follow who follow you.",
    none: "No friends yet. You're friends with someone once you follow each other.",
  },
  share: {
    usage: `${PREFIX} share <game> <friend>... | share --talk <talk> <friend>...`,
    summary: "Send a game or a talk to your friends.",
    sent: "Sent.",
  },
  people: {
    usage: `${PREFIX} people | people block|mute|restrict <name> [off]`,
    summary: "See and change who you blocked, muted or restricted.",
    block: "Blocked",
    mute: "Muted",
    restrict: "Restricted",
    on: { block: "Blocked.", mute: "Muted.", restrict: "Restricted." },
    off: { block: "Not blocked any more.", mute: "Not muted any more.", restrict: "Not restricted any more." },
  },
  report: {
    usage: `${PREFIX} report game|person|talk|answer|review <game, name or id> <reason> [--note <note>] | report take-back game|person|talk|answer|review <game, name or id>`,
    summary: `Tell Ruken about something that breaks the rules. The reason is ${reasons}.`,
    sent: "Thanks for telling us. We'll take a look.",
    back: "Report taken back.",
  },
  playtest: {
    usage: `${PREFIX} playtest <game> [leave|take-back]`,
    summary: "Ask to try a game before it's out, take that back, or stop.",
    asked: "Asked. The maker's answer comes to your inbox.",
    back: "You don't ask any more.",
    left: "You stopped playtesting it.",
  },
  inbox: {
    none: "No news.",
    answer: (/** @type {string} */ id) => `Read it: ${PREFIX} ask read ${id}`,
    talk: (/** @type {string} */ id) => `Read it: ${PREFIX} talk read ${id}`,
    open: (/** @type {string} */ path) => `See it: ruken.io${path}`,
    fresh: "new",
  },
  settings: {
    usage: `${PREFIX} settings | settings <name> on|off | settings language <code>`,
    summary: "See and change your settings.",
    language: "Language",
    learning: "Feed learns what you like",
    locked: "off until a parent says yes",
    on: "on",
    off: "off",
    saved: "Saved.",
    alerts: {
      answers: "Alerts for answers",
      playtests: "Alerts for playtests",
      wishlist: "Alerts for your wishlist",
      updates: "Alerts for game news",
      likes: "Alerts for likes",
    },
    friends: {
      playing: "Friends see what you play now",
      played: "Friends see what you played",
      earned: "Friends see what you earned",
    },
    rest: "Your name and address are in `page`. Your password, phone, email, cookies and leaving Ruken are on ruken.io/settings.",
  },
  membership: {
    usage: `${PREFIX} membership | membership cancel`,
    summary: "See your membership, or cancel it.",
    says: (/** @type {{state:string,until?:string,renews?:boolean}} */ { state, until, renews }) => {
      const day = until ? new Date(until).toLocaleDateString("en-US", { dateStyle: "long" }) : "";
      switch (state) {
        case "free":
          return "You're a member, for free.";
        case "paid":
          return renews
            ? `You're a member. It renews on ${day}.`
            : `You're a member until ${day}. Your last payment didn't go through: see ruken.io/settings/membership.`;
        case "canceling":
          return `You canceled. You're a member until ${day}. To keep it, see ruken.io/settings/membership.`;
        default:
          return "You're not a member. You can join on ruken.io.";
      }
    },
  },
  computers: {
    usage: `${PREFIX} computers | computers rename <number> <name> | computers remove <number>`,
    summary: "See and remove the computers that can use your Ruken.",
    here: "this one",
    used: "last used",
    renamed: "Renamed.",
    removed: "Removed. That computer can't use your Ruken any more.",
  },
};
