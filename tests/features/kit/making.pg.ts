import { afterAll, beforeAll, expect, it } from "bun:test";
import { createGames, gamesRepository, ownGameOr404, type MakerGame } from "../../../src/features/games/games.ts";
import {
  ACHIEVEMENTS_MAX,
  COVERED_SINCE,
  listedAchievement,
  makingAchievements,
  makingSignals,
} from "../../../src/features/kit/kit.ts";
import { POST as studioState } from "../../../src/routes/api/make/[game]/achievements/[award=id]/state/+server.ts";
import { load as newPage } from "../../../src/routes/make/[game]/achievements/new/+page.server.ts";
import { load as stepPage } from "../../../src/routes/make/[game]/achievements/[award=id]/[step=awardstep]/+page.server.ts";
import { load as onePage } from "../../../src/routes/make/[game]/achievements/[award=id]/+page.server.ts";
import { load as kitPage } from "../../../src/routes/make/[game]/kit/+page.server.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { sendGame } from "../../support/send-game.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createUser } from "../accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
beforeAll(async () => {
  database = await startTestDatabase();
  await database.prisma.user.create({
    data: { id: "ruken-custodian", name: "Ruken", email: "custodian@example.test" },
  });
});
afterAll(async () => {
  await database?.stop();
});

const clock = new TestClock("2026-12-20T12:00:00Z"),
  at = new Date(clock.epochMs());
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
const inside = async (work: () => Promise<void>) => {
  await handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
};

let games = 0;
/** A new game of a new maker, and what they do to its achievements. Each has a name of its own, because a name gets only so many addresses. */
async function studio() {
  const userId = await createUser(database.prisma),
    service = createGames(gamesRepository(), clock);
  const { slug } = await service.createGame(userId, `Coin Cave ${++games}`);
  // What the table asks of a game that was sent once, so one test can take it down.
  await database.prisma.game.update({
    where: { slug },
    data: { oneLine: "Dig.", playsOn: "computer_only", repoFullName: "maker/cave", ageRating: "age_3" },
  });
  const owner = await ownGameOr404(service, slug, userId);
  return { owner, making: makingAchievements(owner, { open: true, clock }) };
}
const PLAYERS_SEE = { title: "Coin keeper", description: "Finish a level with every coin.", hidden: false };
const SHOWN = { name: PLAYERS_SEE.title, how: PLAYERS_SEE.description, secret: false };
/** An achievement a person at Ruken accepted. */
const accepted = ({ id: gameId }: MakerGame, code: string, data: { retired?: boolean } = {}) =>
  database.prisma.gameAchievement.create({ data: { ...PLAYERS_SEE, gameId, code, position: 0, ...data } });
const drafts = (owner: MakerGame) => database.prisma.achievementDraft.findMany({ where: { gameId: owner.id } });
/** One that was sent, or came back, for a test about something else. */
const sent = (id: string, state: "waiting" | "sent_back" = "waiting") =>
  database.prisma.achievementDraft.update({ where: { id }, data: { state, version: 1, sentAt: at } });
const used = { status: 409, message: "Your game already uses that code. Pick another name or code." };

it("saves an achievement answer by answer, with a code from its name until it was sent", () =>
  inside(async () => {
    const { owner, making } = await studio();
    const { id, ...first } = await making.add({ name: "  Coin   keeper " });
    expect(first).toEqual({
      code: "coin-keeper",
      codeFixed: false,
      name: "Coin keeper",
      how: null,
      secret: false,
      state: "draft",
      words: "Not finished",
      percent: null,
      change: null,
      ask: null,
    });
    expect(
      await making.change(
        { code: "coin-keeper" },
        { name: "Gold keeper", how: "Finish a level\nwith every coin.", secret: true },
      ),
    ).toMatchObject({ id, code: "gold-keeper", name: "Gold keeper", how: SHOWN.how, secret: true });
    // Sent once, its code is fixed. Changing what waits takes it back.
    for (const state of ["waiting", "sent_back"] as const) {
      await sent(id, state);
      expect(await making.change({ id }, { name: `Silver ${state}` })).toMatchObject({
        code: "gold-keeper",
        codeFixed: true,
        name: `Silver ${state}`,
        state: "draft",
      });
    }
    await expect(making.change({ id }, { code: "silver-keeper" })).rejects.toMatchObject({
      status: 409,
      message: "Its code can't change after you send it for a check, because your game may use it.",
    });
    expect(await drafts(owner)).toMatchObject([{ id, version: 1, code: "gold-keeper" }]);
    await making.remove({ id });
    expect(await making.list()).toEqual([]);
  }));

