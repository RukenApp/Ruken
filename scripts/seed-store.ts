// The store's part of the preview seed (spec slice 9, section 9.4): one game that sells things, one that left Ruken, one whose
// store Ruken turned off, and what their maker, their buyers and staff see. The people and the games are in seed-preview.ts,
// which runs this. Only made-up money is in here: every payment is the fake one's.
//
// It never goes stale. A charge can't be changed later, so whatever is still running ends in 2099. The 365 days a maker may
// give a pass are a rule of the form, not of the database.
import type { Prisma, PrismaClient } from "../tests/support/generated/prisma/client.ts";

/** An address takes only an id of a real row's shape: 24 small letters and digits. */
export const storeId = (name: string) => ("seedstore" + name).padEnd(24, "x");

const frog = "seed-store-frog",
  lap = "seed-store-lap",
  race = "seed-store-race";
const maker = storeId("maker"),
  buyer = storeId("buyer"),
  leaver = storeId("leaver"),
  refunded = storeId("refunded");
const on = (day: number) => new Date(Date.UTC(2026, 11, day, 12));
const LAST = new Date("2099-12-31T00:00:00Z");
/** A picture the frog game shows on its page, so anyone may load it, also while the extra it is on waits. */
const picture = (position: 0 | 1 | 2) => `pictures/teststore7/5eed00000000000${position}.jpg`;

/** In the store: a pass and two extras. Not in it: one its maker took out, a season that is over, and one whose game left. */
export const EXTRAS = [
  {
    id: storeId("seasontwo"),
    gameId: frog,
    code: "season-2-pass",
    kind: "pass",
    name: "Season 2 pass",
    position: 0,
    says: "Every level added this season, and a gold lily pad.",
    priceCents: 499,
    pictureKey: picture(0),
    lastDay: LAST,
  },
  {
    id: storeId("island"),
    gameId: frog,
    code: "frog-island",
    kind: "keep",
    name: "Frog Island",
    position: 1,
    says: "Twelve new levels on an island with its own music.",
    priceCents: 299,
    pictureKey: picture(1),
  },
  {
    id: storeId("hats"),
    gameId: frog,
    code: "party-hats",
    kind: "keep",
    name: "Party hats",
    position: 2,
    says: "Six hats for your frog. They change how it looks, not how it jumps.",
    priceCents: 199,
    pictureKey: picture(2),
  },
  {
    id: storeId("rain"),
    gameId: frog,
    code: "rain-levels",
    kind: "keep",
    name: "Rain levels",
    position: 3,
    says: "Five levels in the rain.",
    priceCents: 99,
    pictureKey: picture(1),
    offAt: on(10),
  },
  {
    id: storeId("seasonone"),
    gameId: frog,
    code: "season-1-pass",
    kind: "pass",
    name: "Season 1 pass",
    position: 4,
    says: "Every level added in the first season.",
    priceCents: 299,
    pictureKey: picture(0),
    lastDay: new Date("2026-12-14T00:00:00Z"),
  },
  {
    id: storeId("track"),
    gameId: lap,
    code: "night-track",
    kind: "keep",
    name: "Night track",
    position: 0,
    says: "One more track, in the dark.",
    priceCents: 199,
  },
] as const;
const [, island, hats, , , track] = EXTRAS;

