export const words = {
  help: "Help answers", answer: "Reported answer", before: "Earlier messages", player: "Player", maker: "Maker", notes: "Notes",
  reviews: "Reviews", talks: "Talks", reports: "Reports", call: "Your call",
  kind: { review: "Review", answer: "Maker’s answer", talk: "Talk", reply: "Reply" },
  stars: (n: number) => n === 1 ? "1 star" : `${n} stars`,
  by: (name: string) => `By ${name}`,
  count: (n: number) => n === 1 ? "1 report" : `${n} reports`,
  leave: "Leave it up", down: "Take it down", reason: "Why take it down?",
  reasons: {
    not_for_kids: "It's not OK for kids", hateful: "It's mean or hateful",
    scam: "It's a scam or asks for passwords", private_info: "It shares someone's private info", other: "Something else",
  },
  left: "Left up. The reports are closed.", removed: "Taken down. The reports are closed.",
  conflict: "This post changed. Open it again to read the latest version.",
  failed: "We couldn’t confirm your decision. Try again.",
};