it("refuses an answer Ruken didn't ask for, in words that say what to do", () =>
  inside(async () => {
    const { making } = await studio(),
      name = "Give it a name of 1 to 40 letters.",
      how = "Say how to earn it, in up to 80 letters.";
    for (const [input, message] of [
      [{}, name],
      [{ how: "Win." }, name],
      [{ name: "Win", version: 9 }, "That didn't work. Try again."],
      [{ name: " " }, name],
      [{ name: "a".repeat(41) }, name],
      [{ name: "Win", how: " " }, how],
      [{ name: "Win", how: "a".repeat(81) }, how],
      // A terminal's escape and half a letter.
      ...["\u001b[31m", "\ud83d"].flatMap(
        bad =>
          [
            [{ name: "Win" + bad }, name],
            [{ name: "Win", how: bad + "Win" }, how],
          ] as const,
      ),
      ...["yes", 1, null].map(
        secret => [{ name: "Win", secret }, "Is it a secret until a player earns it? Say yes or no."] as const,
      ),
      ...["", "Win", "a--b", "a_b", "a".repeat(41), 7, null].map(
        code => [{ name: "Win", code }, "A code has small letters, numbers and dashes, up to 40."] as const,
      ),
      [
        { name: "カエル" },
        "This name has no letter from A to Z and no number to make a code from. Give it a code yourself, like frog-island.",
      ],
    ] as const)
      await expect(making.add(input), JSON.stringify(input)).rejects.toMatchObject({ status: 400, message });
    expect(await making.list()).toEqual([]);
    await making.add({ name: "Win" });
    await expect(making.change({ code: "win" }, {})).rejects.toMatchObject({
      status: 400,
      message: "That didn't work. Try again.",
    });
  }));

it("takes a code from its maker, which stays when the name changes", () =>
  inside(async () => {
    const { making } = await studio();
    expect(await making.add({ name: "カエル", code: "kaeru" })).toMatchObject({ code: "kaeru", name: "カエル" });
    expect(await making.change({ code: "kaeru" }, { name: "Frog friend" })).toMatchObject({
      code: "kaeru",
      name: "Frog friend",
    });
    expect(await making.change({ code: "kaeru" }, { code: "frog-friend" })).toMatchObject({ code: "frog-friend" });
    // It is the one its name makes now, so it follows the name again.
    expect(await making.change({ code: "frog-friend" }, { name: "Toad friend" })).toMatchObject({
      code: "toad-friend",
    });
  }));

it("gives a code to one achievement of a game, whether a draft, one that is out or a retired one has it", () =>
  inside(async () => {
    const { owner, making } = await studio();
    await accepted(owner, "coin-keeper");
    await accepted(owner, "first-coin", { retired: true });
    // Two at once: the second waits for the first, then finds its code.
    const both = await Promise.allSettled([making.add({ name: "Deep dig" }), making.add({ name: "deep dig" })]);
    expect(both.flatMap(one => (one.status === "rejected" ? [(one.reason as Error).message] : []))).toEqual([
      used.message,
    ]);
    await making.add({ name: "Lamp out" });
    for (const code of ["coin-keeper", "first-coin", "deep-dig"]) {
      const name = code.replace("-", " ");
      await expect(making.add({ name }), code).rejects.toMatchObject(used);
      await expect(making.add({ name: "New", code }), code).rejects.toMatchObject(used);
      await expect(making.change({ code: "lamp-out" }, { name }), code).rejects.toMatchObject(used);
      await expect(making.change({ code: "lamp-out" }, { code }), code).rejects.toMatchObject(used);
    }
    expect((await drafts(owner)).map(({ code }) => code).sort()).toEqual(["deep-dig", "lamp-out"]);
    // Another game may use the same codes.
    expect(await (await studio()).making.add({ name: "Coin keeper" })).toMatchObject({ code: "coin-keeper" });
  }));

