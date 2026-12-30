// What an undo, a take-down and GitHub may not do, in a real database: pass on work nobody looked at, forget whose it was, or say that
// something was checked when it wasn't. Each was tried by hand against the first version of the history, and went wrong there.
import { afterAll, beforeAll, beforeEach, expect, it, spyOn } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { fakeGitHub, previewConnection, sampleRepo } from "../../../src/features/gamefiles/fake-github.ts";
import * as githubAdapter from "../../../src/features/gamefiles/github.ts";
import { gameFilesRepository, sendFromGitHub, setGitHubSend } from "../../../src/features/gamefiles/gamefiles.ts";
import {
  applyDecision,
  createGames,
  gamesRepository,
  HISTORY_DAYS,
  historyOf,
  ownGameOr404,
  sweepHistory,
  undoTakeDown,
  updatesOf,
} from "../../../src/features/games/games.ts";
import { acceptExtra } from "../../../src/features/store/selling-repository.ts";
import { makingExtras } from "../../../src/features/store/store.ts";
import { undoLine } from "../../../src/features/studio/studio.ts";
import { answerInvite, handOf, invite, leaveStudio, startStudio } from "../../../src/features/studios/studios.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";
import { pickMakerWords } from "../../../src/lib/words/maker/index.ts";
import { sendGame } from "../../../src/routes/api/send-game.server.ts";
import { asRequest } from "../../support/books.ts";
import type { PrismaClient as Seeded } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: PrismaClient, fern: string, about: string | null;
const clock = new TestClock(new Date().toISOString()),
  { id, slug } = GAMES[0],
  files = new MemoryFileStore();
const root = {
  opensAt: null,
  auth: { production: false, secret: "ruken-synthetic-preview-accounts-only", baseURL: "http://localhost:4173" },
  files,
  github: null,
  services: {},
} as never;
type Role = "owner" | "edit";
const by = (who: string, role: Role) =>
  createGames(gamesRepository(undefined, undefined, handOf(who, { role })), clock);
const mias = () => by("mia", "owner"),
  leos = () => by("leo", "edit"),
  ofMia = () => ownGameOr404(mias(), slug, fern);
const row = () => db.game.findUniqueOrThrow({ where: { id } });
const save = (games: ReturnType<typeof by>, question: string, fields: object) => {
  clock.advance(1000);
  return games.answers(slug, fern, { question, ...fields });
};
const list = async () => (await historyOf(fern, { personId: "mia", edits: false })).rows;
const undo = (line: number) => {
  clock.advance(1000);
  return undoLine(files, fern, handOf("mia", { role: "owner" }), line, clock);
};
const send = async () => mias().sendLiveChanges(slug, fern, undefined, (await ofMia()).changedAt);
async function letIn() {
  clock.advance(1000);
  const { pendingPullId, changedAt } = await row();
  await applyDecision(id, { decision: "accepted", state: "live", pullId: pendingPullId!, seen: changedAt }, clock);
}
const inside = (work: () => Promise<void>) => () => asRequest(db, work);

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
    ].map(([followerId, makerId]) => ({ followerId: followerId!, makerId: makerId!, followedAt: new Date() })),
  });
  await asRequest(db, async () => {
    const said = await startStudio("mia", "Pixel Fern", "pixelfernteam", undefined, clock);
    if (!("id" in said)) throw new Error(JSON.stringify(said));
    fern = said.id;
    await db.game.update({ where: { id }, data: { makerUserId: fern } });
    await mias().recordAgreement(fern);
    await invite("mia", fern, "leo", "edit", clock);
    await answerInvite("leo", fern, true, clock);
  });
  about = (await row()).about;
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
/** Each test starts with nothing waiting, nobody's name on anything and an empty history. */
beforeEach(async () => {
  await db.game.update({
    where: { id },
    data: {
      state: "live",
      about,
      pendingSince: null,
      pendingPullId: null,
      heldAgeRating: null,
      heldBannerKey: null,
      toFix: [],
      pullProblem: null,
    },
  });
  await db.$executeRaw`UPDATE "Game" SET "heldAnswers" = NULL WHERE id = ${id}`;
  await db.gameEdit.deleteMany();
  await db.gameChange.deleteMany();
});

