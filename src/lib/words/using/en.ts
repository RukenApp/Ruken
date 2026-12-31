// The words of using Ruken as a studio: picking whom you use it as, what each level on a team can do, and what the team did.
export const words = {
  locale: "en",
  title: "Use Ruken as",
  open: (name: string) => `${name}. Use Ruken as someone else`,
  you: "You",
  news: (n: number) => `${n} new`,
  start: "Start a new studio",
  yours: "Your games, saves and settings stay yours, whoever you use Ruken as.",
  failed: "That didn't go through. Check your Wi-Fi or data, then try again.",
  gone: "You can't use Ruken as that studio any more.",
  /** Whom they use Ruken as changed after this page opened, in another tab or because an Owner changed the team. */
  changed: {
    title: "This page is out of date",
    line: "Who you use Ruken as changed after you opened it, so nothing was saved.",
    go: "Load it again",
  },
  /** On what a studio saved and liked. */
  team: "Only Owners and people who can edit see this.",
  followBack: "Follow back",
  /** What each level on a studio's team can do. */
  level: {
    owner: (studio: string) => `Everything: the team, prices, its page and name, and using Ruken as ${studio}.`,
    edit: (studio: string) =>
      `Uses Ruken as ${studio}: follow, like, save and read its inbox. Changes to games wait for an Owner's yes.`,
    numbers: (studio: string) => `Sees numbers. Can't use Ruken as ${studio}.`,
  },
  did: {
    title: "What the team did",
    way: "Who followed, liked, saved and changed what",
    today: "Today",
    yesterday: "Yesterday",
    left: "Someone who left the team",
    /** `who` is a name, or null for the one who reads it. */
    follow: (who: string | null, whom: string) => `${who ?? "You"} followed ${whom}`,
    unfollow: (who: string | null, whom: string) => `${who ?? "You"} stopped following ${whom}`,
    like: (who: string | null, game: string) => `${who ?? "You"} liked ${game}`,
    unlike: (who: string | null, game: string) => `${who ?? "You"} took back a like on ${game}`,
    save: (who: string | null, game: string) => `${who ?? "You"} saved ${game}`,
    unsave: (who: string | null, game: string) => `${who ?? "You"} took ${game} off the saved list`,
    as: (studio: string) => `as ${studio}`,
    only: (studio: string) => `Only Owners and people who can edit see this. Everyone else just sees ${studio}.`,
    empty: "Nothing yet",
    emptyLine: "What the team follows, likes, saves and changes shows up here.",
  },
} as const;
