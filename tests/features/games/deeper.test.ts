import { expect, it } from "bun:test";
import { clipOf, clipTally, WATCHED_MS } from "../../../src/features/feed/clip-count.ts";
import {
  CLIPS_AT_ONCE,
  DEEPER_SINCE,
  deeperOpen,
  handedOn,
  readClipCounts,
  sourceOfPlay,
} from "../../../src/features/games/deeper.ts";
import { PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import { privacyParts } from "../../../src/features/pages/long-read.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";
import { load as privacy } from "../../../src/routes/(public)/privacy/+page.server.ts";
import { POST } from "../../../src/routes/api/feed/clips/+server.ts";
import { load as feed } from "../../../src/routes/feed/+layout.server.ts";
import { TestClock } from "../../support/test-clock.ts";

const translator = { name: "off" },
  production = { auth: { production: true }, translator },
  preview = { auth: { production: false }, translator },
  origin = "https://test.ruken.invalid";
const said = (id: string, deeper: boolean) =>
  privacyParts(pickLegalWords("en"), { deeper }).find(part => part.id === id)!.bullets!;
const added = (id: string) => said(id, true).filter(line => !said(id, false).includes(line));

it("is shut in production until the owner's date, and open in a preview", async () => {
  const last = new TestClock("2027-01-30T23:59:59Z"),
    first = new TestClock("2027-01-31T00:00:00Z"),
    since = "2027-01-31";
  expect([
    deeperOpen(production, null, first),
    deeperOpen(production, since, last),
    deeperOpen(production, since, first),
    deeperOpen(preview, null, last),
  ]).toEqual([false, false, true, true]);
  for (const root of [production, preview]) {
    expect(await privacy({ locals: { root } } as never)).toMatchObject({ deeper: deeperOpen(root) });
    expect(await feed({ locals: { root } } as never)).toEqual({ fullBleed: true, counts: deeperOpen(root) });
  }
});

it("has a date only once the live Privacy page moved to it", () => {
  if (DEEPER_SINCE === null) return;
  expect(new Date(DEEPER_SINCE).toISOString().slice(0, 10)).toBe(DEEPER_SINCE);
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= DEEPER_SINCE).toBe(true);
});

it("says on Privacy what is kept and what makers see, letter for letter as the owner was asked, and only where it is so", () => {
  expect(added("play")).toEqual([
    "Where you came from. When you press Play while signed in, we keep what brought you to the game (the feed, a maker's page, Search or a friend) and whether you're on a phone, tablet or computer. We delete this when you delete your account.",
    "What makers see. A game's maker sees totals: how many people played, whether they came back, what brought them, what they played on, and the country they picked when they joined. Never who, and never a group under 10 people.",
  ]);
  expect(added("clip")).toEqual([
    "Clips you see. We count how often each clip is shown, watched for 3 seconds, and played from. We keep the counts, not who.",
  ]);
});

it("knows what brought a play from the page before it, and from the address when sign-in stood in between", () => {
  const from = (path: string, by: string | null = null) => sourceOfPlay(by, origin + path, origin);
  expect(
    [
      "/feed",
      "/feed/followed",
      "/feed/your-turn",
      "/search?q=moss",
      "/@pixelfern",
      "/g/moss",
      "/sign-in",
      "/feeding",
    ].map(path => from(path)),
  ).toEqual(["feed", "feed", "friend", "search", "maker_page", "other", "other", "other"]);
  expect([from("/sign-in", "feed"), from("/g/moss", "feed_page"), from("/feed", "nonsense")]).toEqual([
    "feed",
    "feed_page",
    "feed",
  ]);
  expect(
    [null, "", "nothing", "https://elsewhere.invalid/feed"].map(referer => sourceOfPlay(null, referer, origin)),
  ).toEqual(["other", "other", "other", "other"]);
  expect(
    ["/feed", "/search", "/@pixelfern", "/feed/your-turn", "/g/moss"].map(path => handedOn(origin + path, origin)),
  ).toEqual(["feed_page", "search", "maker_page", "friend", null]);
});