it.each([
  ["about", { about: "Leo's unseen words." }, { about: "Mia's words." }],
  ["kind", { kind: ["puzzle", "cozy"] }, { kind: ["puzzle"] }],
])(
  "leaves someone's own name on their %s when an undo brings it back, so it still can't be sent unread",
  (question, his, hers) =>
    inside(async () => {
      await save(leos(), question, his);
      await expect(mias().mustLook(await ofMia())).rejects.toMatchObject({ status: 409 });
      const held = (await row()).heldAnswers;
      await save(mias(), question, hers);
      await undo((await list())[0]!.id);
      expect((await row()).heldAnswers).toEqual(held);
      expect(await db.gameEdit.findMany({ select: { part: true, byId: true } })).toEqual([
        { part: question as never, byId: "leo" },
      ]);
      await expect(sendGame(root, mias(), await ofMia())).rejects.toMatchObject({ status: 409 });
    })(),
);

it(
  "counts words nobody can be named for as the studio's, not as whoever undid",
  inside(async () => {
    await save(leos(), "about", { about: "Nobody's words." });
    await save(mias(), "about", { about: "Mia's words." });
    const line = (await list())[0]!;
    await db.gameChange.deleteMany({ where: { id: { not: line.id } } });
    await undo(line.id);
    await expect(mias().mustLook(await ofMia())).rejects.toMatchObject({ status: 409 });
  }),
);

it(
  "keeps everyone looking when an undo brings back a part that two people have answers in",
  inside(async () => {
    await db.user.create({
      data: { id: "zoe", name: "zoe", email: "zoe@example.test", adultOn: new Date("2020-01-01") },
    });
    await db.studioMember.create({
      data: { studioId: fern, userId: "zoe", role: "owner", joinedAt: new Date(), working: false },
    });
    const change = (games: ReturnType<typeof by>, key: "languages" | "offline", value: unknown) => {
      clock.advance(1000);
      return games.changeField(slug, fern, key, value);
    };
    await change(leos(), "languages", ["es"]);
    await change(mias(), "offline", !(await row()).playsOffline);
    await change(by("zoe", "owner"), "languages", ["fr"]);
    await undoLine(
      files,
      fern,
      handOf("zoe", { role: "owner" }),
      (await list()).find(({ what }) => what === "facts")!.id,
      clock,
    );
    expect((await row()).heldAnswers).toMatchObject({ facts: { languages: ["en", "es"] } });
    for (const games of [mias(), by("zoe", "owner")])
      await expect(games.mustLook(await ofMia())).rejects.toMatchObject({ status: 409 });
  }),
);

it(
  "calls only what was in a check checked, and what somebody wrote over neither sent nor out",
  inside(async () => {
    await save(mias(), "about", { about: "Written over." });
    await save(leos(), "about", { about: "What was sent." });
    await leos().askOwner(slug, fern);
    await send();
    await letIn();
    const [his, hers] = (await list()).filter(({ what }) => what === "about");
    expect(his).toMatchObject({ after: "What was sent.", checked: true, waits: false, okBy: { name: "mia" } });
    expect(hers).toMatchObject({ after: "Written over.", checked: false, waits: false, undone: false });
    expect(await db.gameChange.findUnique({ where: { id: hers!.id } })).toMatchObject({ outAt: null, okById: null });
    // Undone and let in, they are what players have.
    await undo(his!.id);
    expect((await list()).filter(({ waits }) => waits).map(({ isUndo }) => isUndo)).toEqual([true]);
    await db.gameEdit.deleteMany();
    await send();
    await letIn();
    expect((await list()).find(({ id }) => id === hers!.id)).toMatchObject({ checked: true, waits: false });
  }),
);

it(
  "leaves someone's name on a banner that waits when the colours are undone",
  inside(async () => {
    const key = `pictures/${(await row()).publicId}/${"a".repeat(16)}.png`,
      look = JSON.stringify({ set: 253, order: [1, 0, 2, 3], font: "bold" });
    await mias().saveLook(
      await ofMia(),
      new Request("https://ruken.test", {
        method: "POST",
        headers: { "content-length": String(look.length) },
        body: look,
      }),
      files,
    );
    // As a new banner from someone who can edit leaves it.
    await db.game.update({ where: { id }, data: { heldBannerKey: key } });
    await db.gameEdit.create({ data: { gameId: id, part: "page_look", byId: "leo", at: new Date() } });
    await undo((await list()).find(line => line.what === "page_look")!.id);
    expect((await row()).heldBannerKey).toBe(key);
    await expect(mias().mustLook(await ofMia())).rejects.toMatchObject({ status: 409 });
  }),
);

