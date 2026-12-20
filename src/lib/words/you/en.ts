export const words = {
  title: "You", private: "Only you see this.", keep: "Keep playing", resume: "Continue",
  wishlistNews: "We'll tell you in your inbox the day each one comes out.",
  library: "Game library", owned: "What you own", mine: "My games", find: "Find games",
  games: (n: number) => !n ? "None yet" : n === 1 ? "1 game" : `${n} games`,
  tabs: { played: "Played", wishlist: "Wishlist", playtests: "Playtests" },
  lists: { saved: "Saved", liked: "Liked", reposts: "Reposts", sent: "Sent" },
  empty: {
    played: ["Nothing played yet", "Games you play show up here."],
    wishlist: ["Nothing on your wishlist yet", "Tap Wishlist on a game that isn't out yet."],
    playtests: ["No playtests yet", "When a maker invites you to test a game, it shows up here."],
    owned: ["Nothing bought yet", "Extras you buy in a game show up here."],
    saved: ["Nothing saved yet", "Games you save show up here."],
    liked: ["Nothing liked yet", "Games you like show up here."],
    reposts: ["No reposts yet", "Reposts show up here."],
    sent: ["Nothing sent yet", "Games you send to friends show up here."],
  } as const,
  friends: (n: number) => n === 1 ? "Sent to 1 friend" : `Sent to ${n} friends`,
  gone: "Not on Ruken any more · Your saves are kept", today: "Today", yesterday: "Yesterday",
  daysAgo: (days: number) => `${days} days ago`,
  weeksAgo: (weeks: number) => weeks === 1 ? "Last week" : `${weeks} weeks ago`,
  inMonth: (month: string) => `In ${month}`,
  failed: "That didn't save.", undoFailed: "That didn't undo.",
  duration: (seconds: number) => {
    const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds / 60);
    if (hours) return hours === 1 ? "1 hour" : `${hours} hours`;
    return minutes === 0 ? "Less than a minute" : minutes === 1 ? "1 minute" : `${minutes} minutes`;
  },
  played: (time: string) => `Played ${time}`, out: (day: string, month: string, time: string) => `Out ${day} ${month}, ${time}`, now: "Out now",
  invited: "You're invited to test it", asked: "You asked to test it", remove: "On your wishlist. Take it off",
  play: (game: string) => `Play ${game}`, history: (time: string, day: string) => `${time} · ${day}`,
  about: "Your feed learns from what you watch, play and tap.",
  parent: "You see the same games as everyone. When a parent says yes, your feed learns what you like.",
  on: "Turn it off to see the same games as everyone.", off: "It's off. You see the same games as everyone.",
  more: "More of", less: "Less of", nothing: "Nothing yet", watch: "Watch a few clips and it learns.",
  fresh: "Start my feed fresh", starting: "Starting fresh", started: "Started fresh",
  again: "Your feed starts again, like the first day.", removeChip: (name: string) => `Take it off: ${name}`,
};
