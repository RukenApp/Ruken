// A game's history in a real database: who changed what with what it was before, and what undoing a line does to what players have.
import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import {
  applyDecision,
  createGames,
  gamesRepository,
  HISTORY_DAYS,
  historyOf,
  ownGameOr404,
  sweepHistory,
  updatesOf,
} from "../../../src/features/games/games.ts";
import { makingAchievements } from "../../../src/features/kit/kit.ts";
import { acceptAchievement } from "../../../src/features/kit/repository.ts";
import { acceptExtra } from "../../../src/features/store/selling-repository.ts";
import { makingExtras } from "../../../src/features/store/store.ts";
import { typedLines, undoLine } from "../../../src/features/studio/studio.ts";
import { answerInvite, handOf, invite, leaveStudio, startStudio } from "../../../src/features/studios/studios.ts";
import { databasePerRequest, type PrismaClient } from "../../../src/lib/server/db.ts";
import { pickHistoryWords } from "../../../src/lib/words/history/index.ts";
import { asRequest } from "../../support/books.ts";
import type { PrismaClient as Seeded } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: PrismaClient, fern: string;
const clock = new TestClock("2026-12-20T12:00:00Z"),
  { id, slug } = GAMES[0],
  files = new MemoryFileStore(),
  w = pickHistoryWords("en");
/** Each test starts with an empty history. */
const inside = (work: () => Promise<void>) => async () => {
  await db.gameChange.deleteMany();
  await asRequest(db, work);
};
type Role = "owner" | "edit";
const hand = (who: string, role: Role, helper?: string) => handOf(who, { role }, helper);
const by = (who: string, role: Role, helper?: string) =>
  createGames(gamesRepository(undefined, undefined, hand(who, role, helper)), clock);
const mias = () => by("mia", "owner"),
  leos = () => by("leo", "edit");
const row = () => db.game.findUniqueOrThrow({ where: { id } });
const save = (games: ReturnType<typeof by>, question: string, fields: object) => {
  clock.advance(1000);
  return games.answers(slug, fern, { question, ...fields });
};
const ofGame = (games: ReturnType<typeof by>) => ownGameOr404(games, slug, fern);
const list = (who = "mia", edits = false) => historyOf(fern, { personId: who, edits });
const newest = async () => (await list()).rows[0]!;
const told = async () =>
  typedLines(
    await list(),
    clock.epochMs(),
    w,
    { owner: "Owner", edit: "Can edit", numbers: "Can see numbers" },
    "en",
  ).map(line => line.title);
const undo = (line: number, who = "mia", role: Role = "owner") => {
  clock.advance(1000);
  return undoLine(files, fern, hand(who, role), line, clock);
};
const send = async () => mias().sendLiveChanges(slug, fern, undefined, (await ofGame(mias())).changedAt);
async function letIn() {
  clock.advance(1000);
  const { pendingPullId, changedAt } = await row();
  await applyDecision(id, { decision: "accepted", state: "live", pullId: pendingPullId!, seen: changedAt }, clock);
}

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as Seeded);
  for (const name of ["mia", "leo"])
    await db.user.create({
      data: {
        id: name,
        name,
        email: name + "@example.test",
        adultOn: new Date("2020-01-01"),
        makerPage: { create: { handle: name, name, listed: true } },
      },
    });
  await db.makerFollow.createMany({
    data: [
      ["mia", "leo"],
      ["leo", "mia"],
    ].map(([followerId, makerId]) => ({
      followerId: followerId!,
      makerId: makerId!,
      followedAt: new Date(clock.epochMs()),
    })),
  });
  await asRequest(db, async () => {
    const said = await startStudio("mia", "Pixel Fern", "pixelfernteam", undefined, clock);
    if (!("id" in said)) throw new Error(JSON.stringify(said));
    fern = said.id;
    await db.game.update({ where: { id }, data: { makerUserId: fern } });
    await mias().recordAgreement(fern);
    clock.advance(1000);
    await invite("mia", fern, "leo", "edit", clock);
    await answerInvite("leo", fern, true, clock);
  });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

it("writes nothing down where history isn't open", async () => {
  await databasePerRequest(
    () => db,
    () => {},
    false,
  )({
    event: {} as never,
    resolve: async () => {
      await save(leos(), "about", { about: "Unkept words." });
      await mias().takeBackHeld(slug, fern);
      return new Response();
    },
  });
  expect(await db.gameChange.count()).toBe(0);
});