it(
  "can undo a change again once its undo was taken back before players got it",
  inside(async () => {
    await save(mias(), "about", { about: "Never out." });
    await save(leos(), "about", { about: "Out." });
    await leos().askOwner(slug, fern);
    await send();
    await letIn();
    const line = (await list()).find(({ what }) => what === "about")!;
    expect(await undo(line.id)).toEqual({ atOnce: false });
    await mias().takeBackHeld(slug, fern, "about");
    expect((await row()).about).toBe("Out.");
    expect((await list()).filter(({ what }) => what === "about")).toEqual([
      expect.objectContaining({ id: line.id, undone: false, undo: "check" }),
      expect.objectContaining({ after: "Never out." }),
    ]);
  }),
);

it(
  "never says that what a take-down threw away was checked",
  inside(async () => {
    await save(mias(), "about", { about: "Thrown away." });
    const { livePullId, changedAt } = await row();
    await applyDecision(
      id,
      { decision: "taken_down", state: "live", pullId: livePullId!, seen: changedAt, reason: "x" },
      clock,
    );
    await undoTakeDown(id, true);
    await save(mias(), "line", { oneLine: "Another line." });
    await send();
    await letIn();
    expect((await list()).find(({ what }) => what === "about")).toMatchObject({
      checked: false,
      undone: true,
      undo: null,
    });
  }),
);

it(
  "calls off a check when the news in it is undone",
  inside(async () => {
    const news = async () => updatesOf(await ofMia(), clock),
      had = new Set((await db.gameUpdate.findMany({ where: { gameId: id } })).map(post => post.id));
    await (await news()).save({ title: "Fog", body: "One.", tellFollowers: false });
    await send();
    await letIn();
    const post = (await db.gameUpdate.findMany({ where: { gameId: id } })).find(one => !had.has(one.id))!;
    clock.advance(1000);
    await (await news()).save({ title: "Fog", body: "Two.", tellFollowers: false }, post.id);
    await send();
    expect((await row()).pendingSince).not.toBeNull();
    await undo((await list()).find(({ what }) => what === "updates")!.id);
    expect(await row()).toMatchObject({ pendingSince: null, pendingPullId: null });
    expect(await db.gameUpdate.findUnique({ where: { id: post.id } })).toMatchObject({ body: "One.", heldBody: null });
  }),
);

it(
  "still calls an undo an undo when the line it undid is a year old and gone",
  inside(async () => {
    await save(mias(), "about", { about: "Then." });
    await send();
    await letIn();
    const line = (await list()).find(({ what }) => what === "about")!;
    clock.advance(200 * 86_400_000);
    await undo(line.id);
    await sweepHistory(new Date(clock.epochMs() + 170 * 86_400_000), HISTORY_DAYS);
    expect((await list()).map(({ isUndo, undo }) => ({ isUndo, undo }))).toEqual([{ isUndo: true, undo: null }]);
  }),
);

it(
  "starts a new line for a change made after a send",
  inside(async () => {
    await save(mias(), "about", { about: "Sent." });
    await send();
    await save(mias(), "about", { about: "After the send." });
    expect((await list()).filter(({ what }) => what === "about").map(({ after, okBy }) => [after, okBy])).toEqual([
      ["After the send.", null],
      ["Sent.", null],
    ]);
  }),
);

it(
  "refuses to undo to an 18+ rating that its maker's age wouldn't let them send",
  inside(async () => {
    const rated = (ageRating: string) => ({
      contentAnswers: {
        fighting: "none",
        scary: "none",
        language: "none",
        drugs: "none",
        nudity: "sex_or_nudity",
        gambling: "none",
        jokes: "none",
        lootBoxes: "none",
      },
      contentNote: null,
      ageRating,
      contentMarks: ["sex_or_nudity"],
    });
    await save(mias(), "about", { about: "In a check." });
    await send();
    const now = await row();
    const line = await db.gameChange.create({
      data: {
        gameId: id,
        what: "age_rating",
        byId: "mia",
        at: new Date(clock.epochMs()),
        outAt: new Date(clock.epochMs()),
        wasOut: true,
        before: rated("age_18"),
        after: {
          contentAnswers: now.contentAnswers,
          contentNote: now.contentNote,
          ageRating: now.ageRating,
          contentMarks: now.contentMarks,
        },
      },
    });
    await db.user.update({ where: { id: fern }, data: { adultOn: null } });
    await expect(undo(line.id)).rejects.toThrow(pickMakerWords("en").content.adult);
    await db.user.update({ where: { id: fern }, data: { adultOn: new Date("2020-01-01") } });
    expect((await row()).heldAgeRating).toBeNull();
  }),
);