it("holds 100 at once: live, waiting and unfinished ones count, and retired ones don't", () =>
  inside(async () => {
    const { owner, making } = await studio(),
      { id } = await accepted(owner, "coin-keeper"),
      full = { status: 400, message: "A game can have 100 achievements. Retired ones don't count." };
    await accepted(owner, "first-coin", { retired: true });
    await sent((await making.add({ name: "Deep dig", how: "Dig." })).id);
    await database.prisma.achievementDraft.createMany({
      data: Array.from({ length: ACHIEVEMENTS_MAX - 3 }, (_, n) => ({
        gameId: owner.id,
        code: `level-${n}`,
        title: `Level ${n}`,
      })),
    });
    // One place is left, and their terminal and an AI tool ask for it at once.
    const both = await Promise.allSettled([making.add({ name: "Last" }), making.add({ name: "One more" })]);
    expect(both.flatMap(one => (one.status === "rejected" ? [(one.reason as Error).message] : []))).toEqual([
      full.message,
    ]);
    expect(await making.list()).toHaveLength(ACHIEVEMENTS_MAX + 1);
    // A change takes no room, and a retired one makes some.
    await making.change({ id }, { secret: true });
    await expect(making.add({ name: "Too many" })).rejects.toMatchObject(full);
    await making.retire({ id });
    await making.add({ name: "Room again" });
    await expect(making.add({ name: "Too many" })).rejects.toMatchObject(full);
  }));

it("changes one that is out beside it, and nothing players see", () =>
  inside(async () => {
    const { owner, making } = await studio(),
      before = await accepted(owner, "coin-keeper"),
      where = { id: before.id };
    expect(await making.change({ code: "coin-keeper" }, { name: "Gold keeper", secret: true })).toEqual({
      ...SHOWN,
      id: before.id,
      code: "coin-keeper",
      codeFixed: true,
      state: "live",
      words: "Live",
      percent: null,
      ask: null,
      change: { name: "Gold keeper", how: SHOWN.how, secret: true, state: "draft", words: "Not finished", ask: null },
    });
    await making.change(where, { how: "Finish two levels with every coin." });
    expect(await drafts(owner)).toMatchObject([
      {
        achievementId: before.id,
        code: "coin-keeper",
        version: 0,
        title: "Gold keeper",
        description: "Finish two levels with every coin.",
        hidden: true,
      },
    ]);
    await expect(making.change(where, { code: "gold-keeper" })).rejects.toMatchObject({ status: 409 });
    expect(await database.prisma.gameAchievement.findUnique({ where })).toEqual(before);
    await making.remove({ code: "coin-keeper" });
    expect(await making.list()).toMatchObject([{ id: before.id, change: null }]);
    const kept = {
      status: 409,
      message: "There's no change to delete. An achievement that was out can't be deleted, only retired.",
    };
    await expect(making.remove({ code: "coin-keeper" })).rejects.toMatchObject(kept);
    await expect(making.remove({ code: "nothing" })).rejects.toMatchObject({ status: 404 });
    expect(await database.prisma.gameAchievement.findUnique({ where })).toEqual(before);
  }));

