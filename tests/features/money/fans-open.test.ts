import { afterEach, expect, it, setSystemTime } from "bun:test";
import { FANS_SINCE, fanEnds, fansOpen } from "../../../src/features/money/fans.ts";
import { bringerOf } from "../../../src/features/money/calendar.ts";
import { PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import { privacyParts } from "../../../src/features/pages/long-read.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";
import { pickMakerPagesWords } from "../../../src/lib/words/makerpages/index.ts";
import { load as forMakers } from "../../../src/routes/(public)/for-makers/+page.server.ts";
import { load as privacy } from "../../../src/routes/(public)/privacy/+page.server.ts";
import { POST } from "../../../src/routes/api/membership/checkout/+server.ts";
import { load as under } from "../../../src/routes/join/+layout.server.ts";
import { load as link } from "../../../src/routes/join/[handle=at]/+page.server.ts";
import { load as typed } from "../../../src/routes/join/[bare=bare]/+page.server.ts";
import { load as room } from "../../../src/routes/make/page/[room]/+page.server.ts";
import { load as page } from "../../../src/routes/studio/money/fans/+page.server.ts";
import { TestClock } from "../../support/test-clock.ts";

const translator = { name: "off" },
  production = { auth: { production: true }, translator },
  preview = { auth: { production: false }, translator },
  origin = "https://test.ruken.invalid";
const keep = (data: { fans: boolean }) =>
  privacyParts(pickLegalWords("en"), data).find(({ id }) => id === "keep")!.bullets!;
// As the owner approved them, on 2026-12-22 and 2026-12-12 (spec, decision 43). A changed letter needs their new yes.
const KEPT =
  "Who brought you. If you join from a maker's link, we keep which maker it was, so we can pay them. They see how many people joined, never who.";
const OFFER = "Bring a fan, and for their first 12 months half of their makers' share is yours, whatever they play.";
/** What a page's load gives, or throws. */
const run = (load: () => unknown) => (async () => load())();

afterEach(() => {
  setSystemTime();
});

it("is shut in production until the owner's date, and open in a preview", () => {
  // The commit with the date can go live before that day.
  const last = new TestClock("2027-01-30T23:59:59Z"),
    first = new TestClock("2027-01-31T00:00:00Z"),
    since = "2027-01-31";
  expect([
    fansOpen(production, null, first),
    fansOpen(production, since, last),
    fansOpen(production, since, first),
    fansOpen(preview, null, last),
  ]).toEqual([false, false, true, true]);
});

it("has a date only once the live Privacy page moved to it", () => {
  if (FANS_SINCE === null) return;
  expect(new Date(FANS_SINCE).toISOString().slice(0, 10)).toBe(FANS_SINCE);
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= FANS_SINCE).toBe(true);
});

it("says who brought someone on Privacy, and what a fan gives on For makers, letter for letter and only where a link can bring one", async () => {
  expect(keep({ fans: true }).filter(line => !keep({ fans: false }).includes(line))).toEqual([KEPT]);
  expect(pickMakerPagesWords("en").makers.fan).toBe(OFFER);
  for (const [root, open] of [
    [production, fansOpen(production)],
    [preview, true],
  ] as const) {
    const event = { locals: { root }, parent: async () => ({ languages: ["en"] }) } as never;
    expect(await privacy(event)).toMatchObject({ fans: open });
    expect(await forMakers(event)).toMatchObject({ fans: open });
  }
});

it("has no link, no page and looks nobody up while it is shut, whoever comes", async () => {
  // There is no database here, so each would fail if it looked for anything first. The day is one before any the owner can still
  // pick, so this holds once there is a date too.
  setSystemTime(new Date("2026-12-23T12:00:00Z"));
  expect(fansOpen(production)).toBe(false);
  for (const viewer of [null, { userId: "maker" }]) {
    const url = new URL("/join/@pixelfern", origin),
      locals = { viewer, held: null, root: production },
      setHeaders = () => {};
    // What stands around both pages reads the feed, and it answers first.
    for (const id of ["/join/[handle=at]", "/join/[bare=bare]"])
      await expect(run(() => under({ url, route: { id }, setHeaders, locals } as never))).rejects.toMatchObject({
        status: 404,
      });
    await expect(
      run(() => link({ params: { handle: "@pixelfern" }, url, setHeaders, locals } as never)),
    ).rejects.toMatchObject({ status: 404 });
    await expect(run(() => typed({ params: { bare: "pixelfern" }, url, locals } as never))).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      run(() => page({ url, request: new Request(url), setHeaders, locals } as never)),
    ).rejects.toMatchObject({ status: 404 });
  }
  const url = new URL("/api/membership/checkout", origin),
    request = new Request(url, { method: "POST", headers: { origin }, body: '{"from":"pixelfern","next":42}' });
  expect((await POST({ request, url, locals: { viewer: { userId: "fan" }, root: production } } as never)).status).toBe(
    400,
  );
});

it("tells a maker what a new address does to their link, only where makers have links", async () => {
  const told = async (root: object, name: string) =>
    await room({ locals: { root }, params: { room: name }, parent: async () => ({}) } as never);
  setSystemTime(new Date("2026-12-23T12:00:00Z"));
  expect([
    await told(preview, "address"),
    await told(preview, "name"),
    await told(production, "address"),
  ]).toMatchObject([{ fans: true }, { fans: false }, { fans: false }]);
});

it("sends a link typed without the @ to the real one, with where they were going", async () => {
  const url = new URL("/join/pixelfern?next=%2Fplay%2Fmoss-runner", origin);
  await expect(
    run(() => typed({ params: { bare: "pixelfern" }, url, locals: { root: preview } } as never)),
  ).rejects.toMatchObject({ status: 308, location: "/join/@pixelfern?next=%2Fplay%2Fmoss-runner" });
});

it("ends a fan's 12 months on the day from which the month's own sums stop counting them", () => {
  for (const [first, ends] of [
    ["2026-08-04", "2027-08-04"],
    ["2028-02-29", "2029-02-28"],
    ["2026-12-31", "2027-12-31"],
  ] as const) {
    expect(fanEnds(first)).toBe(ends);
    const noon = (day: string) => new Date(day + "T18:00:00Z"),
      starts = [{ startedAt: noon(first), broughtBy: "maker" }];
    const counts = (at: Date) => bringerOf({ userId: "fan", starts, firstPaidAt: noon(first) }, at, 12);
    expect([counts(noon(ends)), counts(new Date(+noon(ends) - 864e5))]).toEqual([null, "maker"]);
  }
});