const clip = (n: number) => "abcdefghi" + "abcdefghijkl"[n] + "/upright-0123456789abcdef";
it("takes a clip's three facts and nothing else", () => {
  expect(
    readClipCounts({
      clips: [
        { clip: clip(0), shown: true, watched: true },
        { clip: clip(1), played: true },
      ],
    }),
  ).toEqual([
    { publicId: "abcdefghia", name: "upright-0123456789abcdef", shown: true, watched: true, played: false },
    { publicId: "abcdefghib", name: "upright-0123456789abcdef", shown: false, watched: false, played: true },
  ]);
  const one = { clip: clip(0), shown: true };
  for (const body of [
    {},
    { clips: [] },
    { clips: "all" },
    { clips: [one], who: "me" },
    { clips: [one, one] },
    { clips: [null] },
    { clips: [{ clip: clip(0) }] },
    { clips: [{ ...one, shown: 5 }] },
    { clips: [{ ...one, times: 5 }] },
    { clips: [{ clip: "abcdefghia/upright-0123", shown: true }] },
    { clips: [{ clip: "../../x", shown: true }] },
    { clips: Array.from({ length: CLIPS_AT_ONCE + 1 }, (_, n) => ({ clip: clip(n), shown: true })) },
  ])
    expect(readClipCounts(body), JSON.stringify(body)).toBeNull();
});

it("counts nothing in production, from another site, or for staff, and never looks at a database first", async () => {
  const url = new URL("/api/feed/clips", origin),
    body = JSON.stringify({ clips: [{ clip: clip(0), shown: true }] });
  const send = (root: object, { from = origin, viewer = null as object | null, say = body } = {}) =>
    POST({
      url,
      request: new Request(url, {
        method: "POST",
        headers: { origin: from, "content-type": "application/json" },
        body: say,
      }),
      locals: { root, viewer },
    } as never);
  expect((await send(preview, { from: "https://elsewhere.invalid" })).status).toBe(403);
  if (!deeperOpen(production)) expect((await send(production)).status).toBe(404);
  expect((await send(preview, { say: "{}" })).status).toBe(400);
  expect((await send(preview, { viewer: { userId: "staff", isStaff: true } })).status).toBe(204);
});

it("says each fact of a clip once, and a tap at once", () => {
  const sent: object[][] = [],
    tally = clipTally(clips => sent.push(clips));
  const watch = (which: string, from: number, ms: number) => {
    for (let at = from; at <= from + ms; at += 250) tally.tick(which, at);
  };
  tally.flush();
  expect(sent).toEqual([]);
  watch(clip(0), 0, WATCHED_MS - 250);
  tally.flush();
  // Back on it later: a new look, and its first 3 seconds count from there. The time away doesn't.
  watch(clip(1), 60_000, 500);
  watch(clip(0), 120_000, WATCHED_MS);
  watch(clip(0), 200_000, WATCHED_MS);
  tally.tapped(clip(0));
  tally.tapped(clip(0));
  expect(sent).toEqual([
    [{ clip: clip(0), shown: true }],
    [
      { clip: clip(1), shown: true },
      { clip: clip(0), watched: true, played: true },
    ],
  ]);
  for (let n = 2; n < 12; n++) tally.tick(clip(n), 300_000 + n);
  expect(sent.at(-1)).toHaveLength(CLIPS_AT_ONCE);
});

it("reads which clip a video is from its picture's address, and a creator's clip is none", () => {
  expect(clipOf(origin + "/media/clips/abcdefghia/mp4/upright-0123456789abcdef/poster.jpg")).toBe(clip(0));
  for (const address of [
    "",
    "/media/fan/abcdefghia/mp4/upright-0123456789abcdef/poster.jpg",
    "/media/clips/abcdefghia/upright-0123456789abcdef.mp4",
  ])
    expect(clipOf(address)).toBeNull();
});
