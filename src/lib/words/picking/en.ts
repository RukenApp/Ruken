// What the parts that take a file, place a picture or list a price say. Only the Studio, Settings and the staff rooms have them.
export const words = {
  file: {
    pick: "Pick a file, or drop it here",
    drop: "Drop it here",
    going: (percent: number) => `Sending it up, ${percent}%`,
    stop: "Stop",
    up: "It's up",
    failed: "It didn't go up.",
    another: "Pick another",
    why: {
      tooLong: "That video is too long. Pick one under a minute.",
      tooShort: "That video is too short. Pick one over 5 seconds.",
      tooBig: "That file is too big. Pick a smaller one.",
      cantOpen: "We can't open that file. Pick another.",
      noIndex: "That .zip has no index.html at the top. Add one and pick it again.",
    },
  },
  crop: {
    smaller: "Smaller",
    bigger: "Bigger",
    label: "Your picture",
    move: "Press it, then move it with the arrows. Press it again when it looks right.",
  },
  price: {
    youGet: (amount: string) => `You get about ${amount}`,
    countries: "See each country's price",
  },
};
