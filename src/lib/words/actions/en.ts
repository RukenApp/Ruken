export const words = {
  taste: {
    title: "More or less like this?", genre: "The kind", mood: "The mood",
    stopLine: "It won't come up in your feed again.", gone: "You won't see this game in your feed again.",
    game: "This game", maker: "The maker", more: "More", less: "Less", report: "Report this game",
    stop: "Stop showing me this game", notLearning: "Your feed isn't learning right now.",
  },
  followed: {
    empty: { title: "No makers yet", line: "Follow a maker and their games show up here." },
    end: { title: "That's all from your makers", line: "You've seen every game from makers you follow." },
    back: "Back to Fresh",
  },
  unfollowed: (name: string) => `Stopped following ${name}`,
  wishlist: (game: string) => `We'll tell you when ${game} comes out`,
  removed: "Taken off your wishlist",
  updates: (game: string) => `Updates about ${game} will come to your inbox`,
  stopped: (game: string) => `No more updates about ${game}`,
  failed: "That didn't save",
};
