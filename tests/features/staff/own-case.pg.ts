import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import type { Decider } from "../../../src/features/actions/actions.ts";
import { createChecks } from "../../../src/features/checks/checks.ts";
import { decide as decideHelp } from "../../../src/features/gethelp/gethelp.ts";
import { moderateReview, readDecision, reviewRepository } from "../../../src/features/reviews/reviews.ts";
import { moderatePost, talkRepository } from "../../../src/features/talks/talks.ts";
import { may, rolesOf, type Power, type StaffJob, type Tick } from "../../../src/features/staff/jobs.ts";
import { TAKES_DOWN, pressOf } from "../../../src/features/staff/rooms/record.ts";
import { aloneWith } from "../../../src/features/staff/repository.ts";
import type { ReportQueue } from "../../../src/features/staff/views.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { seed } from "../../../scripts/seed-preview.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { drives } from "./presses/d.drives.ts";
import { drives as pages } from "./presses/e.drives.ts";
import type { Whose } from "./presses/drive.ts";

// Who else could decide a case of someone's own, and when that is asked (staff spec, section 2.4).
setDefaultTimeout(60_000);
const me = "mine",
  other = "other",
  third = "third",
  player = "seed-member-one",
  origin = "https://example.test";
const root = {
  files: new MemoryFileStore(),
  looks: { postLockSince: null },
  play: { siteOrigin: origin, gameAddressPattern: "https://{name}.games.test", pathHost: "", passSecret: "example" },
  ai: { decisions: createOffDecisions(), writer: createOffWriter() },
};
let database: TestDatabase, db: TestDatabase["prisma"];
async function inside<T>(work: () => T | Promise<T>): Promise<T> {
  let answer: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer!;
}
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await db.staffMember.updateMany({ data: { endedAt: new Date() } });
  // The drives read a reported game as `jobchecker`, who is not on staff here.
  for (const id of [me, other, third, "jobchecker"])
    await db.user.create({ data: { id, name: id, email: id + "@example.test" } });
  await atWork(db, me, "owner");
  for (const [userId, job] of [
    [me, "owner"],
    [other, "checker"],
    ["jobchecker", "checker"],
  ] as const)
    await db.staffAssignment.createMany({ data: rolesOf(job).map(role => ({ userId, role: role as never })) });
});
afterAll(async () => {
  await database?.stop();
});

const at = () => new Date();
/** Puts the other person on staff, in place of what they were, and beside nobody but the Owner. */
async function hire(job: StaffJob, ticks: Tick[] = [], gone: { pausedAt?: Date; endedAt?: Date } = {}) {
  await db.staffMember.deleteMany({ where: { userId: third } });
  await atWork(db, other, job, ticks);
  await db.staffMember.update({ where: { userId: other }, data: gone });
}
const hireThird = () =>
  db.staffMember.create({ data: { userId: third, job: "checker", addedAt: at(), addedById: me } });
const drive = (press: string, action: string) =>
  drives.find(one => one.press.includes(press) && one.action === action)!;

it("counts anyone active on staff with the power of the press, by job or by tick, and nobody else", async () => {
  const count = (power: Power) => inside(() => aloneWith([power], { writer: me, reporters: [] }));
  expect(await count("to_check")).toBe(true);
  for (const [job, ticks, power, alone] of [
    ["checker", [], "to_check", false],
    ["checker", [], "reports", false],
    ["lead", [], "to_check", false],
    ["help", [], "to_check", true],
    ["money", [], "reports", true],
    ["read_only", ["record"], "reports", true],
    ["help", ["to_check"], "to_check", false],
    ["help", ["to_check"], "reports", true],
    ["money", ["safety"], "reports", false],
  ] as [StaffJob, Tick[], Power, boolean][]) {
    await hire(job, ticks);
    expect(may(job, ticks, power)).toBe(!alone);
    expect(await count(power), job + " " + ticks + " " + power).toBe(alone);
  }
  for (const gone of [{ pausedAt: at() }, { endedAt: at() }]) {
    await hire("checker", [], gone);
    expect(await count("to_check")).toBe(true);
  }
  // Nor can someone whose account is closed.
  await hire("checker");
  await db.user.update({ where: { id: other }, data: { status: "pending_deletion" } });
  const alone = await count("to_check");
  await db.user.update({ where: { id: other }, data: { status: "active" } });
  expect([alone, await count("to_check")]).toEqual([true, false]);
});

