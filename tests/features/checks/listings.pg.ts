import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { seed } from "../../../scripts/seed-preview.ts";
import { ACHIEVEMENT_DRAFT, EXTRA_DRAFTS, EXTRAS, storeId } from "../../../scripts/seed-store.ts";
import { checksRepository, createChecks, withReasons, type ListingCall } from "../../../src/features/checks/checks.ts";
import { createGames, gamesRepository, ownGameOr404 } from "../../../src/features/games/games.ts";
import { forMaker, studioInboxCount } from "../../../src/features/gethelp/gethelp.ts";
import { markSeen } from "../../../src/features/inbox/inbox.ts";
import { acceptAchievement, COVERED_SINCE, makingAchievements } from "../../../src/features/kit/kit.ts";
import { gamesOf } from "../../../src/features/staff/repository.ts";
import { openedSince } from "../../../src/features/record/record.ts";
import { acceptExtra, extraPicture, makingExtras } from "../../../src/features/store/store.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { played, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createUser } from "../accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What staff answer about an extra or an achievement, on the preview's own waiting ones and on more like them.
setDefaultTimeout(60_000);
const clock = new TestClock("2026-12-20T12:00:00Z"),
  at = new Date(clock.epochMs()),
  files = new MemoryFileStore();
const gameId = "seed-store-frog",
  maker = storeId("maker"),
  [sky, , , newPrice] = EXTRA_DRAFTS,
  hats = EXTRAS[2];
const play = {
  siteOrigin: "https://example.test",
  gameAddressPattern: "https://{name}.games.test",
  pathHost: "",
  passSecret: "example",
};
const auth = { production: false, baseURL: "", secret: "" };
const CHANGED = { status: 409, message: "It changed since you looked. Look again." },
  OLD = { status: 409, message: "The maker changed this. Look at the new one." };
const GONE = { status: 404, message: "We can't find that game." };
const yes = (version = 1): ListingCall => ({ version, decision: "accepted" });
const no = (reasons: string[], note?: string, version = 1): ListingCall => ({
  version,
  decision: "sent_back",
  reasons,
  note,
});

let database: TestDatabase, db: TestDatabase["prisma"], checks: ReturnType<typeof createChecks>, staff: string;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  staff = await checker();
  checks = createChecks({ play, files, auth }, clock, checksRepository(clock, db));
});
afterAll(async () => {
  await database?.stop();
});

async function checker() {
  const userId = await createUser(db);
  await db.staffAssignment.create({ data: { userId, role: "curator" } });
  return userId;
}
const inside = async (work: () => Promise<void>) => {
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
};
const own = () => ownGameOr404(createGames(gamesRepository(), clock), "test-store-frog", maker);
const decide = (id: string, call: ListingCall, by = staff) => checks.decideListing(pressBy(by), id, call);

let made = 0;
const pictureKey = () => `pictures/teststore7/${(++made).toString(16).padStart(16, "0")}.png`;
/** One more of each that waits, as a send leaves it. */
const sentExtra = (data: object = {}) =>
  db.extraDraft.create({
    data: {
      gameId,
      code: `level-${++made}`,
      kind: "keep",
      name: "Level",
      says: "One more level.",
      priceCents: 299,
      state: "waiting",
      version: 1,
      sentAt: at,
      ...data,
    },
  });
const sentAward = (data: object = {}) =>
  db.achievementDraft.create({
    data: {
      gameId,
      code: `award-${++made}`,
      title: "High jump",
      description: "Jump over a tree.",
      state: "waiting",
      version: 1,
      sentAt: at,
      ...data,
    },
  });
/** The same, once the checker has played it. */
const extra = async (data: object = {}) => {
  const row = await sentExtra(data);
  await played(db, { kind: "extra", id: row.id }, [staff], at);
  return row;
};
const award = async (data: object = {}) => {
  const row = await sentAward(data);
  await played(db, { kind: "achievement", id: row.id }, [staff], at);
  return row;
};
const answers = (listingId: string) => db.listingCheck.findMany({ where: { listingId }, orderBy: { version: "asc" } });
/** The lines about it, but not that somebody played it. */
const lines = (subjectId: string) =>
  db.staffRecord.findMany({ where: { subjectId, action: { not: "listing.look" } }, orderBy: { at: "asc" } });
/** Everything an answer can change. */
const kept = async () =>
  JSON.stringify(
    await Promise.all([
      db.extraDraft.findMany({ orderBy: { id: "asc" } }),
      db.achievementDraft.findMany({ orderBy: { id: "asc" } }),
      db.gameExtra.findMany({ orderBy: { id: "asc" } }),
      db.gameAchievement.findMany({ orderBy: { id: "asc" } }),
      db.listingCheck.findMany({ orderBy: { id: "asc" } }),
      db.staffRecord.findMany({ orderBy: { id: "asc" } }),
    ]),
  );