it(
  "keeps one line while someone goes on with a part, says who, and shows who joined",
  inside(async () => {
    const { about, name } = await row();
    await save(leos(), "about", { about: "Leo's words." });
    await save(leos(), "about", { about: "Leo's better words." });
    expect(await db.gameChange.findMany()).toMatchObject([
      {
        what: "about",
        before: about,
        after: "Leo's better words.",
        byId: "leo",
        helper: null,
        wasOut: true,
        outAt: null,
      },
    ]);
    expect(await told()).toEqual([`leo changed ${name}'s About`, "leo joined the team"]);
    expect((await list()).rows[0]).toMatchObject({ by: { name: "leo", me: false }, waits: true, undo: "unsent" });
    // Someone who can edit reads it all, and undoes nothing, not even their own.
    expect((await list("leo", true)).rows[0]).toMatchObject({ by: { me: true }, undo: null });
    await expect(undo((await newest()).id, "leo", "edit")).rejects.toMatchObject({ status: 403 });
    // Another person's change to the same part is a line of its own.
    await save(mias(), "about", { about: "Mia's words." });
    expect(await db.gameChange.count()).toBe(2);
    // Back to what players have, there is nothing left of either.
    await save(mias(), "about", { about });
    expect((await list()).rows.map(line => [line.waits, line.undone, line.undo])).toEqual([
      [false, true, null],
      [false, true, null],
    ]);
  }),
);

it(
  "names an Owner who said yes and the check, and undoes what players got at once, once",
  inside(async () => {
    const before = await row();
    await save(leos(), "about", { about: "Leo's words." });
    await leos().askOwner(slug, fern);
    await send();
    expect((await list()).rows).toMatchObject(
      [{ what: "sent" }, { what: "about", okBy: { name: "mia", me: true }, checked: false, waits: true }].slice(
        -(await list()).rows.length,
      ),
    );
    await letIn();
    const line = (await list()).rows.find(({ what }) => what === "about")!;
    expect(line).toMatchObject({
      okBy: { me: true },
      checked: true,
      waits: false,
      undo: "now",
      before: before.about,
      after: "Leo's words.",
    });
    expect(await undo(line.id)).toEqual({ atOnce: true });
    // Players have the old words now, with no check.
    expect(await row()).toMatchObject({ about: before.about, heldAnswers: null, pendingSince: null, state: "live" });
    expect(await newest()).toMatchObject({
      isUndo: true,
      undo: null,
      by: { me: true },
      undid: { what: "about", by: { name: "leo" } },
    });
    expect((await list()).rows.find(one => one.id === line.id)).toMatchObject({ undone: true, undo: null });
    expect((await told())[0]).toBe("You undid leo's About change");
    await expect(undo(line.id)).rejects.toMatchObject({ status: 409 });
  }),
);

it(
  "undoes only the newest line of a part, leaves what else waits alone, and never lets unchecked words out",
  inside(async () => {
    const before = await row();
    await save(mias(), "about", { about: "First." });
    await send();
    await letIn();
    const about = async () => (await list()).rows.filter(({ what, isUndo }) => what === "about" && !isUndo);
    const [first] = await about();
    await save(leos(), "about", { about: "Second." });
    await save(mias(), "line", { oneLine: "A new line." });
    expect((await about()).map(line => line.undo)).toEqual(["unsent", null]);
    await expect(undo(first!.id)).rejects.toMatchObject({ status: 409 });
    await undo((await about())[0]!.id);
    expect(await row()).toMatchObject({ about: "First.", heldAnswers: { one_line: "A new line." } });
    // With the newer one gone, the older one can go too, and the other part still waits.
    expect(await undo(first!.id)).toEqual({ atOnce: true });
    expect(await row()).toMatchObject({
      about: before.about,
      oneLine: before.oneLine,
      heldAnswers: { one_line: "A new line." },
    });
    // Words that nobody at Ruken read wait, whoever brings them back.
    await save(mias(), "about", { about: "Never sent." });
    await save(leos(), "about", { about: "Over it." });
    expect(await undo((await newest()).id)).toEqual({ atOnce: false });
    expect(await row()).toMatchObject({
      about: before.about,
      heldAnswers: { about: "Never sent.", one_line: "A new line." },
    });
    await mias().takeBackHeld(slug, fern);
    expect((await list()).rows.every(line => !line.waits)).toBe(true);
  }),
);