/** What the maker is still working on. The last one asks for a new price, so its version is above the one in the store. */
export const EXTRA_DRAFTS = [
  {
    id: storeId("draftsky"),
    gameId: frog,
    code: "sky-levels",
    kind: "keep",
    name: "Sky levels",
    state: "waiting",
    version: 1,
    says: "Ten levels above the clouds.",
    priceCents: 299,
    pictureKey: picture(2),
    sentAt: on(12),
  },
  {
    id: storeId("draftgold"),
    gameId: frog,
    code: "gold-frog",
    kind: "keep",
    name: "Gold frog",
    state: "sent_back",
    version: 1,
    says: "A frog made of gold.",
    priceCents: 999,
    pictureKey: picture(0),
    sentAt: on(11),
  },
  {
    id: storeId("draftpond"),
    gameId: frog,
    code: "pond-music",
    kind: "keep",
    name: "Pond music",
    state: "draft",
    version: 0,
  },
  {
    id: storeId("drafthats"),
    gameId: frog,
    extraId: hats.id,
    code: hats.code,
    kind: hats.kind,
    name: hats.name,
    says: hats.says,
    priceCents: 299,
    pictureKey: hats.pictureKey,
    state: "waiting",
    version: 2,
    sentAt: on(13),
  },
] as const;
const sentBack = EXTRA_DRAFTS[1];

export const RETIRED = {
  id: storeId("awardold"),
  gameId: frog,
  code: "first-pond",
  title: "First pond",
  description: "Cross the first pond.",
  retired: true,
  position: 3,
} as const;
export const ACHIEVEMENT_DRAFT = {
  id: storeId("awardnew"),
  gameId: frog,
  code: "dry-feet",
  title: "Dry feet",
  description: "Finish a level and never touch the water.",
  state: "waiting",
  version: 1,
  sentAt: on(12),
} as const;

/** The third game's own. Its store is off, so only the person who bought this still sees it. */
export const RACE_EXTRA = {
  id: storeId("lights"),
  gameId: race,
  code: "lane-lights",
  kind: "keep",
  name: "Lane lights",
  position: 0,
  says: "Lights along every lane, so you can race at night.",
  priceCents: 199,
  pictureKey: "pictures/testraces4/5eed000000000001.jpg",
} as const;
/** What its maker is still working on: one that came back, one that isn't finished, and a change they haven't sent. */
export const RACE_AWARDS = [
  {
    id: storeId("awardback"),
    gameId: race,
    code: "first-over",
    title: "First over",
    description: "Win.",
    state: "sent_back",
    version: 1,
    sentAt: on(14),
  },
  { id: storeId("awardbegun"), gameId: race, code: "lily-hopper", title: "Lily hopper" },
  {
    id: storeId("awardchange"),
    gameId: race,
    achievementId: "seed-achievement-testraces4-five",
    code: "five",
    title: "A handful",
    description: "Catch five stars in one race.",
  },
] as const;

/** Something a person bought, with its payment. */
async function bought(
  tx: Prisma.TransactionClient,
  userId: string,
  day: number,
  extra: { id: string; gameId: string; code: string; priceCents: number },
) {
  const { priceCents } = extra,
    id = storeId("buy" + extra.code.replace("-", ""));
  await tx.extraCheckout.create({
    data: {
      id,
      userId,
      extraId: extra.id,
      extraVersion: 1,
      priceCents,
      provider: "fake",
      providerSessionId: `fake:${id}:${priceCents}`,
      state: "paid",
      openedAt: on(day),
      paidAt: on(day),
    },
  });
  await tx.extraPurchase.create({
    data: {
      id: storeId("own" + extra.code.replace("-", "")),
      userId,
      extraId: extra.id,
      gameId: extra.gameId,
      makerUserId: maker,
      checkoutId: id,
      provider: "fake",
      providerPaymentId: `fake:payment:${id}:1`,
      priceCents,
      boughtAt: on(day),
    },
  });
}

/**
 * Written once, all in one transaction. A person who tries the preview decides things: they accept a draft, which deletes it,
 * or cancel a membership. So a row that is gone or changed later stays that way. The check says it is all in, because nothing
 * can delete that row. New rows for a preview that has these need a step of their own, as `seedRace` is.
 */
