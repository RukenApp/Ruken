// The store's part of the preview seed (spec slice 9, section 9.4): one game that sells things, one that left Ruken, and what
// their maker, their buyers and staff see. The people and the two games are in seed-preview.ts, which runs this. Only made-up
// money is in here: every payment is the fake one's.
//
// It never goes stale. A charge can't be changed later, so whatever is still running ends in 2099. The 365 days a maker may
// give a pass are a rule of the form, not of the database.
import type { PrismaClient } from "../tests/support/generated/prisma/client.ts";

/** An address takes only an id of a real row's shape: 24 small letters and digits. */
export const storeId = (name: string) => ("seedstore" + name).padEnd(24, "x");

const frog = "seed-store-frog", lap = "seed-store-lap";
const maker = storeId("maker"), buyer = storeId("buyer"), leaver = storeId("leaver"), refunded = storeId("refunded");
const on = (day: number) => new Date(Date.UTC(2026, 11, day, 12));
const LAST = new Date("2099-12-31T00:00:00Z");
/** A picture the frog game shows on its page, so anyone may load it. The media route knows nothing of extras yet. */
const picture = (position: 0 | 1 | 2) => `pictures/teststore7/5eed00000000000${position}.jpg`;

/** In the store: a pass and two extras. Not in it: one its maker took out, a season that is over, and one whose game left. */
export const EXTRAS = [
  { id: storeId("seasontwo"), gameId: frog, code: "season-2-pass", kind: "pass", name: "Season 2 pass", position: 0,
    says: "Every level added this season, and a gold lily pad.", priceCents: 499, pictureKey: picture(0), lastDay: LAST },
  { id: storeId("island"), gameId: frog, code: "frog-island", kind: "keep", name: "Frog Island", position: 1,
    says: "Twelve new levels on an island with its own music.", priceCents: 299, pictureKey: picture(1) },
  { id: storeId("hats"), gameId: frog, code: "party-hats", kind: "keep", name: "Party hats", position: 2,
    says: "Six hats for your frog. They change how it looks, not how it jumps.", priceCents: 199, pictureKey: picture(2) },
  { id: storeId("rain"), gameId: frog, code: "rain-levels", kind: "keep", name: "Rain levels", position: 3,
    says: "Five levels in the rain.", priceCents: 99, pictureKey: picture(1), offAt: on(10) },
  { id: storeId("seasonone"), gameId: frog, code: "season-1-pass", kind: "pass", name: "Season 1 pass", position: 4,
    says: "Every level added in the first season.", priceCents: 299, pictureKey: picture(0), lastDay: new Date("2026-12-14T00:00:00Z") },
  { id: storeId("track"), gameId: lap, code: "night-track", kind: "keep", name: "Night track", position: 0,
    says: "One more track, in the dark.", priceCents: 199 },
] as const;
const [, island, hats, , , track] = EXTRAS;

/** What the maker is still working on. The last one asks for a new price, so its version is above the one in the store. */
export const EXTRA_DRAFTS = [
  { id: storeId("draftsky"), gameId: frog, code: "sky-levels", kind: "keep", name: "Sky levels", state: "waiting", version: 1,
    says: "Ten levels above the clouds.", priceCents: 299, pictureKey: picture(2), sentAt: on(12) },
  { id: storeId("draftgold"), gameId: frog, code: "gold-frog", kind: "keep", name: "Gold frog", state: "sent_back", version: 1,
    says: "A frog made of gold.", priceCents: 999, pictureKey: picture(0), sentAt: on(11) },
  { id: storeId("draftpond"), gameId: frog, code: "pond-music", kind: "keep", name: "Pond music", state: "draft", version: 0 },
  { id: storeId("drafthats"), gameId: frog, extraId: hats.id, code: hats.code, kind: hats.kind, name: hats.name, says: hats.says,
    priceCents: 299, pictureKey: hats.pictureKey, state: "waiting", version: 2, sentAt: on(13) },
] as const;
const sentBack = EXTRA_DRAFTS[1];

export const RETIRED = { id: storeId("awardold"), gameId: frog, code: "first-pond", title: "First pond",
  description: "Cross the first pond.", retired: true, position: 3 } as const;
export const ACHIEVEMENT_DRAFT = { id: storeId("awardnew"), gameId: frog, code: "dry-feet", title: "Dry feet",
  description: "Finish a level and never touch the water.", state: "waiting", version: 1, sentAt: on(12) } as const;

