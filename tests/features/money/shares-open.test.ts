import { expect, it } from "bun:test";
import { SHARES_SINCE, sharesOpen, typedHandle } from "../../../src/features/money/shares.ts";
import { PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import { privacyParts } from "../../../src/features/pages/long-read.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";
import { load } from "../../../src/routes/(public)/privacy/+page.server.ts";
import { POST } from "../../../src/routes/api/money/shares/+server.ts";
import { load as split } from "../../../src/routes/[handle=at]/money/+page.server.ts";
import { load as form } from "../../../src/routes/studio/money/shares/+page.server.ts";
import { TestClock } from "../../support/test-clock.ts";

const translator = { name: "off" },
  production = { auth: { production: true }, translator },
  preview = { auth: { production: false }, translator },
  origin = "https://test.ruken.invalid";
const keep = (data: { pays: boolean; shares: boolean }) =>
  privacyParts(pickLegalWords("en"), data).find(({ id }) => id === "keep")!.bullets!;
/** As the owner approved it on 2026-12-22 (spec, decision 43). A changed letter needs their new yes. */
const LINE =
  "Who shares your studio's money. We keep who shares it, each person's percent, and who said yes. Anyone can see your share on the studio's money page. We keep it after you delete your account, without your name.";

it("is shut in production until the owner's date, and open in a preview", () => {
  // The commit with the date can go live before that day.
  const last = new TestClock("2027-01-30T23:59:59Z"),
    first = new TestClock("2027-01-31T00:00:00Z"),
    since = "2027-01-31";
  expect([
    sharesOpen(production, null, first),
    sharesOpen(production, since, last),
    sharesOpen(production, since, first),
    sharesOpen(preview, null, last),
  ]).toEqual([false, false, true, true]);
});

it("has a date only once the live Privacy page moved to it", () => {
  if (SHARES_SINCE === null) return;
  expect(new Date(SHARES_SINCE).toISOString().slice(0, 10)).toBe(SHARES_SINCE);
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= SHARES_SINCE).toBe(true);
});

it("says who shares a studio's money on Privacy, letter for letter, only where someone can share it", async () => {
  expect(keep({ pays: false, shares: false })).not.toContain(LINE);
  expect(
    keep({ pays: false, shares: true }).filter(line => !keep({ pays: false, shares: false }).includes(line)),
  ).toEqual([LINE]);
  const says = async (root: object) => ((await load({ locals: { root } } as never)) as { shares: boolean }).shares;
  expect([await says(production), await says(preview)]).toEqual([SHARES_SINCE !== null, true]);
});

it("takes no ask and has no form and no public page while it is shut, whoever comes", async () => {
  // There is no database here, so each would fail if it looked for anything first.
  if (SHARES_SINCE !== null) return;
  for (const viewer of [null, { userId: "maker" }]) {
    const url = new URL("/api/money/shares", origin),
      locals = { viewer, held: null, root: production };
    const request = new Request(url, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: '{"people":[],"instead":null,"agreed":null}',
    });
    expect((await POST({ request, url, locals } as never)).status).toBe(404);
    await expect((async () => form({ url, request, setHeaders: () => {}, locals } as never))()).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      (async () => split({ params: { handle: "@pixelfern" }, setHeaders: () => {}, locals } as never))(),
    ).rejects.toMatchObject({ status: 404 });
  }
});

it("reads an address as it is typed or copied", () => {
  for (const typed of ["leo", " @Leo ", "ruken.io/@leo", "https://ruken.io/@leo/"])
    expect(typedHandle(typed), typed).toBe("leo");
  expect(typedHandle("https://other.invalid/@leo")).not.toBe("leo");
});