it("sends a whole one once its game was sent, one time however often it is asked, and takes it back when it changes", () =>
  inside(async () => {
    const { owner } = await studio(),
      today = new TestClock("2026-12-20T12:00:00Z"),
      making = makingAchievements(owner, { open: true, clock: today });
    const { id } = await making.add({ name: "Coin keeper" }),
      send = () => making.send({ code: "coin-keeper" });
    await expect(send()).rejects.toMatchObject({ status: 400, message: "Answer every question first." });
    await making.change({ id }, { how: SHOWN.how });
    // Never sent, and sent back: neither has a version to play.
    const notSent = { status: 409, message: "Send your game for a check first." };
    await expect(send()).rejects.toMatchObject(notSent);
    await database.prisma.game.update({ where: { id: owner.id }, data: { state: "sent_back" } });
    await expect(send()).rejects.toMatchObject(notSent);
    // Sent, but its files weren't copied.
    await sendGame(database.prisma, owner.id, at, { pullProblem: "Add your game's files first." });
    await expect(send()).rejects.toMatchObject(notSent);
    expect(await drafts(owner)).toMatchObject([{ state: "draft", version: 0, sentAt: null }]);

    await database.prisma.game.update({ where: { id: owner.id }, data: { pullProblem: null } });
    expect(await Promise.all([send(), send()])).toMatchObject(
      [1, 2].map(() => ({ id, state: "waiting", words: "Waiting for a check" })),
    );
    today.advance({ minutes: 5 });
    await send();
    expect(await drafts(owner)).toMatchObject([{ state: "waiting", version: 1, sentAt: at }]);
    expect(await making.change({ id }, { secret: true })).toMatchObject({
      code: "coin-keeper",
      state: "draft",
      words: "Not finished",
    });
    await send();
    expect(await drafts(owner)).toMatchObject([{ state: "waiting", version: 2, sentAt: new Date(today.epochMs()) }]);
    // Sent back, it can go again as it is.
    await database.prisma.achievementDraft.update({ where: { id }, data: { state: "sent_back" } });
    expect(await send()).toMatchObject({ state: "waiting" });
    expect(await drafts(owner)).toMatchObject([{ version: 3 }]);
  }));

it("sends none until Ruken keeps what players earn, and leaves what its maker made as it is", () =>
  inside(async () => {
    const { owner, making } = await studio(),
      closed = makingAchievements(owner, { clock });
    await making.add({ name: "Coin keeper", how: PLAYERS_SEE.description });
    await sendGame(database.prisma, owner.id, at);
    const before = await drafts(owner);
    await expect(closed.send({ code: "coin-keeper" })).rejects.toMatchObject({
      status: 409,
      message: "You can't send achievements for a check yet. What you made is saved.",
    });
    expect(await drafts(owner)).toEqual(before);
    // The rest works meanwhile.
    await closed.change({ code: "coin-keeper" }, { secret: true });
    expect(await making.send({ code: "coin-keeper" })).toMatchObject({ secret: true, state: "waiting" });
  }));

it("has no screen for one in Studio, and sends none from it, while production keeps nothing that players earn", () =>
  inside(async () => {
    const { owner, making } = await studio(),
      { id } = await making.add({ name: "Coin keeper", how: SHOWN.how }),
      before = await drafts(owner);
    await sendGame(database.prisma, owner.id, at);
    const url = new URL(`https://ruken.test/make/${owner.slug}/achievements`);
    const asked = (production: boolean, body?: object) =>
      ({
        url,
        params: { game: owner.slug, award: id, step: "how" },
        setHeaders() {},
        locals: { viewer: { userId: owner.makerUserId }, root: { auth: { production } } },
        request: new Request(url, {
          method: "POST",
          headers: { origin: url.origin },
          body: JSON.stringify(body ?? {}),
        }),
      }) as never;
    const pages = [newPage, stepPage, onePage].map(load => async (production: boolean) => load(asked(production)));
    const send = async (production: boolean) =>
      studioState(asked(production, { action: "send", shown: { ...SHOWN, code: "coin-keeper" } }));
    if (COVERED_SINCE === null) {
      for (const load of pages) await expect(load(true)).rejects.toMatchObject({ status: 404 });
      const answer = await send(true);
      expect([answer.status, await answer.json()]).toEqual([
        409,
        { problem: "You can't send achievements for a check yet. What you made is saved." },
      ]);
      expect(await drafts(owner)).toEqual(before);
    }
    // A preview is open. One that was never sent goes on from its last question.
    expect(await pages[0]!(false)).toMatchObject({ slug: owner.slug });
    expect(await pages[1]!(false)).toMatchObject({
      award: { id, codeFixed: false, why: null },
      step: "how",
      onechange: false,
    });
    await expect(pages[2]!(false)).rejects.toMatchObject({
      status: 303,
      location: `/make/${owner.slug}/achievements/${id}/secret`,
    });
    expect(await (await send(false)).json()).toMatchObject({ id, state: "waiting" });
    expect(await pages[2]!(false)).toMatchObject({ award: { id, state: "waiting" }, off: false, inbox: false });
    // A game its maker took off can only be read, one that was never sent too.
    await making.add({ name: "Deep dig" });
    await database.prisma.game.update({ where: { id: owner.id }, data: { state: "taken_off" } });
    await expect(pages[0]!(false)).rejects.toMatchObject({ status: 303, location: `/make/${owner.slug}/achievements` });
    await expect(pages[1]!(false)).rejects.toMatchObject({
      status: 303,
      location: `/make/${owner.slug}/achievements/${id}`,
    });
    expect(await pages[2]!(false)).toMatchObject({ award: { id }, off: true });
  }));

