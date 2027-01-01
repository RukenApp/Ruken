import { agoIn } from "../relative-time.ts";
export const words = {
  translated: { from: "Translated from English", original: "Show original", again: "Show translation" },
  gameReport: {
    title: "Report this game",
    signedOut: "Sign in to report a game.",
    own: "You can't report your own game.",
    limited: "You've sent too many reports. Try again later.",
    failed: "We couldn't get your report. Try again.",
    saved: "You reported this game.",
    change: "Save changes",
    withdraw: "Take back my report",
    kept: "We couldn't take back your report. Try again.",
    note: "Tell us more (you don't have to)",
    thanks: "Thanks.",
    soon: "We'll take a look.",
  },
  help: (maker: string) => `Get help from ${maker}`,
  bell: (game: string) => `Get updates about ${game}`,
  unreposted: "Repost taken off",
  comesOut: (date: string, time: string) => `Comes out ${date}, ${time}`,
  today: (time: string, hours: number, minutes: number) =>
    `Out today at ${time} · in ` +
    [
      hours && `${hours} hour${hours === 1 ? "" : "s"}`,
      (minutes || !hours) && `${minutes} minute${minutes === 1 ? "" : "s"}`,
    ]
      .filter(Boolean)
      .join(" "),
  also: "Also",
  needsPad: "You need a gamepad to play this here.",
  under: (size: string) => `Under ${size}`,
  updated: (when: string) => `Updated ${when}`,
  ago: agoIn("en", "just now"),
  comes: "Comes out",
  played: "people played",
  noDownload: "No download",
  own: { title: "This is your game", line: "You see what players see.", edit: "Edit in studio" },
  retired: "Retired",
  few: "Fewer than 10 have it",
  outNow: "Out now! It was on your wishlist.",
  report: {
    review: "Report this review",
    answer: "Report this answer",
    talk: "Report this talk",
    reply: "Report this reply",
    change: "Save changes",
    withdraw: "Take back my report",
    reasons: {
      not_for_kids: "It's not OK for kids",
      hateful: "It's mean or hateful",
      scam: "It's a scam or asks for passwords",
      private_info: "It shares someone's private info",
    },
  },
};
