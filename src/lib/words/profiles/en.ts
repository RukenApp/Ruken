export const words = {
  makerPage: {
    edit: "Edit page", more: "More", links: "Links", games: "Games", elsewhere: "Elsewhere",
    gone: "This page isn't here", moved: "It moved, or it was taken down.", back: "Back to the feed",
    gameOn: (site: string) => `A game on ${site}`,
    title: "Give the link a name.", titleLong: "A link's name can be up to 60 characters.",
    addressLong: "That address is too long.", https: "A link starts with https://",
    limit: "You can have up to 30 links.", kind: "Pick a kind of link.",
    unknown: "We don't have an icon for that site yet. Add it as a link.",
    photoType: "A photo is a JPEG, PNG or WebP picture.",
    photoLarge: (size: string) => `That photo is ${size} MB. A photo can be up to 5 MB.`,
    photoBad: "That file doesn't look like a picture. Save it as a JPEG or PNG and try again.",
    taken: "That one is taken. Pick another.", address: "Use 3 to 30 letters, numbers, dots or hyphens.",
    name: "Use 1 to 40 characters.", line: "Use up to 100 characters.", theme: "Pick one of the colours shown.",
    confirm: "Type your page's address.", missing: "That link isn't here.",
    sites: { steam: "Steam", itch: "itch.io", google: "Google Play", apple: "the App Store", epic: "Epic Games", gog: "GOG" },
  },
  pageReport: {
    title: "Report this page", withdraw: "Take it back", change: "Change report",
    reasons: { sexual: "It's not OK for kids", hateful: "It's mean or hateful",
      copied: "It's pretending to be someone else", scam: "A link goes somewhere bad" },
    failed: "Your report didn't load.", kept: "We couldn't take your report back.",
  },
} as const;
