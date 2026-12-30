export const words = {
  locale: "en",
  title: "Texts we send",
  line: "Pick what we text you. Sign-in codes always come.",
  kinds: {
    playtest: { title: "Playtest invites", line: "When a maker lets you in" },
    answer: { title: "Answers from Ruken", line: "When a person at Ruken answers you" },
    extra: { title: "New extras", line: "In games you own" },
    wishlist: { title: "Wishlist games coming out", line: "" },
  },
  stopped: {
    title: "You texted STOP, so these are off",
    line: "Text START to the same number, then turn on what you want.",
    account:
      "Until then we also can't text you about your account, like when your password changes. Sign-in codes still come.",
  },
  fine: "One link at most in each text, always ruken.io. Reply STOP to any text to stop them all. Message and data rates may apply.",
  failed: "That didn't save. Check your Wi‑Fi or data, then try again.",
  count: (on: number) => (on === 0 ? "Off" : on + " on"),
};