type Who = { userId: string; job: StaffJob };
const owner: Who = { userId: me, job: "owner" },
  checker: Who = { userId: other, job: "checker" };
const signedIn = (who: Who) => ({
  root,
  viewer: { userId: who.userId, ageBand: "adult" },
  staff: { ...who, sessionId: who.userId + "-staff", ticks: [], firstWeek: false, solo: true },
});
/** Sends a press as the Owner, or as someone else. Either is `solo` in `locals.staff` the whole time. */
async function asOwner(press: string, params: object, body: object, who = owner) {
  const route = await import(`../../../src/routes${press.split(" ")[1]}/+server.ts`),
    url = new URL(origin);
  const request = new Request(url, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
  });
  return databasePerRequest(
    () => db,
    () => {},
  )({ event: {} as never, resolve: () => route.POST({ request, url, params, locals: signedIn(who) }) });
}
/** What the page of a game shows, in the games room or in Reports. */
async function gamePage(room: "games" | "reports", params: object, who = owner) {
  const { load } = await import(`../../../src/routes/staff/${room}/[slug]/+page.server.ts`);
  return (
    (await inside(() => load({ params, url: new URL(origin), locals: signedIn(who) }))) as { view: { version: string } }
  ).view;
}
/** Whose case the reports queue says a thing is. */
async function inQueue(id: string, who: Who) {
  const { load } = await import("../../../src/routes/staff/reports/+page.server.ts");
  const { view } = (await inside(() => load({ params: {}, url: new URL(origin), locals: signedIn(who) } as never))) as {
    view: ReportQueue;
  };
  return view.rows.filter(row => row.id === id).map(({ own }) => own);
}
/** The lines about it, but not that somebody played it. */
const linesOn = (id: string) =>
  db.staffRecord.findMany({
    where: { subjectId: id, action: { not: "game.look" } },
    orderBy: [{ at: "asc" }, { id: "asc" }],
    select: { action: true, actorId: true, doneAlone: true },
  });

it("does not let an Owner with an active Checker let in their own game", async () => {
  const { make, press } = drive("/games/", "game.let_in"),
    { params, body, subject } = await make(db, { writer: me });
  await hire("checker");
  expect((await asOwner(press, params, body)).status).toBe(404);
  await hire("help");
  expect((await asOwner(press, params, body)).status).toBe(200);
  expect(
    await db.staffRecord.findMany({
      where: { subjectId: subject!.id, action: { not: "game.look" } },
      select: { action: true, doneAlone: true },
    }),
  ).toEqual([{ action: "game.let_in", doneAlone: true }]);
});

it("lets someone who reported a game let it in, and hides only Take it down", async () => {
  await hire("checker");
  const { make, press } = drive("/games/", "game.let_in"),
    { params, body, subject } = await make(db, { reporter: me });
  // A live game with something new waiting can be let in, sent back or taken down.
  await db.game.update({
    where: { id: subject!.id },
    data: { state: "live", livePullId: (await db.gamePull.findFirstOrThrow({ where: { gameId: subject!.id } })).id },
  });
  const page = () => gamePage("games", params);
  expect(await page()).toMatchObject({ own: null, rest: "down_reported", waiting: true, canRemove: false });
  const { version } = await page();
  expect((await asOwner(press, params, { do: "take-down", version, reason: "Copied." })).status).toBe(404);
  expect((await asOwner(press, params, { ...body, version })).status).toBe(200);
  await hire("help");
  expect(await page()).toMatchObject({ own: null, rest: null, canRemove: true });
});

