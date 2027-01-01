// Every word a player reads about extras, and about their own membership in Settings (Slice 9). The makers' are in ../selling.
// The buy card's own words are `buy` in ../paying. Prices, days and percents come in already written for the person's language.
const retry = "Try again";
const connection = "Check your Wi-Fi or data, then try again.";
const failed = "That didn't go through. " + connection;
const unsure = "We couldn't tell if that went through. " + connection;
const back = "Back to the store";
const keeps = "Everything you bought stays yours.";

export const words = {
  title: "Store",
  pass: "Season pass",
  extra: "Extra",
  tile: {
    from: (maker: string) => `Extras from ${maker}`,
    all: (count: number) => (count === 1 ? "1 extra" : `All ${count} extras`),
    none: "No extras yet",
    noneLine: (maker: string) => `${maker} hasn't added any.`,
  },
  buy: (price: string) => `Buy · ${price}`,
  buyPass: (name: string, price: string) => `Buy ${name} · ${price}`,
  owned: "You have this",
  until: (day: string) => `Until ${day}`,
  over: "This season is over. Everyone who bought it keeps every level.",
  page: {
    more: "More extras",
    once: "Pay once. It never renews, and it's yours to keep.",
    noRefunds: "Extras can't be refunded, so check before you buy.",
    failed: "The store didn't load",
    failedLine: connection,
    retry,
  },
  paused: "Buying is off for a bit.",
  // What the buy card says besides its own words.
  card: {
    opened: (game: string) => `${game} opened this.`,
    noRefund: "This can't be refunded.",
    back,
    unsure: "We couldn't tell if that went through. Check again to finish it: you won't pay twice.",
    check: "Check again",
    checking: "Checking",
    askHelp: "Something went wrong with this payment. Ask Help.",
    changed: "This extra changed since you opened it. Check it before you pay.",
    gone: "This isn't in the store any more.",
    older: "This extra changed after you started to pay. You pay the price from then.",
    test: "This is a test. Nobody pays.",
    signIn: (name: string) =>
      `Then ${name} stays with your account. After you sign in, you go straight back to buying it.`,
    // Over a game, joining first.
    join: (game: string) => `You have to join Ruken to buy this. Joining closes ${game}.`,
    stay: "Stay in the game",
    // Until real payments are in, a test card and a test wallet stand where Coinflow's own form will be.
    testCard: "Pick a test card",
    works: "A card that works",
    turnedDown: "A card that's turned down",
    walletYes: "Say yes",
    walletNo: "Say no",
  },
  // The paused card in a game.
  playing: {
    extras: "Extras",
    failed: "Extras didn't load",
    failedLine: connection,
    retry,
    keep: "Keep playing",
    whole: "The whole store",
    back: "Back to Extras",
  },
  // The small note over a game.
  note: {
    bought: (name: string) => `You got ${name}`,
    achievement: "Achievement",
    have: (percent: string) => `${percent} of players have it`,
    few: "Fewer than 10 players have it",
    fresh: "New",
    freshLine: "New game, so no numbers yet",
    test: "Only a test. Nothing is kept.",
  },
  own: {
    count: (extras: number) => (extras === 1 ? "1 extra" : `${extras} extras`),
    none: "None yet",
    bought: (day: string) => `Bought ${day}`,
    play: "Play",
    gone: (game: string) => `${game}, not on Ruken any more`,
    everywhere: "Yours on every phone, tablet and computer you sign in on.",
    older: "Some things you own are for when you're older.",
  },
  membership: {
    title: "Membership",
    member: "You're a member",
    cancelled: "Cancelled",
    not: "Not a member",
    // Beside Membership in Settings, only while it is true.
    now: "Free for now",
    free: "Free until launch",
    freeLine: "After launch it's $9.99 a month. Nothing is charged unless you say yes.",
    paid: (price: string) => `${price} a month`,
    next: (day: string) => `Next payment ${day}`,
    until: (day: string) => `You're a member until ${day}`,
    untilLine: "Nothing more is charged. " + keeps,
    none: "Join Ruken to play",
    join: "Join Ruken",
    again: "Join again",
    cancel: {
      go: "Cancel membership",
      ask: "Cancel your membership?",
      keep: "Keep my membership",
      sending: "Cancelling",
      failed,
      unsure,
      paid: (day: string) => `You stay a member until ${day}, and nothing more is charged.`,
      paidLine: keeps + " Join again any time.",
      free: `Your membership ends now. ${keeps} Join again any time.`,
    },
    refund: {
      go: "Ask for your money back",
      ask: (price: string) => `Get this month's ${price} back?`,
      line: "It goes back to how you paid, and your membership ends now. Extras and season passes stay yours, and can't be refunded.",
      // Two payments for the same days, and only one goes back.
      lineStays:
        "It goes back to how you paid. Another payment covers these days, so you stay a member. Extras and season passes can't be refunded.",
      yes: (price: string) => `Get my ${price} back`,
      sending: "Sending",
      failed,
      unsure,
      back: "Back",
      started: "A refund has started, and isn't finished yet.",
      // The provider said no. Trying again starts a new one.
      refused: "Your money couldn't go back, so nothing changed. Try again later, or ask Help.",
      title: "Money back",
      done: (price: string) => `${price} is on its way back`,
      doneLine: "Your membership has ended. " + keeps,
      stays: "Another payment covers these days, so you're still a member.",
      only: "Only membership can be refunded. Extras and season passes can't.",
    },
  },
};
