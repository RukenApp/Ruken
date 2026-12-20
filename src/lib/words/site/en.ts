export const words = {
  locale: "en",
  // The reading pages (site.html #privacy and #cookiep): a short version first, then parts the chips jump to.
  longRead: {
    onThisPage: "On this page",
    shortVersion: "The short version",
    changed: (day: string) => `Changed on ${day}`,
  },
  draft: "This is a draft. A lawyer has not checked it yet.",
  foot: {
    players: "Players", play: "Start playing", join: "Join Ruken",
    makers: "Makers", add: "Add your game", agreement: "Maker agreement",
    smallPrint: "The small print", privacy: "Privacy", cookies: "Cookies",
    closing: "Ruken, 2026. Texts come from Ruken only. We never ask for your code.",
  },
} as const;
