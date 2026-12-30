// The words of a game's try link (Slice 4b, studio.html#preview and game.html#soon.trylink): its page, the bar while someone tries,
// and what everyone else who opens the link sees.
export const words = {
  title: "Try it first",
  back: (game: string) => `Back to ${game}`,
  lede: (game: string) => `Play ${game} exactly as players will, on any phone or computer.`,
  team: "Only you and your playtesters can open this link.",
  you: "Only you can open this link.",
  /** The same two for a studio's game. */
  owners: {
    team: "Only you, the other Owners and your playtesters can open this link.",
    you: "Only you and the other Owners can open this link.",
  },
  days: "It works for 7 days.",
  stopped: "This link stopped working",
  renew: "Try links work for 7 days. Make a new one to share.",
  make: "Make a new link",
  failed: "That didn't work. Try again.",
  copy: "Copy",
  play: "Play it here",
  point: "Point your phone's camera here",
  opens: "It opens the game on your phone.",
  code: (game: string) => `QR code that opens ${game} on your phone`,
  /** The bar under the game. */
  bar: "This is a try. What you earn or buy here isn't kept.",
  /** The way there from Check it, then send, and from a game's home. */
  phone: "Try it on a phone",
  hint: "Play it on a phone before players can",
  only: "Only playtesters can play it now",
  soon: (game: string) => `${game} isn't out yet.`,
  ask: (maker: string) => `You can ask ${maker} to let you playtest it.`,
  /** Under Made with, where a game's files are chosen. */
  guide: "Short guide",
  askUs: "Not sure? Ask us",
  asking: "Ask to playtest",
  see: "See the game",
  old: "Try links work for 7 days. Ask whoever sent it for a new one.",
  find: "Find a game",
};