it("says what was decided on a game, by whom and when, once nothing about it waits", async () => {
  await hire("checker");
  const { make, press } = drive("/games/", "game.let_in"),
    { params, body, subject } = await make(db, {}),
    page = () => gamePage("games", params);
  expect(await page()).toMatchObject({ waiting: true, decision: null });
  expect((await asOwner(press, params, body)).status).toBe(200);
  const { goesOutOn } = await db.gameReview.findFirstOrThrow({ where: { gameId: subject!.id } }),
    line = await db.staffRecord.findFirstOrThrow({ where: { subjectId: subject!.id, action: "game.let_in" } });
  const name = (await db.user.findUniqueOrThrow({ where: { id: me } })).name;
  expect(await page()).toMatchObject({
    waiting: false,
    canRemove: false,
    decision: {
      did: "gameIn",
      by: { actor: "person", actorName: name },
      at: line.at.toISOString(),
      day: goesOutOn!.toISOString().slice(0, 10),
    },
  });
  // An old take-down says nothing about a game that is up again.
  const row = {
      actor: "person",
      actorId: other,
      job: "checker",
      room: "games",
      subjectKind: "game",
      subjectId: subject!.id,
    } as const,
    later = (minutes: number) => new Date(line.at.getTime() + minutes * 60_000);
  await db.staffRecord.create({ data: { ...row, action: "game.take_down", at: later(1) } });
  await db.game.update({
    where: { id: subject!.id },
    data: {
      state: "live",
      pendingSince: null,
      livePullId: (await db.gamePull.findFirstOrThrow({ where: { gameId: subject!.id } })).id,
    },
  });
  expect(await page()).toMatchObject({ decision: { did: "gameIn", day: null } });
  await db.game.update({ where: { id: subject!.id }, data: { state: "taken_off" } });
  expect(await page()).toMatchObject({ decision: { did: "tookDown", at: later(1).toISOString() } });
});

it("lets nobody decide a game whose newest files didn't copy, and says why", async () => {
  await hire("help");
  const { make, press } = drive("/games/", "game.let_in"),
    { params, body, subject } = await make(db, {}),
    page = () => gamePage("games", params);
  const copied = (pullProblem: string | null, state: "waiting" | "live" = "waiting") =>
    db.game.update({ where: { id: subject!.id }, data: { pullProblem, state } });
  await copied("Your files need an index.html.");
  expect(await page()).toMatchObject({ own: null, rest: "not_copied", waiting: false, canRemove: false });
  expect((await asOwner(press, params, body)).status).toBe(409);
  expect(await linesOn(subject!.id)).toEqual([]);
  // The maker fixed them.
  await copied(null);
  expect(await page()).toMatchObject({ own: null, rest: null, waiting: true });
  expect((await asOwner(press, params, body)).status).toBe(200);
});

const down = [
  ["games", "game.take_down"],
  ["reports", "report.game.take_down"],
] as const;

// Each tick opens one of the two addresses that take a game down.
it.each(["safety", "to_check"] as const)(
  "answers a take-down alike at both addresses when someone else has only the %s tick",
  async tick => {
    for (const [room, action] of down) {
      const { make, press } = drive("/" + room + "/", action),
        { params, body, subject } = await make(db, { reporter: me });
      await hire("money", [tick]);
      expect((await asOwner(press, params, body)).status, room).toBe(404);
      for (const page of ["games", "reports"] as const)
        expect(await gamePage(page, params), page).toMatchObject({ canRemove: false });
      expect(await linesOn(subject!.id)).toEqual([]);
      await hire("money");
      for (const page of ["games", "reports"] as const)
        expect(await gamePage(page, params), page).toMatchObject({ own: null, canRemove: true });
      expect((await asOwner(press, params, body)).status, room).toBe(200);
      expect(await linesOn(subject!.id)).toEqual([{ action, actorId: me, doneAlone: true }]);
    }
    // Leaving it up has one address, so only the tick that opens it counts.
    const { make, press } = drive("/reports/", "report.game.leave_up"),
      { params, body } = await make(db, { reporter: me });
    await hire("money", [tick]);
    expect(await gamePage("reports", params)).toMatchObject(
      tick === "safety" ? { own: "reported", rest: null } : { own: null, rest: "down_reported" },
    );
    expect((await asOwner(press, params, body)).status).toBe(tick === "safety" ? 404 : 200);
  },
);

