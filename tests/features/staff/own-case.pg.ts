import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import type { Decider } from "../../../src/features/actions/actions.ts";
import { createChecks } from "../../../src/features/checks/checks.ts";
import { decide as decideHelp } from "../../../src/features/gethelp/gethelp.ts";
import { moderateReview, readDecision, reviewRepository } from "../../../src/features/reviews/reviews.ts";
import { moderatePost, talkRepository } from "../../../src/features/talks/talks.ts";
import { may, rolesOf, type Power, type StaffJob, type Tick } from "../../../src/features/staff/jobs.ts";
import { aloneWith } from "../../../src/features/staff/repository.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { seed } from "../../../scripts/seed-preview.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { drives } from "./presses/d.drives.ts";
import type { Whose } from "./presses/drive.ts";

// Who else could decide a case of someone's own, and when that is asked (staff spec, section 2.4).
setDefaultTimeout(60_000);
const me = "mine", other = "other", origin = "https://example.test";
const root = { files: new MemoryFileStore(), play: { siteOrigin: origin, gameAddressPattern: "https://{name}.games.test", pathHost: "", passSecret: "example" } };
let database: TestDatabase, db: TestDatabase["prisma"];
async function inside<T>(work: () => T | Promise<T>): Promise<T> {
  let answer: T;
  await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => { answer = await work(); return new Response(); } });
  return answer!;
}
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await db.staffMember.updateMany({ data: { pausedAt: new Date() } });
  for (const id of [me, other]) await db.user.create({ data: { id, name: id, email: id + "@example.test" } });
  await db.staffAssignment.createMany({ data: rolesOf("owner").map(role => ({ userId: me, role: role as never })) });
});
afterAll(async () => { await database?.stop(); });

const at = () => new Date();
/** Puts the other person on staff, in place of what they were. */
async function hire(job: StaffJob, ticks: Tick[] = [], gone: { pausedAt?: Date; endedAt?: Date } = {}) {
  await db.staffTick.deleteMany({ where: { userId: other } });
  await db.staffMember.deleteMany({ where: { userId: other } });
  await db.staffMember.create({ data: { userId: other, job, addedAt: at(), addedById: me, ...gone } });
  await db.staffTick.createMany({ data: ticks.map(room => ({ userId: other, room, givenById: me, givenAt: at() })) });
}
const drive = (press: string, action: string) => drives.find(one => one.press.includes(press) && one.action === action)!;

it("counts anyone active on staff with the power of the press, by job or by tick, and nobody else", async () => {
  const count = (power: Power) => inside(() => aloneWith(power, me));
  expect(await count("to_check")).toBe(true);
  for (const [job, ticks, power, alone] of [
    ["checker", [], "to_check", false], ["checker", [], "reports", false], ["lead", [], "to_check", false],
    ["help", [], "to_check", true], ["money", [], "reports", true], ["read_only", ["record"], "reports", true],
    ["help", ["to_check"], "to_check", false], ["help", ["to_check"], "reports", true], ["money", ["safety"], "reports", false],
  ] as [StaffJob, Tick[], Power, boolean][]) {
    await hire(job, ticks);
    expect(may(job, ticks, power)).toBe(!alone);
    expect(await count(power), job + " " + ticks + " " + power).toBe(alone);
  }
  for (const gone of [{ pausedAt: at() }, { endedAt: at() }]) {
    await hire("checker", [], gone);
    expect(await count("to_check")).toBe(true);
  }
});

/** Sends a press as the Owner, who is `solo` in `locals.staff` the whole time. */
async function asOwner(press: string, params: object, body: object) {
  const route = await import(`../../../src/routes${press.split(" ")[1]}/+server.ts`), url = new URL(origin);
  const request = new Request(url, { method: "POST", body: JSON.stringify(body),
    headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() } });
  return databasePerRequest(() => db, () => {})({ event: {} as never, resolve: () => route.POST({ request, url, params, locals: {
    root, viewer: { userId: me, ageBand: "adult" }, staff: { userId: me, job: "owner", ticks: [], firstWeek: false, solo: true } } }) });
}

it("does not let an Owner with an active Checker let in their own game", async () => {
  const { make, press } = drive("/games/", "game.let_in"), { params, body, subject } = await make(db, { writer: me });
  await hire("checker");
  expect((await asOwner(press, params, body)).status).toBe(404);
  await hire("help");
  expect((await asOwner(press, params, body)).status).toBe(200);
  expect(await db.staffRecord.findMany({ where: { subjectId: subject!.id }, select: { action: true, doneAlone: true } }))
    .toEqual([{ action: "game.let_in", doneAlone: true }]);
});