export async function seedStore(db: PrismaClient, players: readonly { id: string }[]) {
  await db.$transaction(
    async tx => {
      const check = storeId("check");
      if (await tx.listingCheck.count({ where: { id: check } })) return;

      await tx.gameExtra.createMany({ data: EXTRAS.map(extra => ({ ...extra, version: 1, acceptedAt: on(2) })) });
      await tx.extraDraft.createMany({ data: [...EXTRA_DRAFTS] });
      await tx.listingCheck.create({
        data: {
          id: check,
          gameId: frog,
          kind: "extra",
          listingId: sentBack.id,
          code: sentBack.code,
          version: sentBack.version,
          decision: "sent_back",
          reasons: ["something_else"],
          note: "We bought it in a test and the frog stayed green.",
          byId: "seed-staff-lead",
          at: on(12),
        },
      });

      // The frog game is still here. The other one left after this was bought.
      for (const [day, extra] of [
        [5, track],
        [6, island],
      ] as const)
        await bought(tx, buyer, day, extra);

      await tx.gameAchievement.create({ data: RETIRED });
      await tx.playerAchievement.create({ data: { userId: buyer, achievementId: RETIRED.id, earnedAt: on(3) } });
      await tx.achievementDraft.create({ data: ACHIEVEMENT_DRAFT });

      // Twelve people, because the maker sees `few` for any group under ten.
      const stat = storeId("stat"),
        event = storeId("event");
      await tx.gameSignal.createMany({
        data: [
          { id: stat, gameId: frog, kind: "stat", code: "best-time", name: "Best time", lowerIsBetter: true },
          { id: event, gameId: frog, kind: "event", code: "level-3-done", name: "Level 3 done" },
        ],
      });
      await tx.playerStat.createMany({
        data: players.map(({ id: userId }, i) => ({ signalId: stat, userId, best: 40 + i * 3, at: on(8) })),
      });
      await tx.playerEvent.createMany({
        data: players.map(({ id: userId }, i) => ({
          signalId: event,
          userId,
          day: new Date("2026-12-08T00:00:00Z"),
          times: 1 + (i % 3),
        })),
      });

      // One who pays, one who cancelled and has days left, and one whose money went back.
      const plan = "monthly",
        provider = "fake",
        cents = 999;
      for (const [userId, state] of [
        [buyer, "active"],
        [leaver, "canceling"],
        [refunded, "ended"],
      ] as const) {
        const checkoutIntentId = `seed-checkout-${userId}`,
          chargeId = `seed-charge-${userId}`;
        const start = { userId, provider, plan, providerSubscriptionId: `seed-sub-${userId}` } as const;
        await tx.checkoutIntent.create({
          data: {
            id: checkoutIntentId,
            userId,
            provider,
            plan,
            providerSessionId: `seed-session-${userId}`,
            returnTo: "/feed",
            state: "completed",
            completedAt: on(1),
          },
        });
        await tx.membershipStart.create({
          data: { id: `seed-start-${userId}`, ...start, checkoutIntentId, startedAt: on(1) },
        });
        await tx.premiumMembership.create({
          data: {
            id: `seed-membership-${userId}`,
            ...start,
            state,
            currentPeriodEnd: LAST,
            cancelAt: state === "canceling" ? LAST : null,
          },
        });
        await tx.membershipCharge.create({
          data: {
            id: chargeId,
            userId,
            provider,
            providerPaymentId: `seed-payment-${userId}`,
            cents,
            periodStart: on(1),
            periodEnd: LAST,
            paidAt: on(1),
          },
        });
        if (state === "ended")
          await tx.membershipRefund.create({
            data: { id: `seed-refund-${userId}`, chargeId, userId, cents, at: on(4) },
          });
      }
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

/** The second step, written once in the same way: the states a person walks through by hand that the first two games don't have. */
export async function seedRace(db: PrismaClient, players: readonly { id: string }[]) {
  await db.$transaction(
    async tx => {
      const check = storeId("checkrace"),
        [back] = RACE_AWARDS;
      if (await tx.listingCheck.count({ where: { id: check } })) return;

      await tx.achievementDraft.createMany({ data: [...RACE_AWARDS] });
      await tx.listingCheck.create({
        data: {
          id: check,
          gameId: race,
          kind: "achievement",
          listingId: back.id,
          code: back.code,
          version: back.version,
          decision: "sent_back",
          reasons: ["something_else"],
          note: "Win what? Say how somebody gets it.",
          byId: "seed-staff-lead",
          at: on(15),
        },
      });

      // A stat its maker stopped, whose numbers stay, and an event of three people, too few for a number.
      const stat = storeId("statrace"),
        event = storeId("eventrace");
      await tx.gameSignal.createMany({
        data: [
          { id: stat, gameId: race, kind: "stat", code: "top-speed", name: "Top speed", stopped: true },
          { id: event, gameId: race, kind: "event", code: "race-won", name: "Race won" },
        ],
      });
      await tx.playerStat.createMany({
        data: players.map(({ id: userId }, i) => ({ signalId: stat, userId, best: 20 + i, at: on(8) })),
      });
      await tx.playerEvent.createMany({
        data: players
          .slice(0, 3)
          .map(({ id: userId }) => ({ signalId: event, userId, day: new Date("2026-12-08T00:00:00Z") })),
      });

      await tx.gameExtra.create({ data: { ...RACE_EXTRA, version: 1, acceptedAt: on(2) } });
      await bought(tx, leaver, 7, RACE_EXTRA);
      await tx.gameStoreOff.create({
        data: { gameId: race, why: "Two people say the lights never came on.", byId: "seed-staff-lead", at: on(16) },
      });

      // Somebody pressed Pay in the first game and never heard back. The card says so, and goes on with the same payment.
      const id = storeId("buyunsure"),
        { priceCents } = hats;
      await tx.extraCheckout.create({
        data: {
          id,
          userId: refunded,
          extraId: hats.id,
          extraVersion: 1,
          priceCents,
          provider: "fake",
          providerSessionId: `fake:${id}:${priceCents}`,
          state: "paying",
          openedAt: on(9),
        },
      });
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

/** What `seed-preview.ts` says the frog game is about. */
const ABOUT_FROG =
  "Hop across the pond. In this preview, guide your saucer under falling stars and try to catch ten in a row.";
/** The frog game's page in two languages: French that players read, and Spanish that our AI wrote and its maker looks over. */
export const LANGUAGES = {
  live: {
    id: storeId("langfr"),
    gameId: frog,
    code: "fr",
    words: [
      {
        from: ABOUT_FROG,
        to: "Traverse la mare en sautant. Dans cet aperçu, guide ta soucoupe sous les étoiles filantes et essaie d'en attraper dix de suite.",
      },
      { from: "Season 2 pass", to: "Pass de la saison 2" },
      {
        from: "Every level added this season, and a gold lily pad.",
        to: "Tous les niveaux ajoutés cette saison, et un nénuphar doré.",
      },
    ],
  },
  draft: {
    id: storeId("langes"),
    gameId: frog,
    code: "es",
    lines: [
      {
        from: ABOUT_FROG,
        to: "Cruza el estanque a saltos. En esta prueba, guía tu platillo bajo las estrellas fugaces e intenta atrapar diez seguidas.",
        by: "ai",
        seen: true,
      },
      { from: "Season 2 pass", to: "Pase de la temporada 2", by: "ai", seen: false },
    ],
  },
} as const;
/** Written once. The French stays when a person who tries the preview takes it off, because what was written is a draft from then on. */
export async function seedLanguages(db: PrismaClient) {
  const { live, draft } = LANGUAGES,
    codes = { gameId: frog, code: { in: [live.code, draft.code] } };
  await db.$transaction(async tx => {
    if ((await tx.gameLanguage.count({ where: codes })) || (await tx.languageDraft.count({ where: codes }))) return;
    await tx.gameLanguage.create({ data: { ...live, words: [...live.words], acceptedAt: on(14) } });
    await tx.languageDraft.create({ data: { ...draft, lines: [...draft.lines] } });
  });
}
