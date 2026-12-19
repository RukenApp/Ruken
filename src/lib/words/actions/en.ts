export const words = {
  taste: {
    game: "This game", maker: "The maker", more: "More", less: "Less", report: "Report this game",
    stop: "Stop showing me this game", notLearning: "Your feed isn't learning right now.",
  },
  followed: { empty: "No makers yet", back: "Back to Fresh", end: "That's all from your makers" },
  unfollowed: (name: string) => `Stopped following ${name}`,
  wishlist: (game: string) => `We'll tell you when ${game} comes out`,
  removed: "Taken off your wishlist",
  updates: (game: string) => `Updates about ${game} will come to your inbox`,
  stopped: (game: string) => `No more updates about ${game}`,
  failed: "That didn't save",
};
