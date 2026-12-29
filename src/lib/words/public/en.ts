// The frame round every public page, and Home (docs/mockups/player/public.html).
export const words = {
  skip: "Skip to the page",
  menu: {
    name: "Main", open: "Menu", close: "Close the menu",
    explore: "Explore", home: "Home", choose: "How we choose", makers: "For makers", more: "More",
    help: "Help", makerHelp: "Help for makers",
    ruken: "Ruken", about: "About", news: "News", press: "Press kit", apps: "Get the apps",
    smallPrint: "The small print", terms: "Terms", privacy: "Privacy", cookies: "Cookies", agreement: "Maker agreement",
  },
  join: {
    title: "Make a free account", line: "Save games for later and follow the makers you like.", button: "Join free", signIn: "Sign in",
  },
  back: "Back to the feed",
  closing: "Ruken, 2026. Texts come from Ruken only. We never ask for your code.",

  // Home. Every line here is held to the spec's list of what is true today (2026-12-22-public-pages-design.md, part 7).
  home: {
    title: "Ruken - The Everyday Console",
    description: "Quick, fun games in your browser, and a person plays every one before it goes out.",
    headline: "Quick, fun games.", anywhere: "Play anywhere.",
    played: "A person plays every game before it goes out.", none: "No slop. No ads. Nothing to download.",
    choose: "How we choose", watch: "Watch the feed",
    today: "Picked for today", pick: "Our pick", by: (maker: string) => `by ${maker}`, play: "Play",
    terms: "Sign in to play. Free in the public beta, then $9.99 a month from launch.",
    clip: (game: string) => `A clip of ${game} being played`, playClip: "Play the clip",
    whyTitle: "Why we picked it", whyBy: "A person at Ruken",
    // One text for each game's short name, in the owner's own words. With none, Home leaves the note out.
    why: {} as Readonly<Record<string, string>>,
    good: "We'd rather show you one good game than a hundred bad ones.",
    // Which of the two shows is `aiLooksFirst` in src/features/pages/check.ts.
    check: {
      person: "A person plays every game that gets in. No game goes out without that.",
      ai: "Our AI looks first and turns down only the obvious noes, such as a game that doesn't start or has ads. A person plays everything else.",
    },
    send: "Send your game in",
    soon: {
      title: "Coming soon from Ruken", mark: "Coming soon",
      line: "We're making eight games of our own. When they're out, they're free forever, with no sign-in.",
    },
    own: {
      "dust-bunny": "A tiny vacuum, 30 seconds and a very dusty house.",
      "night-market": "Combine snacks and serve the queue before it leaves.",
      "who-lives-where": "Read the clues, put everyone in the right home. One a day.",
      "rooftop-golf": "Putt across city rooftops. A new hole every day.",
      "one-more-lap": "Hold to drift, let go to straighten, beat your best lap.",
      "still-water": "Cast, wait for the bite and fill a book of odd fish.",
      lamplighter: "Just keep moving. Your lantern fights the dark.",
      "soup-of-the-day": "Play cards into the pot and win over fussy guests.",
    },
    cost: {
      title: "What it costs",
      parts: [
        { when: "Now, in the public beta", price: "Free", line: "Every game, with a free account." },
        { when: "From launch", price: "$9.99 a month", line: "Opens every game by other makers. You won't be charged unless you add a payment method." },
        { when: "Always", price: "Free, no sign-in", line: "The games Ruken makes, when they're out. No account and no membership, ever." },
      ],
    },
    apps: { title: "Get the apps", line: "Ruken works in your browser. There's an app too, if you'd like one." },
    promises: {
      label: "What we promise",
      list: [
        { title: "No slop", line: "A person plays every game before it goes out." },
        { title: "No ads", line: "Not before a game, not during one." },
        { title: "Nothing to download", line: "Play on your phone, tablet or computer." },
        { title: "Got a controller?", line: "Every game works with one." },
      ],
    },
  },
} as const;
