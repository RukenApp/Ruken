import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import pg from "pg";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { finishDeletion } from "../../../src/features/accounts/repository.ts";
import { lockGameFile } from "../../../src/features/childsafety/repository.ts";
import { fileIdOf } from "../../../src/features/games/games.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

// What the store and the kit keep of a person who leaves, and of a maker who does (store spec, section 9.3).

type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
const at = new Date("2026-12-01T12:00:00Z"),
  DAY_MS = 86_400_000,
  SECRET = "test-secret-that-is-long-enough";
const CUSTODIAN = "ruken-custodian";
let database: TestDatabase,
  db: PrismaClient,
  sql: pg.Client,
  files: MemoryFileStore,
  clock: TestClock,
  made = 0;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  sql = new pg.Client({ connectionString: database.url });
  await sql.connect();
});
afterAll(async () => {
  await sql?.end();
  await database?.stop();
});
beforeEach(() => {
  files = new MemoryFileStore();
  clock = new TestClock(at.toISOString());
});

async function person(name: string) {
  const id = `${name}${++made}`;
  await db.user.create({
    data: {
      id,
      name: `Name of ${id}`,
      email: id + "@test.ruken.invalid",
      phoneNumber: `+1312555${String(made).padStart(4, "0")}`,
    },
  });
  return id;
}

async function game(makerUserId: string, state: "live" | "waiting" | "taken_off" = "live") {
  const publicId = "store" + [...String(++made).padStart(5, "0")].map(digit => "abcdefghij"[Number(digit)]).join("");
  const { id } = await db.game.create({
    data: {
      publicId,
      slug: publicId,
      makerUserId,
      name: "A game",
      oneLine: "A game about a thing.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_12",
    },
  });
  const pull = await db.gamePull.create({
    data: {
      id: crypto.randomUUID(),
      gameId: id,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: at,
    },
  });
  await db.game.update({
    where: { id },
    data: {
      state,
      ...(state === "live" && { livePullId: pull.id }),
      ...(state === "waiting" && { pendingPullId: pull.id, pendingSince: at }),
    },
  });
  /** A stored picture of this game's. */
  const picture = async (name: string) => {
    const key = `pictures/${publicId}/${name}.jpg`;
    await files.put(key, new Uint8Array([1]));
    return key;
  };
  return { id, publicId, picture };
}

const words = (code: string) => ({ code, kind: "keep" as const, name: "Red hat", says: "A hat.", priceCents: 299 });
const extra = (gameId: string, code: string, more: { pictureKey?: string; offAt?: Date } = {}) =>
  db.gameExtra.create({ data: { gameId, ...words(code), version: 1, position: 0, acceptedAt: at, ...more } });
const signal = (gameId: string) =>
  db.gameSignal.create({ data: { gameId, kind: "stat", code: "best-time", name: "Best time" } });

type State = "open" | "paying" | "paid" | "closed";
const checkout = (userId: string, extraId: string, state: State) =>
  db.extraCheckout.create({
    data: {
      userId,
      extraId,
      extraVersion: 1,
      priceCents: 299,
      provider: "fake",
      state,
      openedAt: at,
      providerSessionId: state === "open" ? null : crypto.randomUUID(),
      paidAt: state === "paid" ? at : null,
    },
  });
async function addSale(tx: Tx, checkoutId: string, makerUserId: string) {
  const {
    userId,
    extraId,
    priceCents,
    provider,
    extra: { gameId },
  } = await tx.extraCheckout.findUniqueOrThrow({ where: { id: checkoutId }, include: { extra: true } });
  return tx.extraPurchase.create({
    data: {
      userId,
      extraId,
      gameId,
      makerUserId,
      checkoutId,
      provider,
      priceCents,
      providerPaymentId: "payment-" + checkoutId,
      boughtAt: at,
    },
  });
}
const salesOf = (checkoutId: string) => db.extraPurchase.findMany({ where: { checkoutId } });
const stateOf = async (id: string) => (await db.extraCheckout.findUnique({ where: { id } }))?.state;

const purge = () => purgeDueAccounts({ prisma: db, clock, files, secret: SECRET, money: leavers(false, clock, db) });
async function due(userId: string) {
  await requestDeletion({ prisma: db, clock }, userId);
  clock.advance(15 * DAY_MS);
}