it("lists what waits for a check, the oldest first, for staff who check", async () => {
  const row = {
    game: { slug: "test-store-frog", name: "Test Frog Hop" },
    maker: (await db.user.findUniqueOrThrow({ where: { id: maker } })).name,
    change: false,
    version: 1,
  };
  const waiting = [
    { ...row, id: ACHIEVEMENT_DRAFT.id, kind: "achievement", name: "Dry feet", since: "2026-12-12T12:00:00.000Z" },
    { ...row, id: sky.id, kind: "extra", name: "Sky levels", since: "2026-12-12T12:00:00.000Z" },
    {
      ...row,
      id: newPrice.id,
      kind: "extra",
      name: "Party hats",
      change: true,
      version: 2,
      since: "2026-12-13T12:00:00.000Z",
    },
  ] as const;
  expect(await checks.listings(staff)).toEqual([...waiting]);
  await expect(checks.listings(maker)).rejects.toMatchObject(GONE);
  await expect(decide(sky.id, yes(), maker)).rejects.toMatchObject(GONE);
  // Nobody checks one of a game that Ruken took down.
  const where = { id: gameId };
  await db.game.update({ where, data: { state: "taken_down" } });
  try {
    expect(await checks.listings(staff)).toEqual([]);
    await expect(decide(sky.id, yes())).rejects.toMatchObject(CHANGED);
  } finally {
    await db.game.update({ where, data: { state: "live" } });
  }
});

it("shows a checker what waits beside what players have now, and why it can't go in", async () => {
  const { name } = await db.user.findUniqueOrThrow({ where: { id: maker } }),
    about = {
      game: { slug: "test-store-frog", name: "Test Frog Hop" },
      maker: name,
      plays: "live" as const,
      stop: null,
      off: false as const,
    };
  const words = {
    kind: hats.kind,
    name: hats.name,
    says: hats.says,
    picture: "/media/" + hats.pictureKey,
    lastDay: null,
  };
  expect(await checks.listing(staff, newPrice.id)).toEqual({
    writer: maker,
    view: {
      ...about,
      id: newPrice.id,
      code: "party-hats",
      version: 2,
      kind: "extra",
      asked: { ...words, priceCents: 299 },
      out: { ...words, priceCents: 199 },
    },
  });
  const { id, code, title, description } = ACHIEVEMENT_DRAFT;
  expect(await checks.listing(staff, id)).toEqual({
    writer: maker,
    view: {
      ...about,
      id,
      code,
      version: 1,
      kind: "achievement",
      asked: { name: title, how: description, secret: false },
      out: null,
    },
  });
  const over = await extra({ kind: "pass", lastDay: new Date("2026-12-19T00:00:00Z") }),
    last = await extra({ kind: "pass", lastDay: new Date("2026-12-20T00:00:00Z") });
  expect((await checks.listing(staff, over.id)).view).toMatchObject({ stop: "over", asked: { lastDay: "2026-12-19" } });
  expect((await checks.listing(staff, last.id)).view.stop).toBeNull();
  await db.extraDraft.deleteMany({ where: { id: { in: [over.id, last.id] } } });
  await expect(checks.listing(maker, sky.id)).rejects.toMatchObject(GONE);
  // One that was sent back, and one that never was.
  for (const gone of [EXTRA_DRAFTS[1].id, sky.id + "x"])
    await expect(checks.listing(staff, gone)).rejects.toMatchObject(GONE);
});

it("opens the version players have, or the one that waits while there is none, and keeps only that they did", async () => {
  const where = { id: gameId },
    { livePullId } = await db.game.findUniqueOrThrow({ where }),
    next = "listing-next",
    players: string[] = [];
  await db.gamePull.create({
    data: { id: next, gameId, commitSha: "a".repeat(40), fileCount: 1, totalBytes: 3, connectHosts: [], pulledAt: at },
  });
  const look = (by = staff, version = 1) => checks.lookListing(pressBy(by), sky.id, version);
  /** The versions someone new to it was let into. */
  const opened = async () => {
    const userId = await checker();
    players.push(userId);
    expect((await look(userId)).look).toStartWith("https://");
    return (await db.playPass.findMany({ where: { userId } })).map(({ pullId }) => pullId);
  };
  const counts = async () => [
      await db.extraPurchase.count(),
      await db.playSession.count(),
      await db.playerAchievement.count(),
      await db.listingCheck.count(),
    ],
    before = await counts();
  try {
    const plays = async () => (await checks.listing(staff, sky.id)).view.plays;
    expect([await opened(), await plays()]).toEqual([[livePullId!], "live"]);
    // A yes puts it out in the live version at once, so that is the one they play. Nobody has opened what waits, and the AI may still send that back.
    await db.game.update({ where, data: { pendingPullId: next, pendingSince: at } });
    expect([await opened(), await plays(), await openedSince(db as never, gameId, at)]).toEqual([
      [livePullId!],
      "live",
      false,
    ]);
    await db.game.update({ where, data: { state: "waiting", livePullId: null } });
    expect([await opened(), await plays(), await openedSince(db as never, gameId, at)]).toEqual([
      [next],
      "waiting",
      true,
    ]);
    const line = { actor: "person", room: "games" },
      about = { ...line, action: "listing.look", subjectKind: "extra", subjectId: sky.id, detail: null };
    const looks = () => db.staffRecord.findMany({ where: { actorId: { in: players } } }),
      all = () => db.staffRecord.count(),
      kept = await all();
    expect((await looks()).toSorted((a, b) => players.indexOf(a.actorId!) - players.indexOf(b.actorId!))).toMatchObject(
      [
        { ...about, actorId: players[0] },
        { ...about, actorId: players[1] },
        {
          ...line,
          actorId: players[2],
          action: "game.look",
          subjectKind: "game",
          subjectId: gameId,
          detail: { listing: sky.id },
        },
      ],
    );
    // An Unreal game their browser can't run isn't opened: no pass, and no line that they played it.
    const file = await db.gameFile.create({
        data: { pullId: next, path: "Frog/Binaries/Wasm/Frog.wasm", bytes: 1, contentType: "application/wasm" },
      }),
      wrote = await all(),
      passes = await db.playPass.count();
    expect(await checks.lookListing(pressBy(staff), sky.id, 1, false)).toEqual({ look: undefined, threads: true });
    expect([await all(), await db.playPass.count()]).toEqual([wrote, passes]);
    await db.gameFile.delete({ where: { id: file.id } });
    await expect(look(staff, 2)).rejects.toMatchObject(OLD);
    await db.staffAssignment.create({ data: { userId: maker, role: "curator" } });
    await expect(look(maker)).rejects.toMatchObject(GONE);
    await db.game.update({ where, data: { pullProblem: "Add your game's files first." } });
    expect((await checks.listing(staff, sky.id)).view).toMatchObject({ plays: null, stop: "no_game" });
    await expect(look()).rejects.toMatchObject({
      status: 409,
      message:
        "There's no version of this game to play, so it can't go in yet. Send it back, or wait for the game's files.",
    });
    expect(await all()).toBe(kept);
    expect(await counts()).toEqual(before);
  } finally {
    await db.game.update({
      where,
      data: { state: "live", livePullId, pendingPullId: null, pendingSince: null, pullProblem: null },
    });
    await db.staffAssignment.deleteMany({ where: { userId: maker } });
  }
});

