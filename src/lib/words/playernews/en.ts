export const words = {
  locale: "en",
  title: "Emails we send",
  line: (email: string) => `Pick what we email to ${email}. Emails about your account always come.`,
  kinds: {
    playtest: { title: "Playtests", line: "When you get into one" },
    wishlist: { title: "Your wishlist", line: "When a game on it comes out" },
    follow: { title: "Makers you follow", line: "When one puts up a new game" },
  },
  failed: "That didn't save. Check your Wi‑Fi or data, then try again.",
  count: (on: number) => (on === 0 ? "Off" : on + " on"),
  /** The page the link at the end of an email opens. */
  stop: {
    title: "Stop these emails?",
    player: "We'll stop emailing you news about games and the makers you follow.",
    maker: "We'll stop emailing you about your games and your studio.",
    still: "Codes and notes about your account still come.",
    press: "Stop these emails",
    done: "They're off",
    line: "We won't email you about this again.",
    back: "Turn some back on",
  },
  mail: {
    /** The subject when there is more than one thing to tell. For one thing, that thing is the subject. */
    subject: "News about your games on Ruken",
    playtest: (game: string) => `You're in the ${game} playtest`,
    wishlist: (game: string) => `${game} from your wishlist is out`,
    follow: (game: string) => `New from a maker you follow: ${game}`,
    hello: "Here's what's new.",
    change: "To pick what we email you:",
    /** The email's buttons and small print. */
    open: (game: string) => `Open ${game}`,
    pick: "Pick what we email you",
    stop: "Stop these emails",
  },
};
