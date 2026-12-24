export const words = {
  /** Stands in for a name that is hidden. Everybody has one. */
  standIn: (n: number) => `Player ${n}`,
  makerPage: {
    edit: "Edit page", more: "More", links: "Links", games: "Games", elsewhere: "Elsewhere",
    gone: "This page isn't here", moved: "It moved, or it was taken down.", back: "Back to the feed",
    gameOn: (site: string) => `A game on ${site}`,
    title: "Give the link a name.", titleLong: "A link's name can be up to 60 characters.",
    addressLong: "That address is too long.", https: "A link starts with https://",
    limit: "You can have up to 30 links.", kind: "Pick a kind of link.",
    unknown: "We don't have an icon for that site yet. Add it as a link.",
    sections: "Pick each section only once.",
    photoType: "A photo is a JPEG, PNG or WebP picture.",
    photoLarge: (size: string) => `That photo is ${size} MB. A photo can be up to 5 MB.`,
    photoBad: "That file doesn't look like a picture. Save it as a JPEG or PNG and try again.",
    taken: "That one is taken. Pick another.", address: "Use 3 to 30 letters, numbers, dots or hyphens.",
    name: "Use 1 to 40 characters.", line: "Use up to 100 characters.", theme: "Pick one of the colours shown.",
    confirm: "Type your page's address.", missing: "That link isn't here.",
    sites: { steam: "Steam", itch: "itch.io", google: "Google Play", apple: "the App Store", epic: "Epic Games", gog: "GOG" },
  },
  pageEditor: {
    title: "Your page", back: "Back", save: "Save", saving: "Saving…", next: "Next",
    failed: "We couldn't save that. Try again.", see: "See your page",
    opened: (count: number) => count === 1 ? "Opened once." : `Opened ${count} times.`,
    rooms: { banner: "Banner", sections: "Sections", address: "Address", name: "Name", about: "About you", photo: "Photo", colours: "Colours", links: "Links" },
    use: "Use this", takeOff: "Take the banner off", saved: "Saved",
    sections: { links: "Links", activity: "What friends see", reposts: "Reposts", reviews: "Reviews", games: "Games" },
    questions: {
      banner: "Pick a banner for your page", sections: "What goes on your page?",
      address: "Pick your page's address", name: "What should your page call you?", about: "Say one line about you",
      photo: "Add a photo for your page", colours: "Pick your page's colours", "take-down": "Take your page down?",
    },
    address: (handle: string) => `ruken.io/@${handle}`,
    photo: "Pick a photo", another: "Pick another photo", original: "Ruken", theme: (id: number) => `Wada ${id}`,
    previous: "Previous colours", more: "More colours",
    range: (from: number, to: number, total: number) => `${from}–${to} of ${total}`,
    add: "Add a link", change: "Change", hide: "Hide", show: "Show", up: "Up", down: "Down", remove: "Remove",
    what: "What should the link say?", where: "Where does it go?", label: "Link name", kind: "Kind of link",
    kinds: { link: "A link", game_elsewhere: "A game somewhere else", social: "A small icon, for YouTube, Discord and the like" },
    takeDown: "Take down", putBack: "Put it back", unlisted: "Your page is down.",
    confirm: (handle: string) => `Your games stay up. Type @${handle} to take your page down.`,
  },
  // A name or a line of theirs that we hid. They can pick a new one at once.
  hid: {
    waits: { row: "Hidden until a person looks", name: "We hid your name until a person looks. You can pick a new one now.", line: "We hid your line until a person looks. You can write a new one now." },
    down: { row: "Taken down", name: "We took your name down. You can pick a new one now.", line: "We took your line down. You can write a new one now." },
  },
  checks: {
    held: "Being checked", note: "Players can't see it until a person looks. You can pick another one now.",
    refused: { photo: "We couldn't use your new picture", banner: "We couldn't use your new banner" },
    keeps: { photo: "Your old picture stays.", banner: "Your old banner stays." },
    another: { photo: "Pick another picture", banner: "Pick another banner" },
    link: "We couldn't use this link",
    linkReasons: {
      sexual: "It leads to nudity or sex.", violence: "It leads to something too gory.", hateful: "It leads to something mean or hateful.",
      copied: "It pretends to be someone else.", unsafe: "That site isn't safe.", scam: "It's a scam or asks for passwords.",
      other: "It leads to something we don't allow.",
    },
    pictureReasons: {
      sexual: "It showed nudity or sex.", violence: "It was too gory.", hateful: "It was mean or hateful.",
      copied: "It was someone else's.", unsafe: "It wasn't safe for players.", scam: "It looked like a scam.",
      other: "It showed something we don't allow.",
    },
  },
  // Said to a page's owner while Ruken has it down. The keys are the reasons staff can give.
  takenDown: {
    title: "Ruken took your page down", line: "Nobody else can see your page.",
    reasons: {
      sexual: "It wasn't OK for kids.", hateful: "It was mean or hateful.", copied: "It pretended to be someone else.",
      scam: "A link went somewhere bad.", other: "It had something we don't allow.",
    },
  },
  pageReport: {
    title: "Report this page", withdraw: "Take it back", change: "Change report",
    reasons: { sexual: "It's not OK for kids", hateful: "It's mean or hateful",
      copied: "It's pretending to be someone else", scam: "A link goes somewhere bad" },
    failed: "Your report didn't load.", kept: "We couldn't take your report back.",
  },
} as const;