const stuck = [...drives, ...pages].filter(({ own }) => own?.includes("reporter"));
it.each(stuck.flatMap(one => [owner, checker].map(who => ({ name: one.action + " to the " + who.job, one, who }))))(
  "$# leaves $name when it is everyone's own case",
  async ({ one, who }) => {
    await hire("checker");
    await hireThird();
    const { params, body, subject } = await one.make(db, { writer: me, reporter: other });
    // A person has one page, so it has the lines of the presses before.
    const before = (await linesOn(subject!.id)).length,
      id = params.slug ?? params.handle ?? params.id ?? params.message ?? (body as { id: string }).id;
    expect(await inQueue(id, who)).toEqual([who === owner ? "yours" : "reported"]);
    expect((await asOwner(one.press, params, body, who)).status).toBe(404);
    await hire("checker");
    expect(await inQueue(id, who)).toEqual([null]);
    expect((await asOwner(one.press, params, body, who)).status).toBe(200);
    expect((await linesOn(subject!.id)).slice(before)).toEqual([
      { action: one.action, actorId: who.userId, doneAlone: true },
    ]);
  },
);

it("leaves an update to the Checker who reported the Owner's game, and shows the Owner only Take it down", async () => {
  await hire("checker");
  const { make, press } = drive("/games/", "game.let_in"),
    { params, body, subject } = await make(db, { writer: me, reporter: other });
  await db.game.update({
    where: { id: subject!.id },
    data: { state: "live", livePullId: (await db.gamePull.findFirstOrThrow({ where: { gameId: subject!.id } })).id },
  });
  const seen = await gamePage("games", params),
    { version } = seen;
  expect(seen).toMatchObject({ own: null, rest: "let_in", waiting: false, canPlay: false, canRemove: true });
  expect((await asOwner(press, params, { ...body, version })).status).toBe(404);
  expect(await gamePage("games", params, checker)).toMatchObject({
    own: null,
    waiting: true,
    canPlay: true,
    canRemove: true,
  });
  expect((await asOwner(press, params, { ...body, version }, checker)).status).toBe(200);
  expect(await linesOn(subject!.id)).toEqual([{ action: "game.let_in", actorId: other, doneAlone: false }]);
});

it("counts in the transaction it is given", async () => {
  await hire("checker");
  const whose = { writer: me, reporters: [] },
    { alone } = pressOf({ staff: signedIn(owner).staff as never, power: "to_check" }, TAKES_DOWN);
  await db.$transaction(async tx => {
    await tx.staffMember.update({ where: { userId: other }, data: { pausedAt: at() } });
    expect(await alone(whose, tx as never)).toBe(true);
    expect(await inside(() => aloneWith(TAKES_DOWN, whose))).toBe(false);
  });
});

it("treats a talk with the person's own reported reply under it as their own", async () => {
  await hire("checker");
  // One drive for each kind of reported post: a review, an answer, a talk and a reply. The ones only our AI asked about have a room.
  const { make, press } = drives.filter(one => one.action === "report.post.take_down" && !one.room)[2]!,
    dates = { madeAt: at(), changedAt: at() };
  const { params, body } = await make(db, {});
  expect(params.kind).toBe("talk");
  const { id: replyId } = await db.talkReply.create({
    data: { ...dates, talkId: params.id!, userId: me, words: "Mine" },
  });
  const { load } = await import("../../../src/routes/staff/reports/post/[kind=post]/[id=id]/+page.server.ts");
  const own = async () =>
    (
      (await inside(() =>
        load({
          params,
          locals: { root, viewer: { userId: me }, staff: { userId: me, job: "owner", ticks: [], solo: true } },
        } as never),
      )) as { view: { own: string } }
    ).view.own;
  expect(await own()).toBeNull();
  await db.talkReport.create({ data: { ...dates, replyId, userId: player, reason: "other" } });
  expect(await own()).toBe("part_yours");
  expect((await asOwner(press, params, body)).status).toBe(404);
  // Someone who reported it, or wrote a reported reply under it, is no one else to go to.
  const reply = await db.talkReply.create({ data: { ...dates, talkId: params.id!, userId: other, words: "Theirs" } });
  await db.talkReport.create({ data: { ...dates, replyId: reply.id, userId: player, reason: "other" } });
  expect(await own()).toBeNull();
  expect((await asOwner(press, params, body)).status).toBe(200);
});