it("lets someone who reported a game let it in, and hides only Take it down", async () => {
  await hire("checker");
  const { make, press } = drive("/games/", "game.let_in"), { params, body, subject } = await make(db, { reporter: me });
  // A live game with something new waiting can be let in, sent back or taken down.
  await db.game.update({ where: { id: subject!.id }, data: { state: "live", livePullId: (await db.gamePull.findFirstOrThrow({ where: { gameId: subject!.id } })).id } });
  const { load } = await import("../../../src/routes/staff/games/[slug]/+page.server.ts");
  const page = () => inside(() => load({ params, url: new URL(origin), locals: { root, viewer: { userId: me }, staff: { userId: me, job: "owner", ticks: [], solo: true } } } as never)) as Promise<{ view: { version: string } }>;
  expect((await page()).view).toMatchObject({ own: null, waiting: true, canRemove: false });
  const { version } = (await page()).view;
  expect((await asOwner(press, params, { do: "take-down", version, reason: "Copied." })).status).toBe(404);
  expect((await asOwner(press, params, { ...body, version })).status).toBe(200);
  await hire("help");
  expect((await page()).view).toMatchObject({ own: null, canRemove: true });
});

it("treats a talk with the person's own reported reply under it as their own", async () => {
  await hire("checker");
  // One drive for each kind of post: a review, an answer, a talk and a reply.
  const { make, press } = drives.filter(one => one.action === "report.post.take_down")[2]!, dates = { madeAt: at(), changedAt: at() };
  const { params, body } = await make(db, {});
  expect(params.kind).toBe("talk");
  const { id: replyId } = await db.talkReply.create({ data: { ...dates, talkId: params.id!, userId: me, words: "Mine" } });
  const { load } = await import("../../../src/routes/staff/reports/post/[kind=post]/[id=id]/+page.server.ts");
  const own = async () => (await inside(() => load({ params, locals: { root, viewer: { userId: me }, staff: { userId: me, job: "owner", ticks: [], solo: true } } } as never)) as { view: { own: string } }).view.own;
  expect(await own()).toBeNull();
  await db.talkReport.create({ data: { ...dates, replyId, userId: other, reason: "other" } });
  expect(await own()).toBe("part_yours");
  expect((await asOwner(press, params, body)).status).toBe(404);
  await hire("help");
  expect((await asOwner(press, params, body)).status).toBe(200);
});

it("asks inside the decision's transaction, and only about a case of the person's own", async () => {
  const checks = createChecks(root as never), viewer = { userId: me, ageBand: "adult" as const }, key = () => crypto.randomUUID();
  const decisions = {
    "game.look": (by: Decider, { slug }: Record<string, string>) => checks.gameForReview(me, slug!).then(game => checks.look(by, game)),
    "game.let_in": (by: Decider, { slug }: Record<string, string>) => checks.gameForReview(me, slug!).then(game => checks.decide(by, game, { do: "accept", seen: game.changedAt!.toISOString() })),
    "report.post.leave_up": (by: Decider, { kind, id }: Record<string, string>, body: object) => {
      const decision = readDecision({ ...body })!;
      return kind === "review" || kind === "answer" ? moderateReview(reviewRepository(), viewer, key(), kind, id!, decision, by)
        : moderatePost(talkRepository(), viewer, key(), kind === "talk" ? { talkId: id! } : { replyId: id! }, { ...decision, action: "leave" } as never, by);
    },
    "report.message.leave_up": (by: Decider, { message }: Record<string, string>) => decideHelp(by, key(), message!, "leave"),
  };
  const run = async (whose: Whose) => {
    const asked: string[] = [];
    const by: Decider = { actorId: me, job: "owner", doneAlone: false, alone: async tx => {
      // Outside a transaction each statement is one of its own, so both times are the same.
      const [now] = await tx.$queryRaw<{ joined: boolean }[]>`SELECT transaction_timestamp() < statement_timestamp() AS joined`;
      asked.push(now!.joined ? "inside" : "outside");
      return true;
    } };
    let made = 0;
    for (const { action, make } of drives) if (action in decisions) {
      const { params, body } = await make(db, whose);
      const answer = await inside<unknown>(() => decisions[action as keyof typeof decisions](by, params, body));
      expect(typeof answer, action).toBe("object");
      made++;
    }
    expect(made).toBe(7);
    return asked;
  };
  expect(await run({})).toEqual([]);
  expect(await run({ writer: me })).toEqual(Array(7).fill("inside"));
});
