import { agoIn } from "../relative-time.ts";
// The words about keys that let an AI helper, a script or GitHub act for a maker (slice 4b).
export const words = {
  locale: "en",
  ago: agoIn("en", "just now"),
  page: {
    title: "AI helpers and keys",
    line: "Anything you can do here, your AI helper can do too: add a game, answer the questions, send it, read your numbers.",
    back: "Your studio",
    set: {
      signIn: "npx @ruken/cli sign-in",
      mcp: "npx @ruken/cli mcp",
      copy: "Copy",
      title: "Set up your AI helper",
      one: "1. Type this once on the computer your AI helper is on. You press Yes on Ruken, and pick what it can do:",
      two: "2. Paste this where your AI helper adds tools:",
      three: "3. Say what you want, like \"Send Moss Runner's newest version and post what's new.\"",
    },
    keys: "Keys",
    keysLine: (maker: string) =>
      `A key lets a helper or a script act for ${maker}, and does no more than you may do there. Only you can see or remove your keys, and History says which one made a change.`,
    own: "your own games",
    none: "No keys yet.",
    make: "Make a key",
    remove: "Remove",
    removeOf: (name: string) => `Remove the key ${name}`,
    copy: "Copy the key",
    made: "Key made. Copy it now: we only show it once.",
    fresh: "new",
    used: (ago: string) => `used ${ago}`,
    unused: (ago: string) => `made ${ago}, not used yet`,
    stopped: "not used for 90 days, so it stopped working",
    script: "Big team? The same commands work in your own scripts. Put a key in RUKEN_KEY.",
    computers: "Computers where you said it can do everything are in Settings.",
    see: "Your computers",
  },
  /** What a key can do. The three are the roles of a team. */
  role: { owner: "Owner", edit: "Can edit", numbers: "Can see numbers" },
  roleLine: {
    owner: "Everything there, including prices, sending games and the team.",
    edit: "Game pages, clips, updates, achievements and talks. In a studio it asks an Owner before anything goes for a check.",
    numbers: "Numbers and reviews only. Can't change anything.",
  },
  editOwn: "Game pages, clips, updates, achievements and talks. You send what it changed for a check yourself.",
  ownerOwn: "Everything there, including prices and sending games.",
  make: {
    title: "Make a key",
    name: "What's it for?",
    example: "Like: Build computer",
    can: "What it can do",
    go: "Make the key",
    busy: "Making",
  },
  remove: {
    ask: (name: string) => `Remove ${name}?`,
    line: "Whatever uses this key stops working right away. You can make a new key any time.",
    yes: "Remove",
    keep: "Keep it",
    busy: "Removing",
    done: "Key removed",
  },
  github: {
    title: "Send new versions from GitHub",
    on: "When you put new files on GitHub for a live game, we send them for a check within about an hour. Nothing is sent while something else in that game waits for you.",
    agree:
      "Nothing is sent right now, because our agreement for makers has changed. Send a game yourself once and say yes to it.",
    off: "Off. New files on GitHub wait until you send them from Versions.",
    by: (name: string) => `Turned on by ${name}.`,
    only: "An Owner can change this.",
  },
  /** The page that lets a computer in, where someone picks what it may do. */
  let: {
    can: "What it can do",
    all: "Everything you can do",
    allLine:
      "Like you: in your own games, in every studio you're in, and as a player. It can read your inbox and library, and post as you.",
    for: (maker: string) =>
      `The other choices are for ${maker} only. You can remove it any time in AI helpers and keys.`,
    done: "You can close this page and go back to your terminal.",
    see: "See your keys",
  },
  wrong: {
    name: "Say what the key is for.",
    long: "Use at most 60 letters.",
    many: "Too many tries. Wait a while and try again.",
    full: "You have 20 keys. Remove one first.",
    gone: "You can't make that key here any more.",
    signedOut: "You're signed out. Sign in again, then try once more.",
    failed: "That didn't save. Check your Wi-Fi or data, then try again.",
  },
  cli: {
    no: "This key can't do that. It is for one maker, with one role. See ruken.io/make/studio/keys.",
    none: "No keys yet.",
    role: "Pick what it can do: --role edit or --role numbers. Only the site makes a key that can do everything.",
    noKey: "You have no key with that name. See them with: ruken keys",
    two: "You have more than one key with that name. Remove it on ruken.io/make/studio/keys.",
  },
} as const;