it(
  "takes an undone part out of a check, and out of the queue when nothing else is in it",
  inside(async () => {
    await save(mias(), "about", { about: "To be looked at." });
    await send();
    const { changedAt, pendingPullId } = await row();
    await undo((await list()).rows.find(({ what }) => what === "about")!.id);
    expect(await row()).toMatchObject({ pendingSince: null, pendingPullId: null, heldAnswers: null });
    // Whoever had it open at Ruken answers nothing that is there now.
    await expect(
      applyDecision(id, { decision: "accepted", state: "live", pullId: pendingPullId!, seen: changedAt }, clock),
    ).rejects.toThrow();
  }),
);

it(
  "puts back what an age rating, a kind and the page's colors were",
  inside(async () => {
    const before = await row();
    await save(mias(), "kind", { kind: ["puzzle", "cozy"] });
    const line = await newest();
    expect(line).toMatchObject({ what: "kind", undo: "unsent" });
    await undo(line.id);
    expect(await row()).toMatchObject({ genres: before.genres, heldAnswers: null });
    const look = JSON.stringify({ set: 253, order: [1, 0, 2, 3], font: "bold" });
    await mias().saveLook(
      await ofGame(mias()),
      new Request("https://ruken.test", {
        method: "POST",
        headers: { "content-length": String(look.length) },
        body: look,
      }),
      files,
    );
    expect(await newest()).toMatchObject({ what: "page_look", waits: false, undo: "now", after: { font: "bold" } });
    expect(await undo((await newest()).id)).toEqual({ atOnce: true });
    expect((await row()).look).toEqual(before.look);
  }),
);

it(
  "undoes news",
  inside(async () => {
    const news = async (games = mias()) => updatesOf(await ofGame(games), clock);
    const post = (body: string) => ({ title: "Fog", body, tellFollowers: false });
    const had = new Set((await db.gameUpdate.findMany({ where: { gameId: id } })).map(one => one.id));
    await (await news()).save(post("There is fog."));
    expect(await newest()).toMatchObject({ what: "updates", subject: "Fog", before: null, undo: null });
    await send();
    await letIn();
    const { id: postId } = (await db.gameUpdate.findMany({ where: { gameId: id } })).find(one => !had.has(one.id))!,
      now = () => db.gameUpdate.findUniqueOrThrow({ where: { id: postId } });
    await (await news(leos())).save(post("The fog is gone."), postId);
    expect(await newest()).toMatchObject({ what: "updates", by: { name: "leo" }, waits: true, undo: "unsent" });
    await undo((await newest()).id);
    expect(await now()).toMatchObject({ body: "There is fog.", heldBody: null });
    await (await news()).save(post("The fog is gone."), postId);
    await send();
    await letIn();
    const line = (await list()).rows.find(one => one.what === "updates")!;
    expect(line).toMatchObject({ undo: "now", checked: true });
    expect(await undo(line.id)).toEqual({ atOnce: true });
    expect(await now()).toMatchObject({ body: "There is fog.", heldBody: null });
  }),
);

it(
  "undoes an extra's price, and taking it out of the store",
  inside(async () => {
    const extras = async () => makingExtras(files, await ofGame(mias()), clock),
      kept = (extra: string) => db.gameExtra.findUniqueOrThrow({ where: { id: extra } });
    const { id: hat } = await (await extras()).add({ name: "Fern hat", says: "A hat.", kind: "keep", priceCents: 299 });
    expect(await newest()).toMatchObject({ what: "extra", subject: "Fern hat", before: null, undo: null });
    const accept = async () => {
      const all = await db.extraDraft.findMany({ where: { OR: [{ id: hat }, { extraId: hat }] } });
      await db.extraDraft.update({ where: { id: all[0]!.id }, data: { version: { increment: 1 } } });
      await db.$transaction(tx => acceptExtra(tx as never, all[0]!.id, new Date(clock.epochMs())));
    };
    await accept();
    await (await extras()).change({ id: hat }, { priceCents: 499 });
    expect((await told())[0]).toBe("You changed Fern hat's price");
    await accept();
    const price = await newest();
    expect(price).toMatchObject({
      undo: "now",
      checked: true,
      before: { priceCents: 299 },
      after: { priceCents: 499 },
    });
    const { version } = await kept(hat);
    expect(await undo(price.id)).toEqual({ atOnce: true });
    const after = await kept(hat);
    expect(after.priceCents).toBe(299);
    // A page still open on the other price buys by its version, so that one is no longer for sale.
    expect(after.version).toBeGreaterThan(version);
    await (await extras()).setOff({ id: hat }, true);
    expect((await told())[0]).toBe("You took Fern hat out of the store");
    await undo((await newest()).id);
    expect((await kept(hat)).offAt).toBeNull();
  }),
);