it("takes a yes only from someone who played it from here since it was sent, and a no from anyone", async () => {
  const refused = { status: 400, message: "Play it yourself first. A person plays everything that gets in." },
    other = await checker(),
    where = { id: gameId };
  const { state, livePullId } = await db.game.findUniqueOrThrow({ where });
  for (const [kind, send] of [
    ["extra", sentExtra],
    ["achievement", sentAward],
  ] as const) {
    const { id } = await send(),
      back = await send(),
      waits = await send();
    // Someone else did, they did before it was sent, and they opened the game from its own case.
    await played(db, { kind, id }, [other], at);
    await played(db, { kind, id }, [staff], new Date(+at - 1));
    await played(db, { kind: "game", id: gameId }, [staff], at);
    const before = await kept();
    await expect(decide(id, yes())).rejects.toMatchObject(refused);
    expect(await kept()).toBe(before);
    expect(await checks.playedListing(staff, id)).toBe(false);
    await checks.lookListing(pressBy(staff), id, 1);
    expect(await checks.playedListing(staff, id)).toBe(true);
    await decide(id, yes());
    await decide(back.id, no(["rude"]));
    // One in a game that isn't out, whose own version they play.
    await db.game.update({
      where,
      data: { state: "waiting", livePullId: null, pendingPullId: livePullId, pendingSince: at },
    });
    try {
      await expect(decide(waits.id, yes())).rejects.toMatchObject(refused);
      expect(await checks.playedListing(staff, waits.id)).toBe(false);
      await checks.lookListing(pressBy(staff), waits.id, 1);
      expect(await checks.playedListing(staff, waits.id)).toBe(true);
      await decide(waits.id, yes());
    } finally {
      await db.game.update({ where, data: { state, livePullId, pendingPullId: null, pendingSince: null } });
    }
    expect((await Promise.all([id, back.id, waits.id].map(answers))).flat().map(({ decision }) => decision)).toEqual([
      "accepted",
      "sent_back",
      "accepted",
    ]);
  }
});

it("puts a new extra in the store with its draft's id, so its picture and its address still work", () =>
  inside(async () => {
    const key = pictureKey(),
      { id, code } = await extra({
        pictureKey: key,
        kind: "pass",
        lastDay: new Date("2027-03-31T00:00:00Z"),
        version: 3,
      });
    const last = await db.gameExtra.findFirstOrThrow({ where: { gameId }, orderBy: { position: "desc" } });
    expect(await extraPicture(key, null)).toBeNull();
    expect(await decide(id, yes(3))).toEqual({ says: "Accepted." });
    expect(await db.gameExtra.findUnique({ where: { id } })).toMatchObject({
      gameId,
      code,
      kind: "pass",
      name: "Level",
      says: "One more level.",
      priceCents: 299,
      pictureKey: key,
      lastDay: new Date("2027-03-31T00:00:00Z"),
      version: 3,
      position: last.position + 1,
      offAt: null,
      acceptedAt: at,
    });
    expect(await db.extraDraft.count({ where: { id } })).toBe(0);
    expect(await extraPicture(key, null)).toBe("public");
    expect((await makingExtras(files, await own(), clock).list()).find(row => row.id === id)).toMatchObject({
      state: "in_store",
      change: null,
    });
    expect(await answers(id)).toMatchObject([
      { gameId, kind: "extra", code, version: 3, decision: "accepted", reasons: [], note: null, byId: staff, at },
    ]);
    expect(await lines(id)).toMatchObject([
      {
        actor: "person",
        actorId: staff,
        job: "checker",
        action: "listing.accept",
        room: "games",
        subjectKind: "extra",
        doneAlone: false,
        at,
      },
    ]);
    // The draft is gone, and its line still names the game.
    expect(await gamesOf([{ subjectKind: "extra", subjectId: id }])).toEqual(new Map([[id, "Test Frog Hop"]]));
  }));