/** Every row in the database, to see that something changed nothing. */
async function everything() {
  const all: Record<string, unknown[]> = {};
  for (const { tablename } of (
    await sql.query<{ tablename: string }>("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1")
  ).rows)
    all[tablename] = (
      await sql.query<{ row: unknown }>(`SELECT to_jsonb(t) AS row FROM "${tablename}" t ORDER BY to_jsonb(t)::text`)
    ).rows.map(({ row }) => row);
  return all;
}

/** The tables with a foreign key to an account that still name this one, so a table added later is held to this too. */
async function naming(userId: string) {
  const { rows } = await sql.query<{
    table: string;
    column: string;
  }>(`SELECT c.conrelid::regclass::text AS table, quote_ident(a.attname) AS column
    FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
    WHERE c.contype = 'f' AND c.confrelid = '"User"'::regclass`);
  const found = new Set<string>();
  for (const { table, column } of rows)
    if ((await sql.query(`SELECT FROM ${table} WHERE ${column} = $1`, [userId])).rowCount)
      found.add(table.replaceAll('"', ""));
  return [...found].sort();
}

/** Until this many wait for a lock. */
async function waits(count: number) {
  for (const end = Date.now() + 5000; ; await Bun.sleep(5)) {
    const {
      rows: [row],
    } = await sql.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
    );
    if (row!.n >= count) return;
    if (Date.now() > end) throw new Error(`${row!.n} wait, not ${count}`);
  }
}

/**
 * What a payment that landed does, with its locks in the order of section 3.4: the buyer whatever their status, the game, then the
 * sale. The buyer's lock lets rows that name them be added, so two makers can buy from each other at once. `holding` runs once both
 * are held.
 */
const settle = (checkoutId: string, holding = async () => {}) =>
  db.$transaction(
    async tx => {
      const {
        userId,
        extra: { gameId },
      } = await tx.extraCheckout.findUniqueOrThrow({ where: { id: checkoutId }, include: { extra: true } });
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
      const [sold] = await tx.$queryRaw<
        { makerUserId: string }[]
      >`SELECT "makerUserId" FROM "Game" WHERE id = ${gameId} FOR KEY SHARE`;
      await holding();
      await addSale(tx, checkoutId, sold!.makerUserId);
      await tx.extraCheckout.update({ where: { id: checkoutId }, data: { state: "paid", paidAt: at } });
    },
    { timeout: 30_000 },
  );

