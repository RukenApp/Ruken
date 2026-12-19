export const words = {
  title: "Reviews", mine: "Your review", write: "Write a review", change: "Change your review",
  save: "Save changes", remove: "Delete my review", pick: "Pick a star", missing: "Pick how many stars first.",
  stars: ["not for me", "it's OK", "good", "really good", "love it"],
  friend: "Would you tell a friend to play it?", yes: "Yes", no: "No", helpful: "Helpful?",
  posted: "Your review is up", saved: "Saved", deleted: "Your review is deleted", failed: "That didn't send.",
  takenDown: "Ruken took this down.",
  none: "No reviews yet", loadFailed: "Reviews didn't load", all: "All reviews", more: "Show more reviews",
  noScore: "No score yet", threshold: "The score shows after 3 reviews.", fresh: "New", loved: "Players love it",
  fromPlaytest: "Played in the playtest", changed: "changed", keepPlaying: "Keep playing",
  sort: { helpful: "Most helpful", newest: "Newest", lowest: "Lowest first", playtest: "From playtesters" },
  wait: (minutes: number) => `You can write a review after playing 15 minutes. ${minutes} more ${minutes === 1 ? "minute" : "minutes"} to go.`,
  recommend: (percent: number) => `${percent}% would tell a friend`,
} as const;