it("changes the extra that is out, raises its version, and lets go of its old picture", () =>
  inside(async () => {
    const where = { id: hats.id },
      before = await db.gameExtra.findUniqueOrThrow({ where });
    await played(db, { kind: "extra", id: newPrice.id }, [staff], at);
    await decide(newPrice.id, yes(2));
    expect(await db.gameExtra.findUnique({ where })).toMatchObject({
      ...before,
      updatedAt: expect.any(Date),
      priceCents: 299,
      version: 2,
      acceptedAt: at,
    });
    expect(await db.gameExtra.count({ where: { code: hats.code } })).toBe(1);
    expect(await db.extraDraft.count({ where: { id: newPrice.id } })).toBe(0);

    // One its maker took out of the store changes there, and only a picture nothing shows any more is deleted.
    const [old, next, shared] = [pictureKey(), pictureKey(), pictureKey()],
      out = { offAt: at, position: 40, version: 1, acceptedAt: at };
    const said = { gameId, kind: "keep" as const, name: "Level", says: "One more level.", priceCents: 299 };
    const one = await db.gameExtra.create({ data: { ...said, ...out, code: "old-picture", pictureKey: old } });
    const two = await db.gameExtra.create({ data: { ...said, ...out, code: "shared-picture", pictureKey: shared } });
    await db.gameExtra.create({ data: { ...said, ...out, code: "same-picture", pictureKey: shared } });
    for (const key of [old, next, shared]) await files.put(key, new Uint8Array([1]));
    for (const { id: extraId, code } of [one, two])
      await decide((await extra({ extraId, code, version: 2, pictureKey: next })).id, yes(2));
    expect(await db.gameExtra.findMany({ where: { id: { in: [one.id, two.id] } } })).toMatchObject([
      { offAt: at, pictureKey: next },
      { offAt: at, pictureKey: next },
    ]);
    expect(
      files
        .keys()
        .filter(key => [old, next, shared].includes(key))
        .sort(),
    ).toEqual([next, shared].sort());
  }));

it("puts out a new achievement and changes one that is out, and whoever earned it keeps it", () =>
  inside(async () => {
    const last = await db.gameAchievement.findFirstOrThrow({ where: { gameId }, orderBy: { position: "desc" } }),
      { id, code, title, description } = ACHIEVEMENT_DRAFT;
    await played(db, { kind: "achievement", id }, [staff], at);
    await decide(id, yes());
    expect(await db.gameAchievement.findUnique({ where: { id } })).toMatchObject({
      gameId,
      code,
      title,
      description,
      hidden: false,
      retired: false,
      position: last.position + 1,
    });
    await db.playerAchievement.create({ data: { achievementId: id, userId: staff, earnedAt: at } });
    const change = await award({ achievementId: id, code, title: "Dry socks", hidden: true });
    await decide(change.id, yes());
    expect(await db.gameAchievement.findMany({ where: { gameId, code } })).toMatchObject([
      { id, title: "Dry socks", description: "Jump over a tree.", hidden: true, position: last.position + 1 },
    ]);
    expect(await db.playerAchievement.count({ where: { achievementId: id } })).toBe(1);
    expect(await db.achievementDraft.count({ where: { id: { in: [id, change.id] } } })).toBe(0);
    expect((await makingAchievements(await own(), { clock }).list()).find(row => row.id === id)).toMatchObject({
      state: "live",
      change: null,
    });
    expect(await lines(change.id)).toMatchObject([{ action: "listing.accept", subjectKind: "achievement" }]);
  }));

it("keeps one that is accepted while its maker reads their list in it, once", () =>
  inside(async () => {
    type Tx = Parameters<typeof acceptExtra>[0];
    const owner = await own(),
      extras = makingExtras(files, owner, clock),
      awards = makingAchievements(owner, { clock }),
      { id } = await extra(),
      { id: awardId } = await award();
    const cases: [string, string, () => Promise<{ id: string }[]>, (tx: Tx) => Promise<unknown>][] = [
      ["ExtraDraft", id, extras.list, tx => acceptExtra(tx, id, at)],
      ["AchievementDraft", awardId, awards.list, tx => acceptAchievement(tx, awardId, at)],
    ];
    for (const [table, draft, list, accept] of cases) {
      // The list has read what is out and waits here for the drafts, and the yes is kept before it reads them.
      // Copied databases give a table the same number in each, so only this database's locks count.
      const reading = await db.$transaction(
        async tx => {
          await tx.$executeRawUnsafe(`LOCK TABLE "${table}" IN ACCESS EXCLUSIVE MODE`);
          const answer = list();
          while (
            !(
              await tx.$queryRaw<
                unknown[]
              >`SELECT 1 FROM pg_locks WHERE NOT granted AND relation = ${`"${table}"`}::text::regclass
        AND database = (SELECT oid FROM pg_database WHERE datname = current_database())`
            ).length
          )
            await Bun.sleep(5);
          await accept(tx);
          return { answer };
        },
        { timeout: 20_000 },
      );
      expect(
        (await reading.answer).filter(row => row.id === draft),
        table,
      ).toHaveLength(1);
      expect(
        (await list()).filter(row => row.id === draft),
        table,
      ).toMatchObject([{ change: null }]);
    }
  }));