it("asks inside the decision's transaction, and only about a case of the person's own", async () => {
  const checks = createChecks(root as never),
    viewer = { userId: me, ageBand: "adult" as const },
    key = () => crypto.randomUUID();
  const decisions = {
    "game.look": (by: Decider, { slug }: Record<string, string>) =>
      checks.gameForReview(me, slug!).then(game => checks.look(by, game)),
    "game.let_in": (by: Decider, { slug }: Record<string, string>) =>
      checks
        .gameForReview(me, slug!)
        .then(game => checks.decide(by, game, { do: "accept", seen: game.changedAt!.toISOString() })),
    "report.post.leave_up": (by: Decider, { kind, id }: Record<string, string>, body: object) => {
      const decision = readDecision({ ...body })!;
      return kind === "review" || kind === "answer"
        ? moderateReview(reviewRepository(), viewer, key(), kind, id!, decision, by)
        : moderatePost(
            talkRepository(),
            viewer,
            key(),
            kind === "talk" ? { talkId: id! } : { replyId: id! },
            { ...decision, action: "leave" } as never,
            by,
          );
    },
    "report.message.leave_up": (by: Decider, { message }: Record<string, string>) =>
      decideHelp(by, key(), message!, "leave"),
  };
  const run = async (whose: Whose) => {
    const asked: string[] = [];
    const ask = (what: string) => async (tx: Parameters<Decider["still"]>[0]) => {
        // Outside a transaction each statement is one of its own, so both times are the same.
        const [now] = await tx.$queryRaw<
          { joined: boolean }[]
        >`SELECT transaction_timestamp() < statement_timestamp() AS joined`;
        asked.push(what + (now!.joined ? " inside" : " outside"));
        return true;
      },
      alone = ask("alone");
    const by: Decider = {
      actorId: me,
      job: "owner",
      doneAlone: false,
      still: ask("still"),
      alone: (_, tx) => alone(tx),
    };
    let made = 0;
    for (const { action, make } of drives)
      if (action in decisions) {
        const { params, body } = await make(db, whose);
        const answer = await inside<unknown>(() => decisions[action as keyof typeof decisions](by, params, body));
        expect(typeof answer, action).toBe("object");
        made++;
      }
    expect(made).toBe(11);
    return asked;
  };
  expect(await run({})).toEqual(Array(11).fill("still inside"));
  expect(await run({ writer: me })).toEqual(Array(11).fill(["still inside", "alone inside"]).flat());
});

it("holds everyone on a studio's team to its cases as to their own, and lets one of them decide once nobody else could", async () => {
  await hire("checker");
  const fern = "fern",
    on = (userId: string) => ({ studioId: fern, userId, role: "numbers" as const, joinedAt: at() });
  await db.user.create({
    data: { id: fern, name: "Pixel Fern", email: "fern@studio.invalid", studio: { create: { startedAt: at() } } },
  });
  await db.studioMember.create({ data: on(me) });
  const about = (["writer", "maker"] as const).flatMap(role =>
    [...drives, ...pages]
      .filter(({ own, press }) => own?.includes(role) && press.startsWith("POST"))
      .map(drive => ({ role, ...drive })),
  );
  expect(new Set(about.map(({ press }) => press.split(" ")[1])).size).toBe(6);
  for (const { role, press, action, make, room } of about) {
    if (room) continue;
    // Someone on its team can't decide it while there is a Checker who isn't.
    const said = role + " " + press + " " + action,
      { params, body } = await make(db, { [role]: fern });
    expect((await asOwner(press, params, body)).status, said).toBe(404);
    // With both on the team there is nobody else.
    await db.studioMember.create({ data: on(other) });
    expect((await asOwner(press, params, body)).status, said).toBe(200);
    await db.studioMember.delete({ where: { studioId_userId: { studioId: fern, userId: other } } });
  }
  const { params } = await drive("/games/", "game.let_in").make(db, { writer: fern });
  expect(await gamePage("games", params)).toMatchObject({ own: "yours" });
  expect(await gamePage("games", params, checker)).toMatchObject({ own: null });
});