it(
  "undoes an achievement, and never brings back one that was retired",
  inside(async () => {
    const awards = async () => makingAchievements(await ofGame(mias()), { open: true, clock }),
      kept = (award: string) => db.gameAchievement.findUniqueOrThrow({ where: { id: award } });
    const { id: award } = await (await awards()).add({ name: "Moss foot", how: "Walk on moss." });
    const accept = async () => {
      const draft = await db.achievementDraft.findFirstOrThrow({
        where: { OR: [{ id: award }, { achievementId: award }] },
      });
      await db.$transaction(tx => acceptAchievement(tx as never, draft.id, new Date(clock.epochMs())));
    };
    await accept();
    await (await awards()).change({ id: award }, { how: "Walk on all the moss." });
    await accept();
    expect(await undo((await newest()).id)).toEqual({ atOnce: true });
    expect((await kept(award)).description).toBe("Walk on moss.");
    await (await awards()).retire({ id: award });
    expect(await newest()).toMatchObject({ what: "achievement", undo: null });
  }),
);

it(
  "opens nothing of another maker's",
  inside(async () => {
    await save(mias(), "about", { about: "Ours." });
    const line = await newest();
    expect(await historyOf("leo", { personId: "leo", edits: false })).toMatchObject({ rows: [], joined: [] });
    await expect(undoLine(files, "leo", undefined, line.id, clock)).rejects.toMatchObject({ status: 404 });
    expect(await historyOf(fern, { personId: "mia", edits: false }, { game: "no-such-game" })).toMatchObject({
      rows: [],
      joined: [],
    });
    await mias().takeBackHeld(slug, fern);
  }),
);

it(
  "goes on after a page's last line without saying one twice",
  inside(async () => {
    const at = +new Date(clock.epochMs());
    await db.gameChange.createMany({
      data: Array.from({ length: 45 }, (_, n) => ({
        gameId: id,
        what: "about" as const,
        before: "a" + n,
        after: "b" + n,
        byId: "mia",
        at: new Date(at - Math.floor(n / 3) * 1000),
      })),
    });
    const first = await list(),
      rest = await historyOf(fern, { personId: "mia", edits: false }, { before: first.more! });
    expect([first.rows.length, rest.rows.length, rest.more]).toEqual([40, 5, null]);
    expect(new Set([...first.rows, ...rest.rows].map(line => line.id)).size).toBe(45);
    // Who joined is in one of the two, at its own place.
    expect([first.joined.length, rest.joined.length]).toEqual([0, 1]);
  }),
);

it(
  "takes a leaver's name off, keeps the lines, and deletes them after a year",
  inside(async () => {
    await save(leos(), "about", { about: "Leo's last words." });
    await save(by("leo", "edit", "Leo's helper"), "line", { oneLine: "By a key." });
    expect((await told())[0]).toBe(`leo's AI helper changed ${(await row()).name}'s one line`);
    await leaveStudio("leo", fern, null, clock);
    expect(await db.gameChange.findMany({ orderBy: { id: "asc" } })).toMatchObject([
      { byId: null, helper: null, after: "Leo's last words." },
      { byId: null, helper: null },
    ]);
    expect((await told())[0]).toStartWith("Someone who left the team changed");
    await sweepHistory(new Date(clock.epochMs() + (HISTORY_DAYS - 1) * 864e5), HISTORY_DAYS);
    expect(await db.gameChange.count()).toBe(2);
    await sweepHistory(new Date(clock.epochMs() + (HISTORY_DAYS + 1) * 864e5), HISTORY_DAYS);
    expect(await db.gameChange.count()).toBe(0);
  }),
);
