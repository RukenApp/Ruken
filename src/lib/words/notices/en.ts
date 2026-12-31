const many = (n: number, one: string, more: string) => (n === 1 ? `1 ${one}` : `${n} ${more}`);

export const words = {
  locale: "en",
  title: "What we tell you about",
  tile: "Pick what we email you",
  back: "Studio",
  line: (email: string) =>
    `It all stays in your Studio. Pick what we also email to ${email}. This is just for you, not your team.`,
  change: "Change my email",
  none: "Add your email first. Then you can pick what we send you.",
  add: "Add my email",
  soon: "Email, within the hour",
  daily: "Email, once a day",
  off: "Only in your Studio",
  failed: "That didn't save. Check your Wi‑Fi or data, then try again.",
  kinds: {
    help: "A player needs help",
    reports: "What we decided about reports",
    checks: "Ruken checked something of yours",
    oks: "A change needs your yes",
    playtesters: "Someone asked to playtest",
    reviews: "New reviews",
    sales: "Sales",
    team: "Someone joined your team",
    talks: "New talks",
  },
  mail: {
    subject: "News from your Ruken Studio",
    hello: "Here's what's new.",
    lines: {
      help: (n: number, game: string) =>
        n === 1 ? `A player needs help with ${game}.` : `${n} players need help with ${game}.`,
      reports: (n: number) =>
        n === 1 ? "There's an answer from Ruken about a report." : `There are ${n} answers from Ruken about reports.`,
      checks: (_n: number, name: string) => `There's news from Ruken about ${name}.`,
      oks: (_n: number, game: string) => `Someone changed ${game}, and it needs your yes.`,
      playtesters: (n: number, game: string) =>
        n === 1 ? `A player asked to playtest ${game}.` : `${n} players asked to playtest ${game}.`,
      reviews: (n: number, game: string) => `${game} has ${many(n, "new review", "new reviews")}.`,
      sales: (n: number, game: string) => `You sold ${many(n, "extra", "extras")} in ${game}.`,
      team: (n: number, studio: string) => `${many(n, "person", "people")} joined ${studio}.`,
      talks: (n: number, game: string) => `${game} has ${many(n, "new talk", "new talks")}.`,
    },
    change: "To pick what we email you:",
    look: "Take a look",
    pick: "Pick what we email you",
    stop: "Stop these emails",
  },
  cli: {
    noEmail: "Add an email on ruken.io in Settings first.",
    young: "This is for people 18 and over.",
    missing: "We can't find that.",
    pick: "Say which one, and on or off.",
  },
};
