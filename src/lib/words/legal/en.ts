export const words = {
  locale: "en",
  privacy: {
    title: "Privacy",
    short: [
      "We keep what Ruken needs to work: your phone number, your name, what you play.",
      "We never sell what we know about you.",
      "Age and ID checks are done by Didit. Ruken never sees your ID.",
      "Delete your account any time in Settings.",
    ],
    keep: {
      title: "What we keep",
      text: "Your phone number, your name and member address, your birthday, what you play and for how long, what you buy, and what you post.",
    },
    age: {
      title: "Age checks",
      text: "Before your first 18+ game, Didit checks your age. It looks at your face, and asks for an ID only if it can't tell. Didit tells us yes or no, nothing else.",
    },
    share: {
      title: "Who we share with",
      text: "Coinflow takes payments, and the App Store and Google Play take them in the phone apps. Twilio sends our texts. Didit checks ages. Sentry tells us what breaks, and PostHog what people use. Each gets only what it needs.",
    },
    texts: {
      title: "Texts",
      text: "We text your sign-in codes, and only the other texts you pick in Settings, Texts we send. Reply STOP to any text.",
    },
    choices: {
      title: "Your choices",
      text: "Pick your cookies on the Cookies page, and what friends see in Settings. You can ask us for a copy of what we keep.",
    },
    delete: {
      title: "Deleting your account",
      text: "Delete your account in Settings. What we keep goes away, except what the law says we must keep for a while, like payments.",
    },
  },
  cookiePage: {
    title: "Cookies",
    short: [
      "Some cookies keep you signed in. Those always stay on.",
      "Others help us see what breaks and what people like. You pick.",
      "No ads, so no ad cookies.",
    ],
    choices: { title: "Your choices" },
    working: { title: "Keeps Ruken working", line: "Signing in, your language, your games' saves, and who sent you.", always: "Always on" },
    breaks: { title: "Finds what breaks", line: "Tells us when a screen fails, so we can fix it." },
    likes: { title: "Shows what people like", line: "Which screens people use, never who you are." },
    use: {
      title: "The cookies we use",
      text: "Ruken's own, to keep you signed in. Sentry's, to find what breaks. PostHog's, to see what people use. Both keep their data in Europe.",
    },
    long: {
      title: "How long they last",
      text: "Signing in lasts until you sign out. The others last a year, or until you turn them off here.",
    },
    saved: "Saved",
  },
} as const;