it("sends one back with its reasons and staff's line, and takes the next version", async () => {
  for (const [kind, { id }] of [
    ["extra", await extra()],
    ["achievement", await award()],
  ] as const) {
    const state = async () =>
      (
        await (kind === "extra"
          ? db.extraDraft.findUnique({ where: { id } })
          : db.achievementDraft.findUnique({ where: { id } }))
      )?.state;
    expect(await decide(id, no(["rude", "something_else"], "  Call it something kind. "))).toEqual({
      says: "Sent back. We told the maker.",
    });
    expect(await state()).toBe("sent_back");
    expect(await lines(id)).toMatchObject([
      { action: "listing.send_back", subjectKind: kind, why: null, detail: { rude: true, something_else: true } },
    ]);
    await inside(async () => {
      await (
        kind === "extra"
          ? makingExtras(files, await own(), clock)
          : makingAchievements(await own(), { open: true, clock })
      ).send({ id });
    });
    await decide(id, yes(2));
    expect(await state()).toBeUndefined();
    expect(await answers(id)).toMatchObject([
      { kind, version: 1, decision: "sent_back", reasons: ["rude", "something_else"], note: "Call it something kind." },
      { version: 2, decision: "accepted" },
    ]);
  }
});

it("tells its maker in their Studio inbox, once for each answer, with why it came back", () =>
  inside(async () => {
    const hats = await extra({ name: "Cloud hats" }),
      cloud = await award({ title: "High cloud" }),
      before = await studioInboxCount(maker, clock);
    const news = async (...names: string[]) =>
      (await forMaker(maker, { clock })).notices.flatMap(one =>
        one.kind === "listing" && names.includes(one.name) ? [one] : [],
      );
    await decide(hats.id, no(["not_as_said", "something_else"], "  The hats are blue. "));
    await decide(cloud.id, no(["not_this_game"]));
    const told = {
      id: expect.any(String),
      at: at.toISOString(),
      kind: "listing",
      fresh: true,
      game: "Test Frog Hop",
      slug: "test-store-frog",
      accepted: false,
    };
    // Nothing here says who answered.
    const back = {
      ...told,
      opens: "store/" + hats.id,
      name: "Cloud hats",
      why: "What players get isn't what you wrote. Change the words or your game. The hats are blue.",
    };
    expect(await news("Cloud hats")).toEqual([back] as never);
    expect(await news("High cloud")).toEqual([
      {
        ...told,
        opens: "achievements/" + cloud.id,
        name: "High cloud",
        why: "This isn't about Test Frog Hop. Say what it is in your game.",
      },
    ] as never);

    // Sent again as it is. An answer that is refused says nothing, and one that is kept says so once.
    await makingExtras(files, await own(), clock).send({ id: hats.id });
    await expect(decide(hats.id, yes(1))).rejects.toMatchObject(OLD);
    await decide(hats.id, yes(2));
    await expect(decide(hats.id, yes(2))).rejects.toMatchObject(CHANGED);
    expect((await news("Cloud hats")).sort((a, b) => +a.accepted - +b.accepted)).toEqual([
      back,
      { ...back, accepted: true, why: null },
    ] as never);
    expect(await studioInboxCount(maker, clock)).toBe(before + 3);
    // One its maker deletes has only its code left.
    await makingAchievements(await own(), { clock }).remove({ id: cloud.id });
    expect(await news("High cloud", cloud.code)).toMatchObject([{ name: cloud.code, opens: null }]);

    expect((await forMaker(maker, { clock, show: "needs" })).notices).toEqual([]);
    expect((await forMaker(staff, { clock })).notices).toEqual([]);
    await markSeen({ userId: maker } as Parameters<typeof markSeen>[0], at, clock, true);
    expect((await news("Cloud hats", cloud.code)).map(({ fresh }) => fresh)).toEqual([false, false, false]);
    expect(await studioInboxCount(maker, clock)).toBe(0);
  }));