it("reads for the kit page what a game has, and no achievement, stat or event while production keeps none", () =>
  inside(async () => {
    const { owner, making } = await studio();
    await accepted(owner, "coin-keeper");
    await making.add({ name: "Deep dig" });
    const signals = makingSignals(owner, true),
      best = await signals.add({ kind: "stat", name: "Best time", lowerIsBetter: true });
    const done = await signals.stop({ id: (await signals.add({ kind: "event", name: "Level 3 done" })).id });
    const load = (production: boolean) =>
      kitPage({
        url: new URL(`https://ruken.test/make/${owner.slug}/kit?achievements`),
        params: { game: owner.slug },
        setHeaders() {},
        locals: { viewer: { userId: owner.makerUserId }, root: { auth: { production }, files: {} } },
        request: new Request("https://ruken.test"),
      } as never);
    expect(await load(false)).toMatchObject({
      awards: true,
      kit: {
        achievements: 1,
        signals: [best, done],
        extras: 0,
        closed: null,
        codes: { earn: "coin-keeper", stat: "best-time", event: undefined },
      },
    });
    if (COVERED_SINCE === null)
      expect(await load(true)).toMatchObject({
        awards: false,
        kit: {
          achievements: null,
          signals: null,
          extras: 0,
          closed: "notOpen",
          codes: { earn: undefined, stat: undefined },
        },
      });
  }));

it("sends only what Studio's page showed, and nothing while the game is off Ruken", () =>
  inside(async () => {
    const { owner, making } = await studio(),
      { id } = await making.add({ name: "Coin keeper", how: SHOWN.how });
    await sendGame(database.prisma, owner.id, at);
    const seen = { ...SHOWN, code: "coin-keeper" },
      before = await drafts(owner),
      changed = { status: 409, message: "This changed while you were here. Load the page again." };
    for (const old of [null, {}, { ...seen, how: "Win." }, { ...seen, secret: true }, { ...seen, code: "coin" }])
      await expect(making.send({ id }, old)).rejects.toMatchObject(changed);
    await database.prisma.game.update({ where: { id: owner.id }, data: { state: "taken_off" } });
    await expect(making.send({ id }, seen)).rejects.toMatchObject({
      status: 409,
      message: "Your game is off Ruken, so nobody can check this. Put the game back first.",
    });
    expect(await drafts(owner)).toEqual(before);
    await database.prisma.game.update({ where: { id: owner.id }, data: { state: "waiting" } });
    expect(await making.send({ id }, seen)).toMatchObject({ state: "waiting" });
  }));

it("sends the change beside one that is out, and nothing when there is none", () =>
  inside(async () => {
    const { owner, making } = await studio(),
      before = await accepted(owner, "coin-keeper"),
      send = () => making.send({ code: "coin-keeper" });
    await accepted(owner, "first-coin", { retired: true });
    await sendGame(database.prisma, owner.id, at);
    await expect(send()).rejects.toMatchObject({ status: 409, message: "There's no change to send. Change it first." });
    await expect(making.send({ code: "first-coin" })).rejects.toMatchObject({
      status: 409,
      message: "This one is retired, so it can't change.",
    });
    await expect(making.send({ code: "nothing" })).rejects.toMatchObject({ status: 404 });
    await making.change({ id: before.id }, { secret: true });
    expect(await send()).toMatchObject({
      ...SHOWN,
      id: before.id,
      state: "live",
      change: { secret: true, state: "waiting", words: "Waiting for a check" },
    });
    expect(await database.prisma.gameAchievement.findUnique({ where: { id: before.id } })).toEqual(before);
  }));

