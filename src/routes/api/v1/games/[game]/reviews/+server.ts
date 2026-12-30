import { makerReviews, readPage } from "../../../../../../features/reviews/reviews.ts";
import { problem } from "../../../api.server.ts";
import { onGame } from "../../game-call.server.ts";
import { missing, player } from "../../social.server.ts";

export const GET = onGame(
  async call => {
    const page = await makerReviews(await player(call), call.game.slug, call.event.url.searchParams.get("cursor"));
    return page ? Response.json({ reviews: page.reviews, next: page.cursor }) : missing();
  },
  ({ url }) => (readPage(url.searchParams) ? null : problem(400, "Check the review cursor.")),
);
