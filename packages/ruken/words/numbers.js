import { PREFIX } from "./prefix.js";

export const numbers = {
  usage: `${PREFIX} numbers <game> [7|28|365|all]`,
  peoplePlayed: "Players",
  newPlayers: "New players",
  cameBack: "Returning players",
  timePerPlayerMs: "Time per player (ms)",
  newWishlists: "New wishlists",
  nextDay: "Back next day",
  afterWeek: "Back after a week",
  afterMonth: "Back after a month",
  /** @param {number} percent */
  alike: percent => `Games like it: about ${percent}% back next day`,
  reviewsFailed: "Reviews: they didn't load. Try again in a minute.",
  /** @param {{ score: number | null, before: number | null, fresh: number | null, all: number }} reviews */
  reviews: ({ score, before, fresh, all }) =>
    `Reviews: ${score === null ? "" : `${score} stars${before === null ? "" : `, was ${before}`} · `}${fresh === null ? "" : `${fresh} new · `}${all} in all`,
  deeper: {
    /** @param {string} day */
    since: day => `Counted since ${day}:`,
    feed: {
      shown: "Clips shown",
      watched: "Clips watched for 3 seconds",
      played: "Play tapped on a clip",
      stayed: "Played 5 minutes from a clip",
    },
    /** @param {"upright" | "wide"} shape @param {number} n @param {number | string} shown @param {number | null} tapped @param {boolean} best */
    clip: (shape, n, shown, tapped, best) =>
      `${shape === "wide" ? "Wide" : "Upright"} clip ${n}: ${typeof shown === "number" ? `shown ${shown} times, ${tapped === null ? "fewer than 10" : tapped + "%"} tapped Play` : "shown fewer than 10 times"}${best ? " (best)" : ""}`,
    sources: {
      title: "Came from",
      names: {
        feed: "the feed",
        maker_page: "your page",
        friend: "a friend",
        search: "Search",
        other: "somewhere else",
      },
    },
    devices: { title: "Played on", names: { phone: "phone", tablet: "tablet", computer: "computer" } },
    places: { title: "Lives in", names: { other: "other places" } },
  },
};