it("tells a maker every answer, and never gives a deleted one the name of another with its code", () =>
  inside(async () => {
    const names = async () =>
      (await forMaker(maker, { clock })).notices.flatMap(one => (one.kind === "listing" ? [one.name] : []));
    // Two changes and a new one each come back. Their maker deletes them, and the new one's code goes to another that gets in.
    const { id: extraId, code } = await db.gameExtra.create({
      data: {
        gameId,
        code: `level-${++made}`,
        kind: "keep",
        name: "Cave as it is",
        says: "One more level.",
        priceCents: 199,
        position: 50,
        version: 1,
        acceptedAt: at,
      },
    });
    const out = await db.gameAchievement.create({
      data: { gameId, code: `award-${++made}`, title: "Climb as it is", description: "Climb a tree.", position: 50 },
    });
    const change = await extra({ extraId, code, name: "Rude cave", version: 2 }),
      other = await award({ achievementId: out.id, code: out.code, title: "Rude climb" });
    const first = await extra({ name: "Rude pond" });
    for (const [id, version] of [
      [change.id, 2],
      [other.id, 1],
      [first.id, 1],
    ] as const)
      await decide(id, no(["rude"], undefined, version));
    expect(await names()).toEqual(expect.arrayContaining(["Rude cave", "Rude climb", "Rude pond"]));
    // A change opens the one it is to, and a new one opens itself, as long as it is there.
    const opens = async () =>
      (await forMaker(maker, { clock })).notices.flatMap(one =>
        one.kind === "listing" && ["Rude cave", "Rude climb", "Rude pond", code].includes(one.name) ? [one.opens] : [],
      );
    expect((await opens()).sort()).toEqual(["store/" + extraId, "store/" + first.id, "achievements/" + out.id].sort());
    await db.extraDraft.deleteMany({ where: { id: { in: [change.id, first.id] } } });
    // The deleted change has only its code, which opens nothing.
    expect((await opens()).sort()).toEqual(["achievements/" + out.id, null]);
    await db.achievementDraft.delete({ where: { id: other.id } });
    await decide((await extra({ code: first.code, name: "Kind pond" })).id, yes());
    const now = await names();
    expect(now).toEqual(expect.arrayContaining([code, out.code, first.code!, "Kind pond"]));
    expect(now.filter(name => ["Cave as it is", "Climb as it is", "Kind pond"].includes(name))).toEqual(["Kind pond"]);
    // A change that gets in has the name it gave the one that is out.
    await decide((await extra({ extraId, code, name: "Kind cave", version: 2 })).id, yes(2));
    expect(await names()).toContain("Kind cave");

    const busy = await createUser(db),
      game = await db.game.create({
        data: { publicId: "testbusy22", slug: "test-busy", name: "Busy", makerUserId: busy },
      });
    await db.listingCheck.createMany({
      data: Array.from({ length: 130 }, (_, n) => ({
        gameId: game.id,
        kind: "achievement" as const,
        listingId: `busy-${n}`,
        code: `busy-${n}`,
        version: 1,
        decision: "sent_back" as const,
        reasons: ["rude"],
        byId: staff,
        at,
      })),
    });
    expect((await forMaker(busy, { clock })).notices).toHaveLength(130);
    expect(await studioInboxCount(busy, clock)).toBe(130);
  }));

it("keeps why one came back beside it while its maker works on it, until it is sent again", () =>
  inside(async () => {
    const owner = await own(),
      extras = makingExtras(files, owner, clock),
      awards = makingAchievements(owner, { open: true, clock });
    const { id: extraId, code } = await db.gameExtra.create({
      data: {
        gameId,
        code: `level-${++made}`,
        kind: "keep",
        name: "Cave",
        says: "One more level.",
        priceCents: 199,
        position: 60,
        version: 1,
        acceptedAt: at,
      },
    });
    const change = await extra({ extraId, code, version: 2 }),
      fresh = await extra(),
      climb = await award();
    const whys = async () => {
      const rows = [
        ...(await withReasons(owner, await extras.list())),
        ...(await withReasons(owner, await awards.list())),
      ];
      return [extraId, fresh.id, climb.id].map(id => rows.find(row => row.id === id)!.why);
    };
    expect(await whys()).toEqual([null, null, null]);
    await decide(change.id, no(["something_else"], "Say how big the cave is.", 2));
    await decide(fresh.id, no(["not_as_said"]));
    await decide(climb.id, no(["not_this_game"]));
    const said = [
      "Say how big the cave is.",
      "What players get isn't what you wrote. Change the words or your game.",
      "This isn't about Test Frog Hop. Say what it is in your game.",
    ];
    expect(await whys()).toEqual(said);
    for (const id of [extraId, fresh.id]) await extras.change({ id }, { says: "A cave of ten rooms." });
    await awards.change({ id: climb.id }, { how: "Climb the oak." });
    expect(await whys()).toEqual(said);
    await extras.send({ id: extraId });
    await extras.send({ id: fresh.id });
    await awards.send({ id: climb.id });
    expect(await whys()).toEqual([null, null, null]);
  }));