/** What staff's yes to an extra does (section 6.3). False when it no longer waits. */
const accept = (gameId: string, draftId: string, holding = async () => {}) =>
  db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${gameId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "ExtraDraft" WHERE id = ${draftId} FOR UPDATE`;
      const draft = await tx.extraDraft.findUnique({ where: { id: draftId, state: "waiting" } });
      if (!draft) return false;
      await holding();
      await tx.gameExtra.create({
        data: {
          gameId,
          ...words(draft.code!),
          pictureKey: draft.pictureKey,
          version: draft.version,
          position: 1,
          acceptedAt: at,
        },
      });
      await tx.extraDraft.delete({ where: { id: draftId } });
      return true;
    },
    { timeout: 30_000 },
  );

describe("a buyer leaves", () => {
  it("keeps the sale and what may still be paid, with nothing personal in it, and removes the rest", async () => {
    const maker = await person("maker"),
      buyer = await person("buyer"),
      other = await person("other");
    const { id: gameId } = await game(maker),
      { id: signalId } = await signal(gameId);
    const mine: Record<State, string> = { open: "", paying: "", paid: "", closed: "" };
    for (const state of ["open", "paying", "paid", "closed"] as const) {
      const { id } = await extra(gameId, state);
      mine[state] = (await checkout(buyer, id, state)).id;
      await checkout(other, id, state);
    }
    await addSale(db, mine.paid, maker);
    const award = await db.gameAchievement.create({
      data: { gameId, code: "first", title: "First", description: "Win once.", position: 0 },
    });
    for (const userId of [buyer, other]) {
      await db.playerStat.create({ data: { signalId, userId, best: 40, at } });
      await db.playerEvent.create({ data: { signalId, userId, day: new Date("2026-12-01T00:00:00Z") } });
      await db.playerAchievement.create({ data: { achievementId: award.id, userId } });
    }
    const kept = async () => ({
      sales: await db.extraPurchase.findMany({ where: { userId: buyer } }),
      checkouts: await db.extraCheckout.findMany({
        where: { userId: buyer, state: { in: ["paying", "paid"] } },
        orderBy: { id: "asc" },
      }),
    });
    const others = async () => [
      await db.extraCheckout.findMany({ where: { userId: other }, orderBy: { id: "asc" } }),
      await db.playerStat.findMany({ where: { userId: other } }),
      await db.playerEvent.findMany({ where: { userId: other } }),
      await db.gameExtra.findMany({ where: { gameId }, orderBy: { id: "asc" } }),
      await db.gameSignal.findMany({ where: { gameId } }),
    ];
    const before = [await kept(), await others()];
    await due(buyer);

    expect(await purge()).toBe(1);

    expect([await kept(), await others()]).toEqual(before);
    expect([await stateOf(mine.open), await stateOf(mine.closed)]).toEqual([undefined, undefined]);
    expect(await naming(buyer)).toEqual(["DeletionRequest", "ExtraCheckout", "ExtraPurchase"]);
    const left = JSON.stringify(await everything());
    for (const detail of [`Name of ${buyer}`, buyer + "@test.ruken.invalid"]) expect(left).not.toContain(detail);

    // What they were paying for lands later, and is theirs.
    await settle(mine.paying);
    expect(await salesOf(mine.paying)).toMatchObject([{ userId: buyer, makerUserId: maker, priceCents: 299 }]);
    const after = await everything();
    expect(await purge()).toBe(0);
    expect(await everything()).toEqual(after);
  }, 60_000);

  it("lets an edit to their page finish while the deletion waits for that page", async () => {
    const buyer = await person("buyer"),
      maker = await person("maker"),
      { id: gameId } = await game(maker);
    const open = await checkout(buyer, (await extra(gameId, "red-hat")).id, "open");
    await db.makerPage.create({ data: { userId: buyer, name: "A page", handle: buyer } });
    await due(buyer);
    const request = await db.deletionRequest.findFirstOrThrow({ where: { userId: buyer } });
    let finished!: ReturnType<typeof finishDeletion>;
    await db.$transaction(
      async tx => {
        await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${buyer} FOR UPDATE`;
        finished = finishDeletion(
          db,
          request.id,
          buyer,
          new Date(clock.epochMs()),
          SECRET,
          [],
          leavers(false, clock, db).closeMoney,
        );
        void finished.catch(() => {});
        await waits(1);
        // The deletion has the account now. A lock that also stopped rows naming the person would hold this one for ever.
        await tx.mediaCheck.create({ data: { ownerId: buyer, kind: "link", key: "link-" + buyer, state: "held", at } });
      },
      { timeout: 30_000 },
    );
    expect(await finished).toBe(true);
    expect([await stateOf(open.id), ...(await naming(buyer))]).toEqual([undefined, "DeletionRequest"]);
  }, 60_000);
});

