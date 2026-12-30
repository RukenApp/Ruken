import { expect, it } from "bun:test";
import type { Viewer } from "../../../src/features/accounts/accounts.ts";
import type { Shelf } from "../../../src/features/store/repository.ts";
import { failedStore, pageOf, tileOf, type Store } from "../../../src/features/store/rows.ts";
import { buyStep, onSale } from "../../../src/features/store/shop.ts";
import { words as w } from "../../../src/lib/words/store/en.ts";

const now = new Date("2026-12-20T18:00:00Z");
const extra = { offAt: null, lastDay: null };
const game: Shelf = {
  id: "game",
  publicId: "public",
  state: "live",
  releasedAt: null,
  livePullId: "pull",
  connectHosts: [],
  ageRating: "age_7",
  freeToPlay: false,
  makerUserId: "maker",
  storeOff: false,
  extras: [],
};
const viewer: Viewer = {
  userId: "player",
  sessionId: "s",
  name: "Fern",
  handle: null,
  ageBand: "adult",
  ageVerified: true,
  isMember: true,
  isStaff: false,
};

it("sells an extra only while its game is live and out, and nobody took it or its store away", () => {
  expect(onSale(extra, game, now)).toBe(true);
  for (const state of ["draft", "waiting", "sent_back", "thrown_away", "taken_off", "taken_down"])
    expect(onSale(extra, { ...game, state }, now), state).toBe(false);
  expect(onSale(extra, { ...game, releasedAt: now }, now)).toBe(true);
  expect(onSale(extra, { ...game, releasedAt: new Date(+now + 1) }, now)).toBe(false);
  expect(onSale(extra, { ...game, storeOff: true }, now)).toBe(false);
  expect(onSale({ ...extra, offAt: "2026-12-10T12:00:00Z" }, game, now)).toBe(false);
  // Ruken's own games are free and sell nothing. So are the games it keeps for a maker who left.
  expect(onSale(extra, { ...game, makerUserId: "ruken-custodian" }, now)).toBe(false);
});

it("sells a pass until its last day ends in Chicago", () => {
  const pass = { ...extra, lastDay: "2026-12-20" };
  expect(onSale(pass, game, new Date("2026-12-21T05:59:59Z"))).toBe(true);
  expect(onSale(pass, game, new Date("2026-12-21T06:00:00Z"))).toBe(false);
});

it("gives every answer to what Buy does", () => {
  const step = (change: Partial<Shelf>, person: Partial<Viewer> | null = {}, state: Store["state"] = "open") =>
    buyStep(state, { ...game, ...change }, person && { ...viewer, ...person }, now);
  expect(step({})).toBe("card");
  expect(step({}, null)).toBe("sign-in");
  expect(step({ freeToPlay: true }, null)).toBe("sign-in");
  expect(step({}, { isMember: false })).toBe("join");
  expect(step({ freeToPlay: true }, { isMember: false })).toBe("card");
  expect(step({ ageRating: "age_18" }, { ageVerified: false })).toBe("age-check");
  expect(step({ ageRating: "age_18" })).toBe("card");
  expect(step({ ageRating: "age_18" }, { ageBand: "under18" })).toBe("none");
  expect(step({ ageRating: "age_16" }, { ageBand: "under16" })).toBe("none");
  expect(step({ makerUserId: "player" })).toBe("none");
  // Staff may play every game, so they may buy without a membership, and never their own game's extras.
  expect(step({}, { isStaff: true, isMember: false })).toBe("card");
  expect(step({ makerUserId: "player" }, { isStaff: true })).toBe("none");
  // A playtester who isn't a member may play this game, and is asked to join before buying.
  const playtester = { ...viewer, isMember: false, isPlaytester: true };
  expect(buyStep("open", game, playtester, now)).toBe("join");
  expect(buyStep("open", game, { ...playtester, isMember: true } as Viewer, now)).toBe("card");
  expect(step({ state: "taken_down", livePullId: null })).toBe("none");
  expect(step({ releasedAt: new Date(+now + 1) })).toBe("none");
  for (const state of ["paused", "store-off"] as const) expect(step({}, {}, state), state).toBe("none");
});

const row = (code: string, change: Partial<Store["rows"][number]> = {}): Store["rows"][number] => ({
  id: code,
  code,
  kind: "keep",
  name: code,
  says: "",
  priceCents: 299,
  version: 1,
  picture: null,
  lastDay: null,
  owned: false,
  over: false,
  paying: null,
  pressed: false,
  ...change,
});
const pass = (code: string, lastDay: string, over = false) => row(code, { kind: "pass", lastDay, over });
const codes = (rows: { code: string }[]) => rows.map(({ code }) => code);