it("saves only what differs from what is there, and nothing when all of it is the same", () =>
  inside(async () => {
    const { owner, making } = await studio(),
      { id } = await making.add({ name: SHOWN.name, how: SHOWN.how });
    await sent(id);
    const before = await drafts(owner);
    // The same words with other white space are the same, too.
    for (const same of [
      SHOWN,
      { name: "  Coin \n keeper " },
      { how: " Finish a level with  every coin. " },
      { secret: false },
      { code: "coin-keeper" },
    ])
      expect(await making.change({ id }, same), JSON.stringify(same)).toMatchObject({ id, state: "waiting" });
    expect(await drafts(owner)).toEqual(before);
    expect(await making.change({ id }, { ...SHOWN, secret: true })).toMatchObject({
      ...SHOWN,
      secret: true,
      state: "draft",
    });
    // One that is out gets no change beside it that changes nothing. A change that waits goes on waiting, by what it says itself.
    const { id: out } = await accepted(owner, "deep-dig");
    expect(await making.change({ id: out }, SHOWN)).toMatchObject({ id: out, change: null });
    expect(await making.change({ id: out }, { ...SHOWN, name: "Deep dig" })).toMatchObject({
      change: { name: "Deep dig", how: SHOWN.how },
    });
    await sent((await drafts(owner)).find(({ achievementId }) => achievementId === out)!.id);
    expect(await making.change({ id: out }, { name: "Deep dig" })).toMatchObject({ change: { state: "waiting" } });
    // Put back to what players have, it is no change any more, so nothing is left to send.
    expect(await making.change({ id: out }, { name: SHOWN.name })).toMatchObject({ ...SHOWN, id: out, change: null });
    expect((await drafts(owner)).filter(({ achievementId }) => achievementId === out)).toEqual([]);
  }));

it("retires one for good: whoever has it keeps it, nobody new can earn it, and a change beside it goes", () =>
  inside(async () => {
    const { owner, making } = await studio(),
      { id } = await accepted(owner, "coin-keeper"),
      other = await accepted(owner, "deep-dig");
    await database.prisma.playerAchievement.create({
      data: { achievementId: id, userId: await createUser(database.prisma), earnedAt: at },
    });
    const earned = () => database.prisma.playerAchievement.findMany({ where: { achievementId: id } }),
      before = await earned();
    await making.change({ id }, { name: "Gold keeper" });
    await sent((await drafts(owner))[0]!.id);
    expect(await listedAchievement(owner.id, "coin-keeper")).toMatchObject({ id });

    // Twice does no more than once.
    for (let n = 0; n < 2; n++)
      expect(await making.retire({ code: "coin-keeper" })).toMatchObject({
        ...SHOWN,
        id,
        state: "retired",
        words: "Retired",
        change: null,
      });
    expect(await earned()).toEqual(before);
    expect(before).toHaveLength(1);
    expect(await drafts(owner)).toEqual([]);
    expect(await listedAchievement(owner.id, "coin-keeper")).toBeNull();
    await expect(making.change({ id }, { name: "Back again" })).rejects.toMatchObject({
      status: 409,
      message: "This one is retired, so it can't change.",
    });
    expect(await database.prisma.gameAchievement.findUnique({ where: { id: other.id } })).toEqual(other);
    // One that was never out is deleted, not retired.
    await making.add({ name: "Lamp out" });
    await expect(making.retire({ code: "lamp-out" })).rejects.toMatchObject({
      status: 409,
      message: "Nobody can earn this one yet, so delete it instead.",
    });
    await expect(making.retire({ code: "nothing" })).rejects.toMatchObject({ status: 404 });
  }));

