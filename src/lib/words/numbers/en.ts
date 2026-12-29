import type { Counted } from "../counts.ts";

/** Numbers in Studio: its cards, and the same rows as a spreadsheet. */
export const words = {
  locale: "en",
  emptyLine: (game: string) => `Once people play ${game}, you'll see how many played and whether they came back.`,
  onLast: { "7d": (change: string) => `${change} on last week`, "28d": (change: string) => `${change} on the 28 days before`, "12m": (change: string) => `${change} on the year before` },
  ofPlayers: (percent: string) => `${percent} of players`,
  best: ((day, people) => `${day} was your best day: ${people} people.`) as (day: string, people: string, n: number) => string,
  everyDay: "See every day",
  people: ((shown) => `${shown} people`) as Counted,
  since: (day: string) => `We started counting these on ${day}.`,
  none: "Nothing to show yet.",
  feed: {
    title: "From the feed to playing", lede: "How often each step happened.",
    shown: "Saw a clip", watched: "Watched 3 seconds", played: "Tapped Play", stayed: "Played 5 minutes",
    ofWatched: (percent: string) => `${percent} of watchers`, ofPlayed: (percent: string) => `${percent} of those who tapped`,
  },
  clips: {
    title: "Your clips", lede: "Which clip gets people to tap Play.", best: "Best",
    upright: (n: number) => `Upright clip ${n}`, wide: (n: number) => `Wide clip ${n}`,
    shown: ((times) => `Shown ${times} times`) as Counted, shownFew: "Shown fewer than 10 times",
    tapped: (percent: string) => `${percent} tapped Play`, tappedFew: "Fewer than 10 tapped Play",
  },
  alike: (game: string, percent: string) => `Games like ${game}: about ${percent} come back the next day.`,
  sources: { title: "Where they came from", feed: "The feed", maker_page: "Your page", friend: "Sent by a friend", search: "Search", other: "Somewhere else" },
  devices: { title: "What they played on", phone: "Phone", computer: "Computer", tablet: "Tablet" },
  places: { title: "Where they live", other: "Other places" },
  money: {
    title: "Money", pool: "Play time from members", poolLine: "Your share of the members' pool",
    rule: "Extras are after fees, on the day they sold. Play time is added when a month's statement is final. What you pay creators isn't taken off here.",
  },
  reviews: {
    title: "Reviews", score: "Score now", fresh: "New reviews", all: "All reviews", few: "It has a score from 3 reviews on.",
    moved: { up: (was: string) => `up from ${was}`, down: (was: string) => `down from ${was}`, same: "the same as before" },
  },
  share: (game: string) => `Share ${game}`,
  exact: "Sales and reviews are counted one by one.",
  privacy: "We never show who a player is. Numbers of players are to the nearest 10, and a group under 10 people has no number. The same numbers are in the Ruken CLI.",
  sheet: {
    get: "Get a spreadsheet", short: "Spreadsheet", making: "Making it", ready: "Your spreadsheet is ready.", failed: "The spreadsheet didn't work.", before: "Score before",
    name: (game: string, period: string) => `ruken-${game}-numbers-${period}.csv`,
    columns: { part: "Part", what: "What", number: "Number", unit: "Counted in" },
    since: "Counting started", alike: "Next day, in games like it", all: "All of it", people: "people", percent: "percent", minutes: "minutes", times: "times", dollars: "US dollars",
    percentPlayed: "percent who tapped Play", middle: "the middle one", sold: "sold", stars: "stars", reviews: "reviews",
  },
};