it("puts a season still on sale first, and up to three extras that can be bought after it", () => {
  const store: Store = {
    state: "open",
    step: "card",
    rows: [pass("old", "2026-12-14", true), row("a"), row("b"), row("c"), row("d"), pass("new", "2027-01-31")],
  };
  const tile = tileOf(store, "Pixel Fern", w, "en")!,
    page = pageOf(store, "Pixel Fern", w, "en");
  expect(tile).toMatchObject({
    state: "ready",
    line: "Extras from Pixel Fern",
    more: "All 6 extras",
    pass: { code: "new", kicker: "Season pass", note: "Until January 31, 2027", action: "Buy new · $2.99" },
  });
  expect(codes(tile.extras)).toEqual(["a", "b", "c"]);
  expect(tile.extras[0]).toMatchObject({ state: "buy", action: "Buy · $2.99" });
  expect(page).toMatchObject({ pass: { code: "new" }, once: w.page.once, more: "More extras", last: w.page.noRefunds });
  expect(codes(page.extras)).toEqual(["old", "a", "b", "c", "d"]);
  expect(page.extras[0]).toMatchObject({ state: "season-over", note: w.over, action: undefined });
});

it("opens a payment that was started at its own price, whatever Buy does now", () => {
  const paying = { version: 1, priceCents: 299 },
    rows = [row("a", { priceCents: 399, version: 2, paying }), row("b", { owned: true, paying }), row("c")];
  const page = pageOf({ state: "store-off", step: "none", rows }, "Fern", w, "en");
  expect(page.step).toBe("none");
  expect(page.extras.map(one => [one.state, one.action])).toEqual([
    ["buy", "Buy · $2.99"],
    ["owned", "You have this"],
    ["price-only", "$2.99"],
  ]);
});

it("leads with the season that ended last when none is on sale, and an owner still has it", () => {
  const over = [pass("first", "2026-10-31", true), { ...pass("second", "2026-12-14", true), owned: true }];
  expect(pageOf({ state: "open", step: "card", rows: over }, "Fern", w, "en")).toMatchObject({
    pass: { code: "second", state: "owned", note: w.over, action: "You have this" },
    once: undefined,
  });
});

it("leaves the store out of the game page while there is nothing in it, and shows a person what they own", () => {
  for (const state of ["open", "paused", "store-off"] as const) {
    expect(tileOf({ state, step: "card", rows: [] }, "Fern", w, "en"), state).toBeNull();
    expect(tileOf({ state, step: "none", rows: [row("a", { owned: true })] }, "Fern", w, "en"), state).toMatchObject({
      more: "1 extra",
      extras: [{ code: "a", state: "owned", action: "You have this" }],
    });
  }
});

it("says why nothing can be bought, and draws no Buy", () => {
  const rows = [row("a"), row("b", { owned: true })];
  for (const state of ["paused", "store-off"] as const) {
    const page = pageOf({ state, step: "none", rows }, "Fern", w, "en");
    expect(page).toMatchObject({ state, heading: "Buying is off for a bit.", once: undefined });
    expect(page.extras.map(one => [one.state, one.action])).toEqual([
      ["price-only", "$2.99"],
      ["owned", "You have this"],
    ]);
  }
  // Nobody knows about a payment that was started, so its card can still be opened, at that payment's price.
  const started = [row("a", { priceCents: 399, version: 2, paying: { version: 1, priceCents: 299 } }), row("b")];
  expect(
    pageOf({ state: "paused", step: "none", rows: started }, "Fern", w, "en").extras.map(one => [
      one.state,
      one.action,
    ]),
  ).toEqual([
    ["buy", "Buy · $2.99"],
    ["price-only", "$2.99"],
  ]);
  const none = { state: "none", heading: "No extras yet", line: "Fern hasn't added any." };
  for (const state of ["open", "paused"] as const)
    expect(pageOf({ state, step: "card", rows: [] }, "Fern", w, "en")).toMatchObject({ ...none, last: undefined });
  expect(pageOf({ state: "store-off", step: "none", rows: [] }, "Fern", w, "en")).toMatchObject({
    state: "store-off",
    heading: w.paused,
  });
  expect(failedStore(w)).toMatchObject({ state: "failed", heading: "The store didn't load", extras: [] });
});
