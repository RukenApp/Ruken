// The house rules (/rules), in plain words. What happens after breaking one is what src/features/accounts/standing.ts does.
export const words = {
  locale: "en",
  title: "House rules",
  description: "What's OK on Ruken, what isn't, and what happens then.",
  held: "Read the house rules",
  how: "How to report something",
  short: [
    "Be kind, and keep kids safe.",
    "Share only what's yours, and be who you say you are.",
    "Break a rule and we may take it down, pause your account or close it.",
  ],
  parts: {
    kind: {
      title: "Be kind",
      text: "Talk about the game, not the person. No insults, no hate, no threats, and don't go after anyone or tell them to hurt themselves.",
    },
    kids: {
      title: "Keep kids safe",
      text: "Nothing that could harm a child, ever. We close the account, and we report it as the law asks.",
    },
    sexual: {
      title: "Nothing sexual",
      text: "No nudity and nothing sexual in names, pages, pictures, clips or reviews. A game for adults says so on its page and checks ages first.",
    },
    secret: {
      title: "Keep private things private",
      text: "Don't share someone's address, phone number, messages or private pictures. That goes for made-up pictures of real people too.",
    },
    yours: {
      title: "Share what's yours",
      text: "Put up only games, pictures and words that you made or have the right to use.",
    },
    real: { title: "Be who you say you are", text: "Don't pretend to be someone else, another maker or Ruken." },
    scams: {
      title: "No scams, no spam",
      text: "No tricks, no bad links, no asking for passwords, and don't post the same thing again and again.",
    },
    fair: {
      title: "Play fair",
      text: "No fake plays and no fake reviews, and don't give anything for a good review. Don't break into Ruken or anyone's account.",
    },
    honest: { title: "Report honestly", text: "Report what breaks these rules, not what you just don't like." },
    after: {
      title: "What happens if you break one",
      text: "We may take down what you put up. The first time, you get a warning. The second time, your account is paused for 7 days, and the third time for 30. After that, it can be closed for good. Each one stops counting after a year. For threats, fraud or harming a child, we can close an account right away.",
    },
    again: {
      title: "If we got it wrong",
      text: "We tell you in your inbox what we decided. Press Ask us to look again there, once for each decision.",
    },
    seen: {
      title: "If you see something",
      text: "Report the game or the page. We never tell anyone who made a report.",
    },
  },
} as const;