it("refuses an old version, one that doesn't wait, a person's own and half an answer, and changes nothing", async () => {
  const waiting = [await extra({ version: 2 }), await award({ version: 2 })],
    still = [await extra({ state: "draft" }), await award({ state: "sent_back" })];
  await db.staffAssignment.create({ data: { userId: maker, role: "curator" } });
  const before = await kept();
  for (const { id } of waiting) {
    for (const version of [1, 3])
      for (const call of [yes(version), no(["rude"], undefined, version)])
        await expect(decide(id, call)).rejects.toMatchObject(OLD);
    await expect(decide(id, no([], undefined, 2))).rejects.toMatchObject({ status: 400, message: "Pick a reason." });
    await expect(decide(id, no(["something_else"], undefined, 2))).rejects.toMatchObject({
      status: 400,
      message: "Say what's wrong in your own words.",
    });
    // Its maker is on staff too.
    await expect(decide(id, yes(2), maker)).rejects.toMatchObject(GONE);
    // They were taken off staff while the press came in.
    await expect(
      checks.decideListing({ ...pressBy(staff), still: async () => false }, id, yes(2)),
    ).rejects.toMatchObject(GONE);
  }
  for (const { id } of [...still, { id: sky.id + "x" }]) await expect(decide(id, yes())).rejects.toMatchObject(CHANGED);
  expect(await kept()).toBe(before);
  // Nobody else could decide it, so its maker may, and the line says so.
  await played(db, { kind: "extra", id: waiting[0]!.id }, [maker], at);
  await checks.decideListing({ ...pressBy(maker), alone: async () => true }, waiting[0]!.id, yes(2));
  expect(await lines(waiting[0]!.id)).toMatchObject([{ actorId: maker, doneAlone: true }]);
});

it("never puts a changed price out under a version that is out, or a lower one", async () => {
  const { id: extraId, code } = await db.gameExtra.create({
    data: {
      gameId,
      code: `level-${++made}`,
      kind: "keep",
      name: "Level",
      says: "One more level.",
      priceCents: 199,
      position: 50,
      version: 3,
      acceptedAt: at,
    },
  });
  const { id } = await extra({ extraId, code, version: 3 }),
    price = async () => (await db.gameExtra.findUniqueOrThrow({ where: { id: extraId } })).priceCents;
  for (const version of [3, 2]) {
    await db.extraDraft.update({ where: { id }, data: { version } });
    const before = await kept();
    await expect(decide(id, yes(version))).rejects.toThrow("higher version");
    expect(await kept()).toBe(before);
  }
  await db.extraDraft.update({ where: { id }, data: { version: 4 } });
  await decide(id, yes(4));
  expect(await price()).toBe(299);
});

it("refuses a yes to a season that is over in Chicago, which staff can send back", async () => {
  const season = (day: string) => extra({ kind: "pass", lastDay: new Date(day + "T00:00:00Z") });
  const over = await season("2026-12-19"),
    before = await kept();
  await expect(decide(over.id, yes())).rejects.toMatchObject({
    status: 400,
    message: "This season is already over. Send it back so its maker can pick a new last day.",
  });
  expect(await kept()).toBe(before);
  expect(await decide(over.id, no(["something_else"], "Pick a new last day."))).toEqual({
    says: "Sent back. We told the maker.",
  });

  const today = await season("2026-12-20"),
    late = await season("2026-12-20");
  await decide(today.id, yes());
  // 11:30 at night in Chicago, when it is the 21st in London.
  const night = new TestClock("2026-12-21T05:30:00Z");
  await createChecks({ play, files }, night, checksRepository(night, db)).decideListing(pressBy(staff), late.id, yes());
  expect(await db.gameExtra.count({ where: { id: { in: [today.id, late.id] } } })).toBe(2);
});

it("lets nothing in that nobody can play, and still sends it back", async () => {
  const where = { id: gameId },
    { state, livePullId, pendingPullId, pendingSince, pullProblem } = await db.game.findUniqueOrThrow({ where });
  const waiting = {
    state: "waiting",
    livePullId: null,
    pendingPullId: livePullId,
    pendingSince: at,
    pullProblem: null,
  } as const;
  const refused = {
    status: 400,
    message:
      "There's no version of this game to play, so it can't go in yet. Send it back, or wait for the game's files.",
  };
  const drafts = [await extra(), await award()],
    back = [await extra(), await award()];
  try {
    for (const nothing of [
      { pendingPullId: null },
      { pendingSince: null },
      { pullProblem: "Add your game's files first." },
    ]) {
      await db.game.update({ where, data: { ...waiting, ...nothing } });
      const before = await kept();
      for (const { id } of drafts) await expect(decide(id, yes())).rejects.toMatchObject(refused);
      expect(await kept()).toBe(before);
    }
    for (const { id } of back) await decide(id, no(["rude"]));
    // The one that waits is enough, and so is the live one, whatever its next version is like.
    await db.game.update({ where, data: waiting });
    await decide(drafts[0]!.id, yes());
    await db.game.update({
      where,
      data: { state, livePullId, pendingPullId: null, pullProblem: "Add your game's files first." },
    });
    await decide(drafts[1]!.id, yes());
  } finally {
    await db.game.update({ where, data: { state, livePullId, pendingPullId, pendingSince, pullProblem } });
  }
});

it("lets no achievement in while production takes none, and still sends it back and takes an extra", async () => {
  const live = createChecks({ play, files, auth: { ...auth, production: true } }, clock, checksRepository(clock, db)),
    one = await award(),
    hat = await extra();
  const answer = (id: string, call: ListingCall) => live.decideListing(pressBy(staff), id, call);
  if (COVERED_SINCE === null) {
    const before = await kept();
    await expect(answer(one.id, yes())).rejects.toMatchObject({
      status: 400,
      message: "Ruken doesn't take achievements yet. This one can wait, or you can send it back.",
    });
    expect(await kept()).toBe(before);
  }
  expect(await answer(one.id, no(["rude"]))).toEqual({ says: "Sent back. We told the maker." });
  expect(await answer(hat.id, yes())).toEqual({ says: "Accepted." });
});