it(
  "says how many of its players have one from the 50th player on, once ten have it, and saves nothing when they can't be counted",
  () =>
    inside(async () => {
      const {
          owner: { id: gameId },
          owner,
          making,
        } = await studio(),
        { id: achievementId } = await accepted(owner, "coin-keeper");
      const pull = await database.prisma.gamePull.create({
        data: {
          id: crypto.randomUUID(),
          gameId,
          commitSha: "a".repeat(40),
          fileCount: 1,
          totalBytes: 10n,
          connectHosts: [],
          pulledAt: at,
        },
      });
      async function plays() {
        const userId = await createUser(database.prisma),
          id = crypto.randomUUID(),
          passId = id.replaceAll("-", "").slice(0, 22),
          theirs = { userId, gameId, pullId: pull.id };
        await database.prisma.playPass.create({
          data: { ...theirs, id: passId, madeAt: at, expiresAt: new Date(+at + 3_600_000) },
        });
        await database.prisma.playSession.create({
          data: { ...theirs, id, passId, basis: "member", startedAt: at, tokenHash: "a".repeat(64) },
        });
        return userId;
      }
      const earn = (ids: string[]) =>
        database.prisma.playerAchievement.createMany({
          data: ids.map(userId => ({ achievementId, userId, earnedAt: at })),
        });
      const players: string[] = [];
      while (players.length < 49) players.push(await plays());
      await earn(players.slice(0, 9));
      expect(await making.list()).toMatchObject([{ percent: null }]);
      await plays();
      expect(await making.list()).toMatchObject([{ percent: "few" }]);
      await earn(players.slice(9, 10));
      expect(await making.list()).toMatchObject([{ percent: 20 }]);
      expect(await making.change({ code: "coin-keeper" }, { secret: true })).toMatchObject({ percent: 20 });
      await making.remove({ code: "coin-keeper" });

      await database.prisma.$executeRawUnsafe('ALTER TABLE "PlaySession" RENAME TO "PlaySessionAway"');
      try {
        for (const work of [
          () => making.add({ name: "Deep dig" }),
          () => making.change({ code: "coin-keeper" }, { secret: true }),
          () => making.retire({ code: "coin-keeper" }),
        ])
          await expect(work()).rejects.toThrow();
      } finally {
        await database.prisma.$executeRawUnsafe('ALTER TABLE "PlaySessionAway" RENAME TO "PlaySession"');
      }
      expect(await making.list()).toMatchObject([{ code: "coin-keeper", state: "live", change: null }]);
    }),
  30_000,
);

it("answers 404 for another maker's game, and changes nothing of one Ruken took down or holds", () =>
  inside(async () => {
    const { owner, making } = await studio(),
      other = await studio(),
      before = await accepted(owner, "coin-keeper"),
      { id } = before;
    const tries = (one: typeof making) => [
      () => one.add({ name: "Win" }),
      () => one.change({ id }, { name: "Win" }),
      () => one.remove({ id }),
      () => one.retire({ id }),
      () => one.send({ id }),
    ];
    // Someone else's own game doesn't have this one. The game itself, asked for by someone else, isn't there.
    for (const work of tries(other.making).slice(1)) await expect(work()).rejects.toMatchObject({ status: 404 });
    for (const work of tries(
      makingAchievements({ ...owner, makerUserId: other.owner.makerUserId }, { open: true, clock }),
    ))
      await expect(work()).rejects.toMatchObject({ status: 404 });
    const where = { id: owner.id };
    await database.prisma.game.update({ where, data: { state: "taken_down" } });
    for (const work of tries(making))
      await expect(work()).rejects.toMatchObject({ message: "That can't be changed right now." });
    await database.prisma.game.update({ where, data: { state: "draft", makerUserId: "ruken-custodian" } });
    for (const work of [
      ...tries(making),
      ...tries(makingAchievements({ ...owner, makerUserId: "ruken-custodian" }, { open: true, clock })),
    ])
      await expect(work()).rejects.toMatchObject({ status: 404 });
    expect(await drafts(owner)).toEqual([]);
    expect(await database.prisma.gameAchievement.findUnique({ where: { id } })).toEqual(before);
  }));