/**
 * Written once, all in one transaction. A person who tries the preview decides things: they accept a draft, which deletes it,
 * or cancel a membership. So a row that is gone or changed later stays that way. The check says it is all in, because nothing
 * can delete that row. New rows for a preview that has these need a step of their own.
 */
export async function seedStore(db: PrismaClient, players: readonly { id: string }[]) {
  await db.$transaction(async tx => {
    const check = storeId("check");
    if (await tx.listingCheck.count({ where: { id: check } })) return;

    await tx.gameExtra.createMany({ data: EXTRAS.map(extra => ({ ...extra, version: 1, acceptedAt: on(2) })) });
    await tx.extraDraft.createMany({ data: [...EXTRA_DRAFTS] });
    await tx.listingCheck.create({ data: {
      id: check, gameId: frog, kind: "extra", listingId: sentBack.id, code: sentBack.code, version: sentBack.version,
      decision: "sent_back", reasons: ["something_else"], note: "We bought it in a test and the frog stayed green.",
      byId: "seed-staff-lead", at: on(12),
    } });

    // The frog game is still here. The other one left after this was bought.
    for (const [day, extra] of [[5, track], [6, island]] as const) {
      const id = storeId("buy" + extra.code.replace("-", "")), { priceCents } = extra;
      await tx.extraCheckout.create({ data: {
        id, userId: buyer, extraId: extra.id, extraVersion: 1, priceCents, provider: "fake",
        providerSessionId: `fake:${id}:${priceCents}`, state: "paid", openedAt: on(day), paidAt: on(day),
      } });
      await tx.extraPurchase.create({ data: {
        id: storeId("own" + extra.code.replace("-", "")), userId: buyer, extraId: extra.id, gameId: extra.gameId, makerUserId: maker,
        checkoutId: id, provider: "fake", providerPaymentId: `fake:payment:${id}:1`, priceCents, boughtAt: on(day),
      } });
    }

    await tx.gameAchievement.create({ data: RETIRED });
    await tx.playerAchievement.create({ data: { userId: buyer, achievementId: RETIRED.id, earnedAt: on(3) } });
    await tx.achievementDraft.create({ data: ACHIEVEMENT_DRAFT });

    // Twelve people, because the maker sees `few` for any group under ten.
    const stat = storeId("stat"), event = storeId("event");
    await tx.gameSignal.createMany({ data: [
      { id: stat, gameId: frog, kind: "stat", code: "best-time", name: "Best time", lowerIsBetter: true },
      { id: event, gameId: frog, kind: "event", code: "level-3-done", name: "Level 3 done" },
    ] });
    await tx.playerStat.createMany({ data: players.map(({ id: userId }, i) => ({ signalId: stat, userId, best: 40 + i * 3, at: on(8) })) });
    await tx.playerEvent.createMany({ data: players.map(({ id: userId }, i) => ({
      signalId: event, userId, day: new Date("2026-12-08T00:00:00Z"), times: 1 + i % 3,
    })) });

    // One who pays, one who cancelled and has days left, and one whose money went back.
    const plan = "monthly", provider = "fake", cents = 999;
    for (const [userId, state] of [[buyer, "active"], [leaver, "canceling"], [refunded, "ended"]] as const) {
      const checkoutIntentId = `seed-checkout-${userId}`, chargeId = `seed-charge-${userId}`;
      const start = { userId, provider, plan, providerSubscriptionId: `seed-sub-${userId}` } as const;
      await tx.checkoutIntent.create({ data: {
        id: checkoutIntentId, userId, provider, plan, providerSessionId: `seed-session-${userId}`,
        returnTo: "/feed", state: "completed", completedAt: on(1),
      } });
      await tx.membershipStart.create({ data: { id: `seed-start-${userId}`, ...start, checkoutIntentId, startedAt: on(1) } });
      await tx.premiumMembership.create({ data: {
        id: `seed-membership-${userId}`, ...start, state, currentPeriodEnd: LAST, cancelAt: state === "canceling" ? LAST : null,
      } });
      await tx.membershipCharge.create({ data: {
        id: chargeId, userId, provider, providerPaymentId: `seed-payment-${userId}`, cents,
        periodStart: on(1), periodEnd: LAST, paidAt: on(1),
      } });
      if (state === "ended") await tx.membershipRefund.create({ data: { id: `seed-refund-${userId}`, chargeId, userId, cents, at: on(4) } });
    }
  }, { timeout: 60_000, maxWait: 10_000 });
}