/** An extra that players have, and its lines. */
async function hat(name: string) {
  const extras = async () => makingExtras(files, await ofMia(), clock),
    { id: extra } = await (await extras()).add({ name, says: "A hat.", kind: "keep", priceCents: 299 });
  const accept = async () => {
    const draft = await db.extraDraft.findFirstOrThrow({ where: { OR: [{ id: extra }, { extraId: extra }] } });
    await db.extraDraft.update({ where: { id: draft.id }, data: { version: { increment: 1 } } });
    await db.$transaction(tx => acceptExtra(tx as never, draft.id, new Date(clock.epochMs())));
  };
  await accept();
  return {
    accept,
    change: async (priceCents: number) => (await extras()).change({ id: extra }, { priceCents }),
    takeOut: async () => (await extras()).setOff({ id: extra }, true),
    takeBack: async () => (await extras()).remove({ id: extra }),
    lines: async () => (await list()).filter(({ subjectId }) => subjectId === extra),
  };
}
it(
  "takes back a price that waits, also when the extra was taken out of the store after it",
  inside(async () => {
    const one = await hat("Green hat");
    await one.change(499);
    await one.takeOut();
    await one.takeBack();
    expect((await one.lines()).map(({ waits, undone }) => [waits, undone])).toEqual([
      [false, false],
      [false, true],
      [false, false],
    ]);
  }),
);
it(
  "can undo a price again once its undo was taken back, also when the extra was taken out of the store after it",
  inside(async () => {
    const one = await hat("Red hat");
    await one.change(499);
    await one.change(399);
    await one.accept();
    const line = (await one.lines())[0]!;
    // As when somebody else had written over a price that players never had, so going back to it waits.
    await db.gameChange.update({ where: { id: line.id }, data: { wasOut: false } });
    await undo(line.id);
    await one.takeOut();
    await one.takeBack();
    expect((await one.lines()).find(({ id }) => id === line.id)).toMatchObject({ undone: false });
  }),
);

it(
  "writes down files that came without being sent: a new .zip, and newer ones from the same place",
  inside(async () => {
    const { slug: made } = await mias().createGame(fern, "Zip game"),
      land = async (pull: string, zip: string, sha = "a") =>
        gameFilesRepository().withPull({ ...(await ownGameOr404(mias(), made, fern)), send: false }, clock, store =>
          store.land(
            { id: pull, commitSha: sha.repeat(40), title: "t", fileCount: 1, totalBytes: 5 },
            [{ path: "index.html", bytes: 5, contentType: "text/html" }],
            { outsideHosts: [], unlistedHosts: [], flags: [], saidOffline: false },
            zip,
          ),
        );
    await land("pz1", "moss.zip");
    await land("pz2", "moss.zip", "b");
    // The same files again are no change.
    await land("pz3", "moss.zip", "b");
    const lines = (await list()).filter(({ what }) => what === "files");
    expect(lines.map(({ after }) => (after as { zipName?: string } | null)?.zipName ?? null)).toEqual([
      null,
      "moss.zip",
    ]);
  }),
);

const said = { sha: "", at: "" };
const run = () => {
  clock.advance(3_600_000);
  return sendFromGitHub(root, (async () => {}) as never, clock);
};
const answers = (more: object = {}) =>
  spyOn(githubAdapter, "githubOf").mockResolvedValue({
    ...fakeGitHub(),
    commitOf: async () => ({ ...said, title: "New" }),
    ...more,
  } as never);