it("keeps nothing of an answer whose line can't be kept", async () => {
  const drafts = [await extra(), await award()],
    before = await kept();
  await db.$executeRaw`CREATE FUNCTION no_line() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'no line today'; END $$`;
  await db.$executeRaw`CREATE TRIGGER no_line BEFORE INSERT ON "StaffRecord" FOR EACH ROW EXECUTE FUNCTION no_line()`;
  try {
    for (const { id } of drafts)
      for (const call of [yes(), no(["rude"])]) await expect(decide(id, call)).rejects.toThrow();
  } finally {
    await db.$executeRaw`DROP FUNCTION no_line() CASCADE`;
  }
  expect(await kept()).toBe(before);
});

it("takes one answer when two people press at once", async () => {
  const other = await checker();
  for (const { id } of [await extra(), await award()]) {
    const both = await Promise.allSettled([decide(id, yes()), decide(id, no(["rude"]), other)]);
    expect(both.flatMap(one => (one.status === "rejected" ? [one.reason] : []))).toMatchObject([CHANGED]);
    expect([await answers(id), await lines(id)].map(rows => rows.length)).toEqual([1, 1]);
  }
});

it("never accepts words its maker changed at the same moment", () =>
  inside(async () => {
    const extras = makingExtras(files, await own(), clock);
    for (let n = 0; n < 5; n++) {
      const { id } = await extra({ name: "Checked" });
      const [answer] = await Promise.allSettled([decide(id, yes()), extras.change({ id }, { name: "Not checked" })]);
      const out = await db.gameExtra.findUnique({ where: { id } }),
        draft = await db.extraDraft.findFirst({ where: { OR: [{ id }, { extraId: id }] } });
      // Either it was accepted as it was read, and the new words are a change beside it, or its maker took it back first.
      expect(out?.name).toBe(answer.status === "fulfilled" ? "Checked" : undefined);
      if (answer.status === "rejected") expect(answer.reason).toMatchObject(CHANGED);
      expect(draft).toMatchObject({ name: "Not checked", state: "draft", extraId: out ? id : null });
    }
  }));

it("reads every language of a game that waits together, and lets each in by itself, so one that changed stops none of the others", async () => {
  const from = "Hop across the pond.",
    { slug } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  const sentLanguage = (code: string, to: string, data: object = {}) =>
    db.languageDraft.create({
      data: {
        gameId,
        code,
        state: "waiting",
        version: 1,
        sentAt: at,
        lines: [{ from, to, by: "maker", seen: true }],
        ...data,
      },
    });
  const german = await sentLanguage("de", "Hüpf über den Teich.", { sentAt: new Date(+at - 1000) }),
    italian = await sentLanguage("it", "Salta oltre lo stagno.", { version: 2 });
  await sentLanguage("pl", "Przeskocz staw.", { state: "draft", sentAt: null });
  const line = (to: string) => [{ from, to, was: null }];
  expect(await checks.languages(staff, slug)).toEqual({
    writer: maker,
    view: {
      game: { slug, name: "Test Frog Hop" },
      maker: (await db.user.findUniqueOrThrow({ where: { id: maker } })).name,
      languages: [
        { id: german.id, code: "de", version: 1, name: "German (Deutsch)", lines: line("Hüpf über den Teich.") },
        { id: italian.id, code: "it", version: 2, name: "Italian (Italiano)", lines: line("Salta oltre lo stagno.") },
      ],
    },
  });
  await expect(checks.languages(await createUser(db), slug)).rejects.toMatchObject(GONE);
  await expect(checks.languages(staff, "no-such-game")).rejects.toMatchObject(GONE);

  // Its maker changed the German one after the page was read. Nobody played anything.
  await db.languageDraft.update({ where: { id: german.id }, data: { version: 2 } });
  const by = pressBy(staff);
  await expect(checks.decideListing(by, german.id, yes(1))).rejects.toMatchObject(OLD);
  expect(await checks.decideListing(by, italian.id, yes(2))).toEqual({ says: "Accepted." });
  expect(await lines(italian.id)).toMatchObject([{ action: "listing.accept", subjectKind: "language" }]);
  expect(await lines(german.id)).toEqual([]);
  expect(await db.gameLanguage.findMany({ where: { gameId, code: { in: ["de", "it"] } } })).toMatchObject([
    { code: "it" },
  ]);
  expect((await checks.languages(staff, slug)).view.languages.map(({ code }) => code)).toEqual(["de"]);

  // A game off Ruken has nothing to check.
  const { state } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
  await db.game.update({ where: { id: gameId }, data: { state: "taken_down" } });
  await expect(checks.languages(staff, slug)).rejects.toMatchObject(GONE);
  await db.game.update({ where: { id: gameId }, data: { state } });
  await db.languageDraft.deleteMany({ where: { gameId, code: { in: ["de", "it", "pl"] } } });
  await db.gameLanguage.deleteMany({ where: { gameId, code: "it" } });
});
