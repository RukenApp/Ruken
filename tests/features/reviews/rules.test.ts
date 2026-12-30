import { expect, it } from "bun:test";
import {
  readAnswer,
  readDecision,
  readPage,
  readPostReport,
  readReview,
  readVote,
  reviewScore,
  saveReview,
} from "../../../src/features/reviews/reviews.ts";
import { PUT, DELETE } from "../../../src/routes/api/games/[slug]/review/+server.ts";
import { GET } from "../../../src/routes/api/games/[slug]/reviews/+server.ts";
import { PUT as vote } from "../../../src/routes/api/reviews/[review=id]/helpful/+server.ts";
import * as review from "../../../src/routes/api/reviews/[review=id]/report/+server.ts";
import * as answer from "../../../src/routes/api/reviews/[review=id]/answer/report/+server.ts";

it("accepts stars alone, counts Unicode characters and refuses invented play time and invalid post fields", () => {
  expect(readReview({ stars: 1 })).toEqual({ stars: 1, words: null, tellAFriend: null, showsPlayed: true });
  for (const stars of [0, 6, 1.1, "3", null]) expect(readReview({ stars })).toBeNull();
  for (const fields of [
    { words: "" },
    { words: " " },
    { words: "\0" },
    { words: "x".repeat(501) },
    { showsPlayed: 1 },
    { tellAFriend: "yes" },
    { playedSeconds: 900 },
    { fromPlaytest: true },
  ])
    expect(readReview({ stars: 2, ...fields })).toBeNull();
  const words = "🪁".repeat(500);
  expect(readReview({ stars: 5, words })?.words).toBe(words);
  expect(readAnswer({ words: words + words })).toBeTruthy();
  expect(readAnswer({ words: words + words + "!" })).toBeNull();
  expect(readAnswer({ words: " " })).toBeNull();
  expect(readPostReport({ reason: "private_info", note: words })).toBeTruthy();
  expect(readPostReport({ reason: "other", note: words + "!" })).toBeNull();
  expect(readPostReport({ reason: "broken" })).toBeNull();
  expect(readDecision({ action: "take-down", version: "v" })).toBeNull();
  expect(readVote({ vote: null })).toEqual({ vote: null });
  expect(readVote({ vote: true })).toBeNull();
  expect(readPage(new URLSearchParams("sort=first"))).toBeNull();
});

it("treats blank report notes as absent and rejects invalid text", () => {
  expect(readPostReport({ reason: "other", note: "   " })).toEqual({ reason: "other", note: null });
  for (const note of [" \0 ", " \ud800 "]) expect(readPostReport({ reason: "other", note })).toBeNull();
});

it("withholds the score until three and excludes unanswered recommendations from the denominator", () => {
  const group = { stars: 5, tellAFriend: true, _count: 2, fromPlaytest: true };
  expect(reviewScore([group])).toMatchObject({ mean: null, tellAFriend: null, playtestOnly: true });
  const score = reviewScore([
    group,
    { ...group, stars: 2, tellAFriend: false, _count: 1 },
    { ...group, stars: 4, tellAFriend: null, _count: 2 },
  ]);
  expect(score).toMatchObject({ mean: 4, count: 5, tellAFriend: 67 });
  expect(score.bars.map(bar => bar.percent)).toEqual([40, 40, 0, 20, 0]);
});

it("resolves the game before sending the device id and review to the port", async () => {
  const input = readReview({ stars: 3 });
  const viewer = { userId: "one", ageBand: "adult" } as const;
  expect(
    await saveReview(
      {
        game: async () => ({ id: "game" }),
        save: async (player, id, change) => {
          expect([player, id, change]).toEqual([viewer, "key", { kind: "review", gameId: "game", input }]);
          return { result: { id: "review" } };
        },
      },
      viewer,
      "key",
      "slug",
      input,
    ),
  ).toEqual({ result: { id: "review" } });
});

it("checks origin, session, address, JSON and key before database access and ignores DELETE bodies", async () => {
  const url = new URL("https://example.test");
  const good = { slug: "orbit", review: "r".repeat(24) };
  for (const handler of [PUT, DELETE, vote, review.PUT, review.DELETE, answer.PUT, answer.DELETE]) {
    const remove = handler === DELETE || handler === review.DELETE || handler === answer.DELETE;
    const body = handler === PUT ? { stars: 5 } : handler === vote ? { vote: "yes" } : { reason: "other" };
    async function check(
      status: number,
      origin = url.origin,
      viewer = true,
      params = good,
      type = "application/json",
      data = JSON.stringify(body),
    ) {
      const request = new Request(url, {
        method: remove ? "DELETE" : "PUT",
        body: data,
        headers: { origin, "content-type": type, "Idempotency-Key": "invalid" },
      });
      const result = await handler({ url, request, locals: { viewer }, params } as never);
      expect(result.status).toBe(status);
      expect(result.headers.get("cache-control")).toBe("no-store");
      if (remove) expect(request.bodyUsed).toBe(false);
    }
    await check(403, "", false);
    await check(403, "https://other.test");
    await check(401, url.origin, false);
    await check(404, url.origin, true, { slug: "!", review: "!" });
    await check(400);
    await check(remove ? 400 : 415, url.origin, true, good, "text/plain");
    await check(remove ? 400 : 413, url.origin, true, good, "application/json", "x".repeat(8193));
  }
  for (const query of ["sort=bad", "cursor=bad"]) {
    const response = await GET({ url: new URL("?" + query, url), params: good } as never);
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
  }
});