async function newFiles(sha: string, who = "mia") {
  answers();
  await gameFilesRepository().remember(fern, [previewConnection]);
  await db.game.updateMany({ where: { makerUserId: fern, id: { not: id } }, data: { state: "draft" } });
  await db.game.update({ where: { id }, data: { repoFullName: sampleRepo, repoBranch: null, zipName: null } });
  await setGitHubSend(fern, who, new Date(clock.epochMs()));
  Object.assign(said, { sha: sha.repeat(40), at: new Date(clock.epochMs() + 1000).toISOString() });
}
const kept = async () => [await db.gitHubSend.count(), await db.gitHubSeen.count()];

it(
  "tries new files again when it was something else that stopped them",
  inside(async () => {
    await newFiles("1");
    await db.$executeRawUnsafe(`ALTER TABLE "MakerAgreement" DISABLE TRIGGER USER`);
    await db.$executeRaw`UPDATE "MakerAgreement" SET version = '3' WHERE "userId" = ${fern}`;
    await db.$executeRawUnsafe(`ALTER TABLE "MakerAgreement" ENABLE TRIGGER USER`);
    await run();
    expect((await row()).pendingSince).toBeNull();
    await mias().recordAgreement(fern);
    await run();
    expect((await row()).pendingSince).not.toBeNull();
  }),
);

it(
  "tries fixed files again when GitHub was down for them, whatever was wrong with the ones before",
  inside(async () => {
    await newFiles("5");
    await db.game.update({ where: { id }, data: { pullProblem: "An older version had no index.html." } });
    answers({ tarball: () => Promise.reject(new Error("503")) });
    await run();
    expect((await row()).pendingSince).toBeNull();
    answers();
    expect(await run()).toBe(1);
    expect((await row()).pendingSince).not.toBeNull();
  }),
);

it(
  "takes nothing along that someone changed while it asked GitHub",
  inside(async () => {
    await newFiles("7");
    answers({
      commitOf: async () => {
        if (!(await row()).heldAnswers) await save(leos(), "about", { about: "Leo's unread words." });
        return { ...said, title: "New" };
      },
    });
    await run();
    expect(await row()).toMatchObject({ pendingSince: null, heldAnswers: { about: "Leo's unread words." } });
  }),
);

it(
  "sends nothing once it is turned off, also while it is at work",
  inside(async () => {
    await newFiles("6");
    answers({
      commitOf: async () => {
        await setGitHubSend(fern, null, new Date(clock.epochMs()));
        return { ...said, title: "New" };
      },
    });
    await run();
    expect((await row()).pendingSince).toBeNull();
    expect(await kept()).toEqual([0, 0]);
  }),
);

it(
  "sends nothing for an Owner on hold, on their way out, or of a paused studio, and goes on after",
  inside(async () => {
    await newFiles("2");
    const from = () => ({
      kind: "days" as const,
      madeById: "x",
      reason: "scam" as const,
      fromAt: new Date(clock.epochMs() - 1000),
      until: new Date(clock.epochMs() + 30 * 86_400_000),
    });
    for (const userId of ["mia", fern]) {
      await db.accountHold.create({ data: { userId, ...from() } });
      expect(await run()).toBe(0);
      await db.accountHold.updateMany({
        where: { userId },
        data: { liftedAt: new Date(clock.epochMs()), liftedById: "x" },
      });
    }
    await db.user.update({ where: { id: "mia" }, data: { status: "pending_deletion" } });
    expect(await run()).toBe(0);
    await db.user.update({ where: { id: "mia" }, data: { status: "active" } });
    expect(await db.gitHubSend.count()).toBe(1);
    expect(await run()).toBe(1);
  }),
);

it(
  "forgets what it saw on GitHub when it is turned off: by itself, or as whoever turned it on leaves",
  inside(async () => {
    await newFiles("3");
    await run();
    expect(await kept()).toEqual([1, 1]);
    await db.game.update({ where: { id }, data: { pendingSince: null, pendingPullId: null } });
    await db.studioMember.updateMany({ where: { userId: "mia" }, data: { role: "numbers" } });
    await run();
    expect(await kept()).toEqual([0, 0]);
    await db.studioMember.updateMany({ where: { userId: "mia" }, data: { role: "owner" } });

    await db.studioMember.updateMany({ where: { userId: "leo" }, data: { role: "owner", edits: false } });
    await newFiles("4", "leo");
    await run();
    expect(await kept()).toEqual([1, 1]);
    await leaveStudio("leo", fern, null, clock);
    expect(await kept()).toEqual([0, 0]);
  }),
);