describe("a payment lands while an account is deleted", () => {
  /** A game with one extra that is being paid for, and a row that each account's deletion needs once it holds its locks. */
  async function paying() {
    const maker = await person("maker"),
      buyer = await person("buyer"),
      { id: gameId, publicId } = await game(maker);
    const { id: signalId } = await signal(gameId);
    await db.playerStat.create({ data: { signalId, userId: buyer, best: 40, at } });
    const { id } = await checkout(buyer, (await extra(gameId, "red-hat")).id, "paying");
    // One that waits for staff, so handing the game over changes a unique column of its row too.
    await db.game.update({
      where: { id: gameId },
      data: { heldBannerKey: `pictures/${publicId}/${"0".repeat(16)}.jpg` },
    });
    return {
      id,
      people: { buyer, maker },
      stop: (tx: Tx, who: "buyer" | "maker") =>
        who === "buyer"
          ? tx.$queryRaw`SELECT "userId" FROM "PlayerStat" WHERE "signalId" = ${signalId} FOR UPDATE`
          : tx.$queryRaw`SELECT id FROM "GameSignal" WHERE id = ${signalId} FOR UPDATE`,
    };
  }

  it.each(["buyer", "maker"] as const)(
    "the payment first, and its %s leaves",
    async who => {
      const { id, people } = await paying();
      await due(people[who]);
      let purging!: Promise<number>;
      await settle(id, async () => {
        purging = purge();
        void purging.catch(() => {});
        await waits(1);
      });
      expect(await purging).toBe(1);
      expect(await stateOf(id)).toBe("paid");
      expect(await salesOf(id)).toMatchObject([{ userId: people.buyer, makerUserId: people.maker }]);
      expect(await db.user.findUnique({ where: { id: people[who] } })).toMatchObject({
        status: "deleted",
        name: "Deleted",
      });
    },
    60_000,
  );

  it.each(["buyer", "maker"] as const)(
    "the deletion of its %s first",
    async who => {
      const { id, people, stop } = await paying();
      await due(people[who]);
      let both!: Promise<unknown[]>;
      await db.$transaction(
        async tx => {
          await stop(tx, who);
          const purging = purge();
          void purging.catch(() => {});
          await waits(1);
          both = Promise.all([purging, settle(id)]);
          void both.catch(() => {});
          await waits(2);
        },
        { timeout: 30_000 },
      );
      expect(await both).toEqual([1, undefined]);
      expect(await stateOf(id)).toBe("paid");
      // Ruken holds a leaving maker's game by then.
      expect(await salesOf(id)).toMatchObject([
        { userId: people.buyer, makerUserId: who === "maker" ? CUSTODIAN : people.maker },
      ]);
      expect(await db.user.findUnique({ where: { id: people[who] } })).toMatchObject({
        status: "deleted",
        name: "Deleted",
      });
    },
    60_000,
  );

  it("leaves nothing of a payment that was refused just before", async () => {
    const { id, people } = await paying();
    await due(people.buyer);
    let purging!: Promise<number>;
    await db.$transaction(
      async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${people.buyer} FOR UPDATE`;
        purging = purge();
        void purging.catch(() => {});
        await waits(1);
        await tx.extraCheckout.update({ where: { id }, data: { state: "open", attempt: 2 } });
      },
      { timeout: 30_000 },
    );
    expect(await purging).toBe(1);
    expect([await stateOf(id), ...(await naming(people.buyer))]).toEqual([undefined, "DeletionRequest"]);
  }, 60_000);
});

describe("a maker leaves", () => {
  it("takes their extras out of the store, and leaves no draft and no picture but the accepted ones", async () => {
    const maker = await person("maker"),
      buyer = await person("buyer"),
      other = await person("other");
    const live = await game(maker),
      off = await game(maker, "taken_off"),
      unseen = await game(maker, "waiting"),
      others = await game(other);
    const shown = await live.picture("0".repeat(16)),
      kept = await live.picture("kept"),
      old = await live.picture("old");
    await db.gamePicture.create({
      data: { gameId: live.id, key: shown, position: 0, bytes: 1, alt: "Test", contentType: "image/jpeg" },
    });
    const hat = await extra(live.id, "red-hat", { pictureKey: kept }),
      rain = await extra(live.id, "rain", { pictureKey: old });
    const track = await extra(off.id, "track", { pictureKey: await off.picture("track") });
    await extra(live.id, "gone", { offAt: at });
    const draft = (
      gameId: string,
      code: string,
      more: { extraId?: string; pictureKey?: string; state?: "waiting" | "sent_back" } = {},
    ) => db.extraDraft.create({ data: { gameId, ...words(code), version: 2, sentAt: at, ...more } });
    // One change keeps its picture and one has a new one. Then a new extra each: waiting, sent back, on the game's own picture, with none.
    await draft(live.id, "red-hat", { extraId: hat.id, pictureKey: kept, state: "waiting" });
    await draft(live.id, "rain", { extraId: rain.id, pictureKey: await live.picture("new"), state: "waiting" });
    await draft(live.id, "sky", { pictureKey: await live.picture("sky"), state: "waiting" });
    await draft(live.id, "gold", { pictureKey: await live.picture("gold"), state: "sent_back" });
    await draft(live.id, "pond", { pictureKey: shown });
    await db.extraDraft.create({ data: { gameId: live.id, kind: "keep" } });
    for (const { id, picture } of [off, unseen, others])
      await draft(id, "moon", { pictureKey: await picture("moon"), state: "waiting" });
    const theirPictures = [await others.picture("moon"), await others.picture("kept")];
    await extra(others.id, "red-hat", { pictureKey: theirPictures[1]! });
    for (const { id } of [live, off, others]) {
      await db.achievementDraft.create({ data: { gameId: id, code: "dry-feet", title: "Dry feet" } });
      await db.gameLanguage.create({
        data: { gameId: id, code: "fr", words: [{ from: "Hop.", to: "Saute." }], acceptedAt: at },
      });
      await db.languageDraft.create({
        data: {
          gameId: id,
          code: "de",
          lines: [{ from: "Hop.", to: "Hüpf.", by: "maker", seen: true }],
          state: "waiting",
          version: 1,
          sentAt: at,
        },
      });
      await db.playerStat.create({ data: { signalId: (await signal(id)).id, userId: buyer, best: 40, at } });
      await db.listingCheck.create({
        data: {
          gameId: id,
          kind: "extra",
          listingId: crypto.randomUUID(),
          code: "moon",
          version: 1,
          decision: "sent_back",
          byId: "lead",
          at,
        },
      });
      await db.gameStoreOff.create({ data: { gameId: id, why: "A mistake", byId: "lead", at } });
    }
    for (const { id } of [hat, track]) await addSale(db, (await checkout(buyer, id, "paid")).id, maker);
    // A picture of the maker's that is locked as a danger to a child. Nothing may touch its case or its file.
    const lockedKey = `locked/${maker}.jpg`;
    await files.put(lockedKey, new Uint8Array([1]));
    await db.childSafetyCase.create({
      data: {
        kind: "photo",
        subjectId: "check-" + maker,
        key: `photos/${maker}.jpg`,
        lockedKey,
        wasUp: true,
        uploaderId: maker,
        facts: {},
        lockedAt: at,
        lockedById: "lead",
      },
    });
    // Everything a maker's leaving must not change.
    const lasting = async () => {
      const { ExtraPurchase, ExtraCheckout, ListingCheck, GameStoreOff, PlayerStat, ChildSafetyCase } =
        await everything();
      return {
        ExtraPurchase,
        ExtraCheckout,
        ListingCheck,
        GameStoreOff,
        PlayerStat,
        ChildSafetyCase,
        others: await db.game.findUnique({
          where: { id: others.id },
          include: {
            extras: true,
            extraDrafts: true,
            achievementDrafts: true,
            gameLanguages: true,
            languageDrafts: true,
            signals: true,
          },
        }),
      };
    };
    const theirs = { gameId: { in: [live.id, off.id, unseen.id] } };
    const accepted = () => db.gameExtra.findMany({ where: theirs, omit: { updatedAt: true }, orderBy: { id: "asc" } });
    const before = await lasting(),
      wasAccepted = await accepted();
    await due(maker);

    expect(await purge()).toBe(1);

    expect(await lasting()).toEqual(before);
    expect([
      await db.extraDraft.count({ where: theirs }),
      await db.achievementDraft.count({ where: theirs }),
      await db.languageDraft.count({ where: theirs }),
      await db.gameSignal.count({ where: { ...theirs, stopped: false } }),
    ]).toEqual([0, 0, 0, 0]);
    // What players read in another language stays with the game.
    expect(await db.gameLanguage.count({ where: theirs })).toBe(2);
    // The day one was taken out stays, and what was accepted reads as it did. Only the files of a game that is off Ruken go, so nothing names those.
    expect(await accepted()).toEqual(
      wasAccepted.map(row => ({
        ...row,
        offAt: row.offAt ?? new Date(clock.epochMs()),
        pictureKey: row.gameId === off.id ? null : row.pictureKey,
      })),
    );
    expect(files.keys().sort()).toEqual([lockedKey, shown, kept, old, ...theirPictures].sort());
    expect(await naming(maker)).toEqual(["DeletionRequest", "ExtraPurchase", "Game"]);
    expect(await db.game.findUnique({ where: { id: live.id } })).toMatchObject({
      makerUserId: CUSTODIAN,
      state: "live",
    });

    const after = await everything(),
      stored = files.keys();
    expect(await purge()).toBe(0);
    expect([await everything(), files.keys()]).toEqual([after, stored]);
  }, 60_000);

  it("keeps a waiting picture that an extra, or another maker's draft, names too", async () => {
    const maker = await person("maker"),
      live = await game(maker),
      others = await game(await person("other"));
    const alone = await live.picture("alone"),
      sold = await live.picture("sold"),
      drafted = await live.picture("drafted"),
      held = await live.picture("1".repeat(16));
    const draft = (gameId: string, code: string, pictureKey: string) =>
      db.extraDraft.create({ data: { gameId, ...words(code), pictureKey } });
    await draft(live.id, "alone", alone);
    await draft(live.id, "sold", sold);
    await draft(live.id, "drafted", drafted);
    await db.gameHeldPicture.create({
      data: { gameId: live.id, key: held, position: 0, bytes: 1, alt: "Test", contentType: "image/jpeg" },
    });
    await extra(live.id, "held", { pictureKey: held });
    await extra(others.id, "sold", { pictureKey: sold });
    await draft(others.id, "drafted", drafted);
    await due(maker);
    expect(await purge()).toBe(1);
    expect(files.keys()).toEqual([sold, drafted, held]);
  }, 60_000);

  it("never deletes a locked picture of an extra, and deletes one that came back once the Owner found no harm in it", async () => {
    const maker = await person("maker"),
      live = await game(maker),
      off = await game(maker, "taken_off");
    const back = await live.picture("a".repeat(16)),
      waited = await live.picture("b".repeat(16)),
      sold = await off.picture("c".repeat(16)),
      lockedKey = `locked/${live.publicId}.jpg`;
    for (const [code, pictureKey] of [
      ["back", back],
      ["waited", waited],
    ] as const)
      await db.extraDraft.create({ data: { gameId: live.id, ...words(code), pictureKey } });
    const { id } = await extra(off.id, "sold", { pictureKey: sold });
    await files.put(lockedKey, new Uint8Array([1]));
    await db.childSafetyCase.create({
      data: {
        kind: "game_picture",
        subjectId: fileIdOf(back),
        key: back,
        lockedKey,
        wasUp: false,
        uploaderId: maker,
        facts: { name: "Leaving" },
        lockedAt: at,
        lockedById: "staff",
        settledAt: at,
        notHarmAt: at,
        notHarmById: "owner",
        clearsAt: new Date(+at + 30 * DAY_MS),
      },
    });
    // Neither of the locked ones has moved yet.
    for (const key of [waited, sold])
      expect((await lockGameFile(key, { aiCallId: null }, "child_safety", clock, db)).result, key).toBe("done");
    await due(maker);
    expect(await purge()).toBe(1);
    expect(
      files
        .keys()
        .filter(key => !key.startsWith("undo/later/"))
        .sort(),
    ).toEqual([lockedKey, waited, sold].sort());
    expect(await db.gameExtra.findUniqueOrThrow({ where: { id } })).toMatchObject({ pictureKey: null });
  }, 60_000);

  /** A leaving maker with one extra that waits for staff. */
  async function waiting() {
    const maker = await person("maker"),
      { id: gameId, picture } = await game(maker),
      pictureKey = await picture("new");
    const { id } = await db.extraDraft.create({
      data: { gameId, ...words("sky"), pictureKey, state: "waiting", version: 1, sentAt: at },
    });
    await due(maker);
    return { gameId, id, pictureKey };
  }

  it("keeps the picture of an extra that staff accept just before", async () => {
    const { gameId, id, pictureKey } = await waiting();
    let purging!: Promise<number>;
    expect(
      await accept(gameId, id, async () => {
        purging = purge();
        void purging.catch(() => {});
        await waits(1);
      }),
    ).toBe(true);
    expect(await purging).toBe(1);
    expect(await db.gameExtra.findMany({ where: { gameId } })).toMatchObject([
      { pictureKey, offAt: new Date(clock.epochMs()) },
    ]);
    expect(files.keys()).toEqual([pictureKey]);
  }, 60_000);

  it("keeps every row when a picture can't be deleted, lets nobody accept it meanwhile, and the next run finishes", async () => {
    const { gameId, id, pictureKey } = await waiting();
    const award = await db.achievementDraft.create({
      data: {
        gameId,
        code: "dry-feet",
        title: "Dry feet",
        description: "Cross the river.",
        state: "waiting",
        version: 1,
        sentAt: at,
      },
    });
    const language = await db.languageDraft.create({
      data: {
        gameId,
        code: "fr",
        lines: [{ from: "Hop.", to: "Saute.", by: "maker", seen: true }],
        state: "waiting",
        version: 1,
        sentAt: at,
      },
    });
    const remove = files.delete.bind(files);
    files.delete = () => Promise.reject(new Error("the bucket is down"));
    await expect(purge()).rejects.toThrow("1 account(s) could not be deleted; 0 were.");
    expect(await db.languageDraft.findUnique({ where: { id: language.id } })).toMatchObject({
      code: "fr",
      state: "draft",
    });
    expect(await db.extraDraft.findUnique({ where: { id } })).toMatchObject({ pictureKey, state: "draft" });
    expect(await db.achievementDraft.findUnique({ where: { id: award.id } })).toMatchObject({
      title: "Dry feet",
      state: "draft",
    });
    expect(await accept(gameId, id)).toBe(false);

    files.delete = remove;
    expect(await purge()).toBe(1);
    expect([
      files.keys(),
      await db.extraDraft.count({ where: { gameId } }),
      await db.gameExtra.count({ where: { gameId } }),
    ]).toEqual([[], 0, 0]);
    expect(await db.achievementDraft.count({ where: { gameId } })).toBe(0);
  }, 60_000);
});
