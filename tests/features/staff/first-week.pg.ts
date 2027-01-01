import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed, STORE_GAMES, WEEK_PERSON } from "../../../scripts/seed-preview.ts";
import type { StaffJob, Tick } from "../../../src/features/staff/jobs.ts";
import reasons from "../../../src/features/checks/library/send-back-reasons.json" with { type: "json" };
import { CALLS, pastCases } from "../../../src/features/staff/repository.ts";
import type { PracticeAnswer, PracticeView, WeekView } from "../../../src/features/staff/rooms/first-week.browser.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { codeApps, numbersNow, sealKey } from "../../support/code-app.ts";
import { atWork, played } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { callBy, onStaff, versionOf } from "./presses/k.drives.ts";
import { presses } from "./presses.ts";

// A first week: calls that are real and looked over, and practice that changes nothing (staff spec, section 7.6).
setDefaultTimeout(60_000);
const origin = "https://example.test",
  lead = "seed-staff-lead";
const root = {
  files: new MemoryFileStore(),
  auth: { production: false },
  looker: { name: "off" },
  staff: { sealKey },
  play: {
    siteOrigin: origin,
    gameAddressPattern: "https://{name}.games.test",
    pathHost: "",
    passSecret: "example",
  },
};
let database: TestDatabase, db: TestDatabase["prisma"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  for (const [id, job] of [
    [lead, "lead"],
    ["seed-staff-owner", "owner"],
    [WEEK_PERSON.id, "checker"],
  ] as const)
    await atWork(db, id, job);
});
afterAll(async () => {
  await database?.stop();
});

type By = { id: string; job: StaffJob; ticks?: Tick[] };
const leader: By = { id: lead, job: "lead" },
  owner: By = { id: "seed-staff-owner", job: "owner" };
const event = (
  { id, job, ticks = [] }: By,
  method = "GET",
  params: object = {},
  body?: object,
  key: string = crypto.randomUUID(),
) => {
  const url = new URL(origin),
    request = new Request(
      url,
      body && {
        method,
        body: JSON.stringify(body),
        headers: { origin, "content-type": "application/json", "Idempotency-Key": key },
      },
    );
  return {
    request,
    url,
    params,
    locals: {
      root,
      viewer: { userId: id, ageBand: "adult" },
      staff: { userId: id, sessionId: id + "-staff", job, ticks, firstWeek: false, solo: false },
    },
  } as never;
};
async function inside<T>(work: () => Promise<T>) {
  let answer!: T;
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
  return answer;
}
const lookOver = async (by: By, call: string, body: object, key?: string) => {
  const { PUT } = await import("../../../src/routes/api/staff/look-over/[id=id]/+server.ts");
  return inside(async () => PUT(event(by, "PUT", { id: call }, body, key)));
};
const alone = async (by: By, id: string) => {
  await codeApps(db, by.id);
  const { PUT } = await import("../../../src/routes/api/staff/people/[id=id]/+server.ts"),
    version = await versionOf(db, id);
  return inside(async () => PUT(event(by, "PUT", { id }, { do: "alone", version, code: await numbersNow() })));
};
const weekOf = async (by: By, id: string) => {
  const { load } = await import("../../../src/routes/staff/people/[id=id]/first-week/+page.server.ts");
  return inside(async () => ((await load(event(by, "GET", { id }))) as { view: WeekView }).view);
};
const myWeek = async (by: By) => {
  const { load } = await import("../../../src/routes/staff/first-week/+page.server.ts");
  return inside(async () => ((await load(event(by))) as { view: WeekView }).view);
};
const practice = async (by: By) => {
  const { load } = await import("../../../src/routes/staff/practice/+page.server.ts");
  return inside(async () => ((await load(event(by))) as { view: PracticeView }).view);
};
const answer = async (by: By, body: object) => {
  const { POST } = await import("../../../src/routes/api/staff/practice/+server.ts");
  return inside(async () => POST(event(by, "POST", {}, body)));
};
const learner = async (job: StaffJob = "checker", ticks: Tick[] = []): Promise<By> => {
  const id = await onStaff(db, job, { ticks });
  await atWork(db, id, job, ticks);
  return { id, job, ticks };
};
const linesAbout = async (subjectId: string) =>
  (await db.staffRecord.findMany({ where: { subjectId, room: "people" }, orderBy: { at: "asc" } })).map(
    ({ action }) => action,
  );
const ref = () => "t" + crypto.randomUUID().replaceAll("-", "").slice(0, 23),
  before = new Date(Date.now() - 9000),
  written = { madeAt: before, changedAt: before };
const talkBy = async (userId = "seed-member-one", more: object = {}) =>
  (
    await db.talk.create({
      data: {
        id: ref(),
        gameId: GAMES[0].id,
        userId,
        title: "Tips?",
        body: "I live at 5 Example Road",
        ...written,
        ...more,
      },
    })
  ).id;
const replyBy = async (talkId: string, userId = "seed-member-one", more: object = {}) =>
  (await db.talkReply.create({ data: { id: ref(), talkId, userId, words: "Jump late.", ...written, ...more } })).id;
const writer = async (status: "active" | "pending_deletion" = "active") => {
  const id = ref();
  await db.user.create({ data: { id, name: "Mo", email: id + "@test.ruken.invalid", status } });
  return id;
};
const called = (subjectKind: string, subjectId: string, action = "report.post.leave_up", more: object = {}) =>
  callBy(db, lead, { action, subjectKind, subjectId, ...more });
/** Every past case someone could practise on. */
const cases = (by: By) => inside(() => pastCases(by.id, { games: true, posts: true }, [], 500));
const hiddenFor = (hiddenReason: string) => ({ hiddenAt: new Date(), hiddenReason });
/** Every row of every table but the ones named. */
async function everything(...but: string[]) {
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`;
  const rows = await db.$queryRawUnsafe<{ name: string; hash: string }[]>(
    tables
      .filter(({ name }) => !but.includes(name))
      .map(
        ({ name }) =>
          `SELECT '${name}' AS name, md5(coalesce(string_agg(t::text, '|' ORDER BY t::text), '')) AS hash FROM "${name}" t`,
      )
      .join(" UNION ALL "),
  );
  return Object.fromEntries(rows.map(({ name, hash }) => [name, hash]));
}

// Nobody looks over a press about money: what moves any has a second yes, or was one person's who was alone with it.
const ofMoney = [/^payday\./, /^payout\./, /^hold\./, /^dispute\./, /^money\./];

it("knows for every line a press writes whether it is a call to look over", () => {
  // Work on the team, the door, the record, the queue and the settings. Nobody looks those over. An ask waits for a second
  // person's answer, and that answer is the call. Money that goes, a fix and a closed month take two people, held money waits for two
  // more, and an answer to the bank or to a maker, a check of a month, or what Ruken keeps back from its own cash-out, moves none.
  // Only the Owner sees what is locked, so nobody looks over a lock.
  // A help chat and an answer to a message decide nothing about an account: whatever they lead to is a press of its own.
  const others = [
    /^sign_in/,
    /^staff\./,
    /^how\./,
    /^switch\./,
    /^ai\./,
    /^ask\.(?:make|take_back)$/,
    /^account\.(?:open|miss|details|whose|note)$/,
    /^record\.save$/,
    /^practice\.call$/,
    /^(?:game|listing)\.look$/,
    /^report\.take$/,
    /^chat\./,
    /^letter\./,
    /^child_safety\./,
    /^refund\.ask$/,
    /^(?:month|dispute|money|hold|question|cash_out)\./,
    /^owner\./,
  ];
  const actions = [...new Set(presses.flatMap(({ lines }) => Object.keys(lines)))];
  expect(
    actions.filter(action => CALLS.includes(action) === [...others, ...ofMoney].some(other => other.test(action))),
  ).toEqual([]);
});

it("lists each call to look over, and keeps what was said about it once", async () => {
  const kai = await learner(),
    old = await callBy(db, kai.id, { at: new Date(Date.now() - 60_000) }),
    call = await callBy(db, kai.id, { action: "report.game.leave_up", subjectKind: "game", subjectId: GAMES[0].id });
  await callBy(db, kai.id, { action: "account.open", subjectKind: "account", subjectId: "seed-member-one" });
  expect((await weekOf(leader, kai.id)).calls.map(({ id, href, look }) => [id, href, look])).toEqual([
    [call, "/staff/games/" + GAMES[0].slug, null],
    [old, null, null],
  ]);
  const before = await everything("StaffLookOver", "StaffRecord", "CommandReceipt", "RateLimit"),
    key = crypto.randomUUID(),
    why = "Take it down. Ask kai@example.test";
  expect((await lookOver(leader, call, { agreed: false, why }, key)).status).toBe(200);
  // The same press sent again after a lost answer.
  expect((await lookOver(leader, call, { agreed: false, why }, key)).status).toBe(200);
  expect((await lookOver(owner, call, { agreed: true })).status).toBe(409);
  expect((await lookOver(owner, old, { agreed: true })).status).toBe(200);
  // The call stands: saying no to it changes nothing else.
  expect(await everything("StaffLookOver", "StaffRecord", "CommandReceipt", "RateLimit")).toEqual(before);
  expect(await linesAbout(kai.id)).toEqual(["staff.look_over", "staff.look_over"]);
  const looks = (await myWeek(kai)).calls.map(({ look }) => look);
  expect(looks).toEqual([
    { by: "Test Staff Lead", agreed: false, why: expect.stringContaining("Take it down.") },
    { by: "Test Staff Owner", agreed: true, why: null },
  ]);
  expect(
    JSON.stringify(await db.staffLookOver.findMany()) + JSON.stringify(await db.staffRecord.findMany()),
  ).not.toContain("kai@example.test");
});

it("lists a yes and a no to closing an account for good, and leaves out the ask", async () => {
  const kai = await learner(),
    about = { subjectKind: "account", subjectId: "seed-member-one" };
  await callBy(db, kai.id, {
    action: "ask.make",
    ...about,
    detail: { reason: "fraud" },
    at: new Date(Date.now() - 3000),
  });
  const refused = await callBy(db, kai.id, { action: "ask.refuse", ...about, at: new Date(Date.now() - 2000) });
  const closed = await callBy(db, kai.id, {
    action: "account.ban",
    ...about,
    detail: { reason: "fraud" },
    at: new Date(Date.now() - 1000),
  });
  expect((await weekOf(leader, kai.id)).calls.map(({ id, line, look }) => [id, line.action, look])).toEqual([
    [closed, "account.ban", null],
    [refused, "ask.refuse", null],
  ]);
  for (const id of [closed, refused]) expect((await lookOver(leader, id, { agreed: true })).status).toBe(200);
});

it("lists no lock, as only the Owner sees what is locked", async () => {
  const kai = await learner();
  await callBy(db, kai.id, {
    action: "child_safety.lock",
    subjectKind: "photo",
    subjectId: "picturethatwaslocked",
    detail: { case: "thelockedcase" },
  });
  expect((await weekOf(leader, kai.id)).calls).toEqual([]);
});

it("shows what a hidden post said, when the call was to put it back", async () => {
  const kai = await learner(),
    call = await callBy(db, kai.id, { action: "held.put_back", subjectKind: "talk", subjectId: await talkBy() });
  expect((await weekOf(leader, kai.id)).calls).toMatchObject([{ id: call, post: { kind: "talk" } }]);
});

it("lets one of two people at once look a call over", async () => {
  const kai = await learner(),
    call = await callBy(db, kai.id);
  const answers = await Promise.all([
    lookOver(leader, call, { agreed: true }),
    lookOver(owner, call, { agreed: false, why: "No" }),
  ]);
  expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(await linesAbout(kai.id)).toEqual(["staff.look_over"]);
});

it("gives a 404 for a call of one's own, a Lead's, or none at all, and a 400 for half an answer", async () => {
  const other = await learner("lead"),
    kai = await learner(),
    mine = await callBy(db, lead),
    theirs = await callBy(db, other.id),
    call = await callBy(db, kai.id);
  const look = await callBy(db, kai.id, {
    action: "account.open",
    subjectKind: "account",
    subjectId: "seed-member-one",
  });
  const before = await everything("RateLimit");
  for (const id of [mine, theirs, look, "z".repeat(24), "seedmodrecord5".padEnd(24, "x")])
    for (const body of [{ agreed: true }, {}]) expect((await lookOver(leader, id, body)).status).toBe(404);
  for (const body of [
    {},
    { agreed: "yes" },
    { agreed: false },
    { agreed: false, why: " " },
    { agreed: false, why: "a".repeat(301) },
    { agreed: true, why: "Yes" },
    { agreed: true, call: "x" },
  ])
    expect((await lookOver(leader, call, body)).status, JSON.stringify(body).slice(0, 50)).toBe(400);
  expect(await everything("RateLimit")).toEqual(before);
  expect((await lookOver(owner, await callBy(db, owner.id), { agreed: true })).status).toBe(404);
  // The Owner looks over a Lead's.
  expect((await lookOver(owner, theirs, { agreed: true })).status).toBe(200);
});

it("ends a first week once, and looks over nothing after it", async () => {
  const kai = await learner(),
    call = await callBy(db, kai.id);
  expect((await alone(leader, lead)).status).toBe(404);
  expect((await alone(leader, kai.id)).status).toBe(200);
  expect((await db.staffMember.findUniqueOrThrow({ where: { userId: kai.id } })).aloneAt).not.toBeNull();
  expect((await alone(owner, kai.id)).status).toBe(409);
  expect((await lookOver(leader, call, { agreed: true })).status).toBe(409);
  const view = await weekOf(leader, kai.id);
  expect([view.person.firstWeek, view.calls]).toEqual([false, []]);
  expect(await linesAbout(kai.id)).toEqual(["staff.alone"]);
});

it("practises on the team's past calls, and tells nobody what the call was before they make theirs", async () => {
  const week: By = { id: WEEK_PERSON.id, job: "checker" },
    first = await practice(week);
  expect([first.done, first.of, first.same]).toEqual([0, 3, 0]);
  // The newest is the review the Lead left up.
  expect(first.now).toEqual({
    id: "seedmodrecord12xxxxxxxxx",
    kind: "review",
    game: "Test Mod Game",
    stars: 2,
    words: "This maker copies every game. [hard to say]",
  });
  expect(JSON.stringify(first)).not.toMatch(/leave_up|"leave"|what they think/);
  expect(JSON.stringify(await myWeek(week))).not.toContain("what they think");
  const before = await everything("StaffPractice", "StaffRecord", "RateLimit");
  const press = async (id: string, call: string) => {
    const said = await answer(week, { case: id, call });
    return [said.status, await said.json()] as [number, PracticeAnswer];
  };
  const [status, said] = await press(first.now!.id, "take_down");
  expect([status, said.call, said.team, said.line.why, said.next.done, said.next.same]).toEqual([
    200,
    "take_down",
    "leave",
    "It says what they think.",
    1,
    0,
  ]);
  // Pressed again after a lost answer, with another call: the first one stands.
  const [again, same] = await press(first.now!.id, "leave");
  expect([again, same.call, same.team, same.next.done]).toEqual([409, "take_down", "leave", 1]);
  expect(said.next.now).toMatchObject({ kind: "talk", title: "Free coins here" });
  const [, { team, next }] = await press(said.next.now!.id, "take_down");
  expect([team, next.now?.kind, next.now?.game]).toEqual(["take_down", "game", GAMES.at(-1)!.name]);
  // A call that fits another kind of case is no call.
  expect((await answer(week, { case: next.now!.id, call: "leave" })).status).toBe(400);
  expect((await press(next.now!.id, "accept"))[1].team).toBe("accept");
  expect(await practice(week)).toEqual({ done: 3, of: 3, same: 2, now: null });
  // Practice reaches its own table and its own lines, and nothing else.
  expect(await everything("StaffPractice", "StaffRecord", "RateLimit")).toEqual(before);
  expect(
    (await db.staffRecord.findMany({ where: { actorId: week.id, room: "practice" }, orderBy: { at: "asc" } })).map(
      ({ action, subjectId, detail }) => [action, subjectId, detail],
    ),
  ).toEqual([
    ["practice.call", null, { same: false }],
    ["practice.call", null, { same: true }],
    ["practice.call", null, { same: true }],
  ]);
  // Whoever runs the week sees the answers. The person's own page has the score.
  expect((await weekOf(leader, week.id)).answers.map(({ call, team }) => call + " " + team)).toEqual([
    "take_down leave",
    "take_down take_down",
    "accept accept",
  ]);
  expect((await myWeek(week)).answers).toEqual([]);
});

it("shows no answer to someone taken off staff who sends their press again", async () => {
  const kai = await learner(),
    boss = await learner("lead"),
    call = await callBy(db, kai.id),
    key = crypto.randomUUID();
  const mine = { case: (await practice(kai)).now!.id, call: "leave" };
  expect([(await lookOver({ ...boss }, call, { agreed: true }, key)).status, (await answer(kai, mine)).status]).toEqual(
    [200, 200],
  );
  await db.staffMember.updateMany({ where: { userId: { in: [kai.id, boss.id] } }, data: { endedAt: new Date() } });
  for (const again of [await lookOver(boss, call, { agreed: true }, key), await answer(kai, mine)])
    expect([again.status, await again.text()]).toEqual([404, ""]);
});

it("leaves out a case that has changed, is someone's own, or was the call of someone still learning", async () => {
  const kai = await learner(),
    learning = await learner(),
    gameId = GAMES[0].id,
    hide = { hiddenAt: new Date(), hiddenReason: "scam" };
  const talk = async (userId: string, more: object = {}) =>
    (
      await db.talk.create({
        data: {
          id: "t" + crypto.randomUUID().replaceAll("-", "").slice(0, 23),
          gameId,
          userId,
          title: "Tips?",
          body: "How?",
          madeAt: new Date(Date.now() - 9000),
          changedAt: new Date(Date.now() - 9000),
          ...more,
        },
      })
    ).id;
  const calls = async () => {
    const seen: string[] = [];
    for (let view = await practice(kai); view.now; view = await practice(kai)) {
      seen.push(view.now.id);
      await answer(kai, { case: view.now.id, call: view.now.kind === "game" ? "accept" : "leave" });
    }
    return seen;
  };
  const about = (subjectId: string, action = "report.post.leave_up", by = lead) =>
    callBy(db, by, { action, subjectKind: "talk", subjectId });
  const good = await about(await talk("seed-member-one")),
    hidden = await about(await talk("seed-member-one", hide), "report.post.take_down");
  const twice = await talk("seed-member-one"),
    before = await callBy(db, lead, {
      action: "report.post.take_down",
      subjectKind: "talk",
      subjectId: twice,
      at: new Date(Date.now() - 5000),
    }),
    last = await about(twice);
  const out = [
    before,
    await about(await talk(kai.id)),
    await about(await talk("seed-member-one"), undefined, learning.id),
    await about(await talk("seed-member-one"), undefined, kai.id),
    await about(await talk("seed-member-one", hide)),
    await about(await talk("seed-member-one", { changedAt: new Date(Date.now() + 9000) })),
  ];
  const game = (subjectId: string, action: string) => callBy(db, lead, { action, subjectKind: "game", subjectId });
  const back = await game("seed-game-sentback", "game.send_back");
  // One that was let in since it was sent back.
  out.push(await game(GAMES[1].id, "game.send_back"));
  const seen = await calls();
  expect(seen).toEqual(expect.arrayContaining([good, hidden, last, back]));
  expect(seen.filter(id => out.includes(id))).toEqual([]);
});

it("gives nothing to practise on to a job with no such calls, and more with a tick", async () => {
  const help = await learner("help"),
    ticked = await learner("help", ["to_check"]);
  expect(await practice(help)).toEqual({ done: 0, of: 0, same: 0, now: null });
  expect((await practice(ticked)).now?.kind).toBe("game");
  expect((await answer(help, { case: "seedmodrecord12xxxxxxxxx", call: "leave" })).status).toBe(409);
  for (const body of [
    {},
    { case: 1, call: "leave" },
    { case: "x", call: "ban" },
    { case: "x", call: "constructor" },
    { case: "x", call: "leave", team: "leave" },
  ])
    expect((await answer(help, body)).status).toBe(400);
});

it("practises on no post hidden for a reason that could show something personal or harmful, nor on one under it", async () => {
  const kai = await learner(),
    down = "report.post.take_down",
    ids: Record<string, string[]> = {};
  const every = (
    await db.$queryRaw<{ reason: string }[]>`SELECT unnest(enum_range(NULL::"PostReportReason"))::text AS reason`
  ).map(({ reason }) => reason);
  expect(every).toContain("private_info");
  for (const reason of every) {
    const hide = hiddenFor(reason),
      review = await db.playerReview.create({
        data: {
          id: ref(),
          gameId: GAMES[1].id,
          userId: await writer(),
          stars: 2,
          words: "I live at 5 Example Road",
          playedSeconds: 1200,
          ...written,
          ...hide,
        } as never,
      });
    await db.reviewAnswer.create({
      data: { reviewId: review.id, userId: "seed-maker-pixel", words: "Not at 5 Example Road", ...written } as never,
    });
    const talk = await talkBy(undefined, hide),
      open = await talkBy(),
      parent = await replyBy(open, undefined, hide);
    ids[reason] = [
      await called("review", review.id, down),
      await called("talk", talk, down),
      await called("reply", parent, down),
      await called("answer", review.id),
      await called("reply", await replyBy(talk)),
      await called("reply", await replyBy(open, undefined, { parentId: parent })),
    ];
  }
  const seen = (await cases(kai)).map(({ id }) => id);
  for (const reason of every)
    expect([reason, ids[reason]!.map(id => seen.includes(id))]).toEqual([
      reason,
      ids[reason]!.map(() => reason === "scam"),
    ]);
});

it("practises on nothing by someone who is leaving, or under something of theirs", async () => {
  const kai = await learner(),
    leaving = await writer("pending_deletion"),
    open = await talkBy(),
    theirs = await talkBy(leaving);
  const out = [
    await called("talk", theirs),
    await called("reply", await replyBy(open, leaving)),
    await called("reply", await replyBy(theirs)),
    await called("reply", await replyBy(open, undefined, { parentId: await replyBy(open, leaving) })),
    await called("reply", await replyBy(await talkBy(kai.id))),
  ];
  const fine = await called("reply", await replyBy(open)),
    seen = (await cases(kai)).map(({ id }) => id);
  expect(seen).toContain(fine);
  expect(seen.filter(id => out.includes(id))).toEqual([]);
  const { makerUserId } = await db.game.findUniqueOrThrow({ where: { id: "seed-game-sentback" } }),
    back = await called("game", "seed-game-sentback", "game.send_back");
  expect((await cases(kai)).map(({ id }) => id)).toContain(back);
  await db.user.update({ where: { id: makerUserId }, data: { status: "pending_deletion" } });
  try {
    expect((await cases(kai)).map(({ id }) => id)).not.toContain(back);
  } finally {
    await db.user.update({ where: { id: makerUserId }, data: { status: "active" } });
  }
});

it("practises on nothing by someone who is suspended or gone, until they are back", async () => {
  const kai = await learner(),
    off = await writer(),
    open = await talkBy(),
    seen = async () => (await cases(kai)).map(({ id }) => id);
  const { makerUserId } = await db.game.findUniqueOrThrow({ where: { id: "seed-game-sentback" } }),
    fine = await called("reply", await replyBy(open));
  const theirs = [
    await called("talk", await talkBy(off)),
    await called("reply", await replyBy(open, off)),
    await called("reply", await replyBy(await talkBy(off))),
    await called("game", "seed-game-sentback", "game.send_back"),
  ];
  const shown = async () => {
    const now = await seen();
    return theirs.map(id => now.includes(id));
  };
  expect(await shown()).toEqual([true, true, true, true]);
  const hold = { kind: "days", reason: "harassment", fromAt: new Date(), madeById: owner.id } as const,
    until = new Date(Date.now() + 864e5);
  await db.accountHold.createMany({
    data: [
      { ...hold, userId: off, until },
      { ...hold, userId: makerUserId, kind: "for_good", until: null },
    ],
  });
  try {
    expect([await shown(), (await seen()).includes(fine)]).toEqual([[false, false, false, false], true]);
    await db.accountHold.updateMany({ data: { liftedAt: new Date(), liftedById: owner.id } });
    expect(await shown()).toEqual([true, true, true, true]);
  } finally {
    await db.accountHold.deleteMany();
  }
});

it("practises on nothing by someone who is suspended or gone for good", async () => {
  const kai = await learner(),
    at = new Date(Date.now() - 5000),
    hold = { fromAt: at, reason: "scam", madeById: lead } as const;
  const [days, over, lifted, good] = [await writer(), await writer(), await writer(), await writer()];
  await db.accountHold.createMany({
    data: [
      { ...hold, id: ref(), userId: days, kind: "days", until: new Date(Date.now() + 86400_000) },
      { ...hold, id: ref(), userId: good, kind: "for_good" },
      { ...hold, id: ref(), userId: over, kind: "days", until: new Date(Date.now() - 1000) },
      { ...hold, id: ref(), userId: lifted, kind: "for_good", liftedAt: at, liftedById: lead },
    ] as never,
  });
  const calls = [
    await called("talk", await talkBy(days)),
    await called("reply", await replyBy(await talkBy(good))),
    await called("talk", await talkBy(over)),
    await called("talk", await talkBy(lifted)),
  ];
  const seen = (await cases(kai)).map(({ id }) => id);
  expect(calls.map(id => seen.includes(id))).toEqual([false, false, true, true]);
});

it("teaches a first-week call only once whoever looked it over agreed, and none before one they didn't agree with", async () => {
  const kai = await learner(),
    boss = await learner("lead"),
    talk = await talkBy(),
    old = await called("talk", talk, undefined, { at: new Date(Date.now() - 5000) });
  const wrong = await callBy(db, boss.id, { action: "report.post.leave_up", subjectKind: "talk", subjectId: talk }),
    right = await callBy(db, boss.id, {
      action: "report.post.leave_up",
      subjectKind: "talk",
      subjectId: await talkBy(),
    });
  const unseen = await callBy(db, boss.id, {
    action: "report.post.leave_up",
    subjectKind: "talk",
    subjectId: await talkBy(),
  });
  expect((await lookOver(owner, wrong, { agreed: false, why: "Take it down." })).status).toBe(200);
  expect((await lookOver(owner, right, { agreed: true })).status).toBe(200);
  expect((await alone(owner, boss.id)).status).toBe(200);
  // One made after that week is the team's at once.
  const later = await callBy(db, boss.id, {
    action: "report.post.leave_up",
    subjectKind: "talk",
    subjectId: await talkBy(),
    at: new Date(Date.now() + 1000),
  });
  const seen = (await cases(kai)).map(({ id }) => id);
  expect([old, wrong, unseen, right, later].map(id => seen.includes(id))).toEqual([false, false, false, true, true]);
});

it("shows a game that was let in and one that was sent back in the same way", async () => {
  const shown = async (gameId: string, action: string) => {
    const kai = await learner(),
      id = await called("game", gameId, action, { at: new Date(Date.now() + 1000) }),
      { now } = await practice(kai);
    expect(now?.id).toBe(id);
    return now as unknown as Record<string, unknown> & { rows: { title: string; value: string }[] };
  };
  // Two games with the same answers. Only the one that was let in has a day it came out.
  const [soon, back] = ["seed-game-soon", "seed-game-sentback"] as const,
    read = (id: string) => db.game.findUniqueOrThrow({ where: { id } });
  const {
    oneLine,
    about,
    ageRating,
    contentMarks,
    contentNote,
    genres,
    moods,
    controls,
    playerModes,
    languages,
    serverAreas,
    goodToKnow,
    playsOffline,
    connectHosts,
    releasedAt,
  } = await read(back);
  expect([!!(await read(soon)).releasedAt, releasedAt]).toEqual([true, null]);
  await db.game.update({
    where: { id: soon },
    data: {
      oneLine,
      about,
      ageRating,
      contentMarks,
      contentNote,
      genres,
      moods,
      controls,
      playerModes,
      languages,
      serverAreas,
      goodToKnow,
      playsOffline,
      connectHosts,
    },
  });
  const letIn = await shown(soon, "game.let_in"),
    sentBack = await shown(back, "game.send_back");
  const plain = ({ id, game, picture, rows, ...rest }: typeof letIn) => ({
    ...rest,
    id: typeof id,
    picture: picture === null || typeof picture === "string",
    rows: rows.map(row => (row.value === game ? { ...row, value: "its name" } : row)),
  });
  expect(plain(letIn)).toEqual(plain(sentBack));
  expect(JSON.stringify([letIn, sentBack])).not.toMatch(/Release|Right away/);
});

it("practises on no game sent back as unfit to show, and on none its maker has changed since", async () => {
  const kai = await learner(),
    kept: string[] = [];
  for (const {
    code,
    parts: [part],
  } of [...reasons, { code: "something_else", parts: ["about"] }]) {
    const call = await called("game", "seed-game-sentback", "game.send_back", {
      at: new Date(Date.now() + 2000 + kept.length),
      detail: { [part!]: code },
    });
    if ((await cases(kai)).some(({ id }) => id === call)) kept.push(code);
  }
  // A new reason has to be put on one side or the other.
  expect([...new Set(kept)].sort()).toEqual([
    "ads",
    "breaks",
    "flashing_lights",
    "gambling",
    "languages",
    "needs_keyboard",
    "not_listed",
    "not_this_game",
    "past_limit",
    "players",
    "sideways",
    "too_dark",
    "wont_start",
    "wrong_age",
    "wrong_day",
    "wrong_facts",
    "wrong_kind",
    "wrong_tags",
  ]);
  const live = await called("game", "seed-game-soon", "game.let_in", { at: new Date(Date.now() + 9000) });
  expect((await cases(kai)).map(({ id }) => id)).toContain(live);
  await db.game.update({ where: { id: "seed-game-soon" }, data: { changedAt: new Date() } });
  try {
    expect((await cases(kai)).map(({ id }) => id)).not.toContain(live);
  } finally {
    await db.game.update({ where: { id: "seed-game-soon" }, data: { changedAt: null } });
  }
});

it("shows whoever looks over a call what was written, and nobody else", async () => {
  const kai = await learner(),
    hide = hiddenFor("private_info"),
    down = "report.post.take_down",
    on = (subjectId: string) => callBy(db, kai.id, { action: down, subjectKind: "talk", subjectId });
  const same = await on(await talkBy(undefined, hide)),
    changed = await on(await talkBy(undefined, { ...hide, changedAt: new Date(Date.now() + 9000) })),
    left = await on(await talkBy(await writer("pending_deletion"), hide));
  // Put back after the AI hid it: a call like any other.
  const back = await callBy(db, kai.id, {
    action: "held.put_back",
    subjectKind: "talk",
    subjectId: await talkBy(undefined, { body: "Jump late." }),
  });
  const page = await callBy(db, kai.id),
    posts = async () => Object.fromEntries((await weekOf(leader, kai.id)).calls.map(({ id, post }) => [id, post]));
  expect(await posts()).toEqual({
    [same]: { kind: "talk", game: GAMES[0].name, title: "Tips?", words: "I live at 5 Example Road" },
    [back]: { kind: "talk", game: GAMES[0].name, title: "Tips?", words: "Jump late." },
    [changed]: undefined,
    [left]: undefined,
    [page]: undefined,
  });
  expect(JSON.stringify(await myWeek(kai))).not.toContain("Example Road");
  // Once it is looked over nobody needs it again. Someone who was second gets the page as it is now.
  expect((await lookOver(owner, same, { agreed: true })).status).toBe(200);
  const late = await lookOver(leader, same, { agreed: true }),
    { says, now } = (await late.json()) as { says: string; now: WeekView };
  expect([late.status, says, now.calls.find(({ id }) => id === same)!.look?.agreed]).toEqual([
    409,
    "Someone changed this while you had it open. This is how it is now.",
    true,
  ]);
  expect(JSON.stringify(now)).not.toContain("Example Road");
});

it("shows a help message and a link on the card, and the page a picture is still on", async () => {
  const kai = await learner(),
    owner = await db.makerPage.findFirstOrThrow({
      where: { listed: true, photoKey: { not: null }, user: { status: "active" } },
    }),
    at = new Date(Date.now() - 1000);
  const check = async (kind: string, key: string, state: string, decidedAt = at) =>
    (
      await db.mediaCheck.upsert({
        where: { kind_key: { kind, key } as never },
        update: { state, decidedAt } as never,
        create: { id: ref(), ownerId: owner.userId, kind, key, state, at, decidedAt } as never,
      })
    ).id;
  const { id: linkId } = await db.pageLink.create({
    data: {
      id: ref(),
      pageId: owner.id,
      kind: "link",
      title: "My site",
      url: "https://media.example/",
      position: 90,
    } as never,
  });
  const message = await db.helpMessage.findFirstOrThrow({
    where: { user: { status: "active" } },
    include: { thread: { include: { game: true } } },
  });
  const call = (action: string, subjectKind: string, subjectId: string) =>
    callBy(db, kai.id, { action, subjectKind, subjectId, at });
  const said = await call("report.message.leave_up", "message", message.id),
    link = await call("held.keep_out", "link", await check("link", linkId, "refused"));
  const up = await call("held.show", "photo", await check("photo", owner.photoKey!, "shown")),
    out = await call("held.keep_out", "photo", await check("photo", "photos/" + ref() + ".jpg", "refused"));
  const again = await call(
    "held.show",
    "banner",
    await check("banner", "pages/banners/" + ref() + ".png", "shown", new Date()),
  );
  const { calls } = await weekOf(leader, kai.id),
    thing = (id: string) => {
      const { post, page, href } = calls.find(one => one.id === id)!;
      return post ?? page ?? href;
    };
  expect([said, link, up, out, again].map(thing)).toEqual([
    { kind: "message", game: message.thread.game.name, words: message.words },
    { kind: "link", title: "My site", words: "https://media.example/" },
    "/@" + owner.handle,
    null,
    null,
  ]);
  const mine = JSON.stringify((await myWeek(kai)).calls);
  for (const hidden of [message.words, "media.example", "/@" + owner.handle]) expect(mine).not.toContain(hidden);
});

it("shows the extra or achievement a call was about, and what its maker was told", async () => {
  const { POST } = await import("../../../src/routes/api/staff/listings/[listing=id]/+server.ts"),
    { id: gameId, name: game, makerUserId } = STORE_GAMES[0]!;
  const kai = await learner(),
    sent = { gameId, state: "waiting", version: 1, sentAt: before } as const,
    yes = { version: 1, decision: "accepted" },
    no = { version: 1, decision: "sent_back", reasons: ["rude"] };
  const extra = async (more: object = {}) =>
    (
      await db.extraDraft.create({
        data: {
          ...sent,
          id: ref(),
          code: ref(),
          kind: "keep",
          name: "Rain boots",
          says: "Boots for your frog.",
          priceCents: 199,
          ...more,
        },
      })
    ).id;
  const award = async () =>
    (
      await db.achievementDraft.create({
        data: { ...sent, id: ref(), code: ref(), title: "Dry boots", description: "Keep your boots dry." },
      })
    ).id;
  /** Answers one as a checker does, and gives the line of that call. */
  const decide = async (
    listing: string,
    body: { version: number; decision: string; reasons?: string[]; note?: string },
  ) => {
    if (body.decision === "accepted") await played(db, { kind: "extra", id: listing }, [kai.id]);
    expect((await inside(async () => POST(event(kai, "POST", { listing }, body)))).status).toBe(200);
    return (
      await db.staffRecord.findFirstOrThrow({
        where: { subjectId: listing, actorId: kai.id, action: { in: ["listing.accept", "listing.send_back"] } },
        orderBy: { at: "desc" },
      })
    ).id;
  };
  const shown = async (call: string) => (await weekOf(leader, kai.id)).calls.find(({ id }) => id === call)!.post;
  const boots = { kind: "extra" as const, game, title: "Rain boots", words: "Boots for your frog." },
    dry = { kind: "achievement" as const, game, title: "Dry boots", words: "Keep your boots dry." };

  // A yes deletes what the line names, and a no leaves it with its maker.
  const kept = await extra(),
    back = await extra(),
    note = "Say what the boots do.";
  const calls = [
    await decide(kept, yes),
    await decide(back, { ...no, note }),
    await decide(await award(), yes),
    await decide(await award(), { ...no, note }),
  ] as const;
  expect(await db.extraDraft.count({ where: { id: kept } })).toBe(0);
  expect(await Promise.all(calls.map(shown))).toEqual([boots, { ...boots, note }, dry, { ...dry, note }]);
  const mine = JSON.stringify((await myWeek(kai)).calls);
  for (const hidden of ["boots", note]) expect(mine).not.toContain(hidden);

  // Someone who is leaving.
  await db.user.update({ where: { id: makerUserId }, data: { status: "pending_deletion" } });
  try {
    expect(await Promise.all(calls.map(shown))).toEqual([undefined, undefined, undefined, undefined]);
  } finally {
    await db.user.update({ where: { id: makerUserId }, data: { status: "active" } });
  }

  // A change that was let in is what its own call was about, and the first call's words are gone.
  const { code } = await db.gameExtra.findUniqueOrThrow({ where: { id: kept } });
  const change = await decide(await extra({ extraId: kept, code, name: "Red boots", version: 2 }), {
    ...yes,
    version: 2,
  });
  expect([await shown(change), await shown(calls[0])]).toEqual([{ ...boots, title: "Red boots" }, undefined]);

  // One its maker works on again, sends again, and gets back again.
  for (const data of [
    { state: "draft", name: "Blue boots" },
    { state: "waiting", version: 2 },
  ] as const) {
    await db.extraDraft.update({ where: { id: back }, data });
    expect(await shown(calls[1])).toBeUndefined();
  }
  const again = await decide(back, { ...no, version: 2 });
  expect([await shown(again), await shown(calls[1])]).toEqual([{ ...boots, title: "Blue boots" }, undefined]);
});

it("links a call about an account to that account", async () => {
  const kai = await learner(),
    about = await writer(),
    call = await callBy(db, kai.id, { action: "report.page.take_down", subjectKind: "page", subjectId: about });
  expect((await weekOf(leader, kai.id)).calls.map(({ id, href }) => [id, href])).toEqual([
    [call, "/staff/accounts/" + about],
  ]);
});

/** A lock that stands on something, with the thing itself left there, to show that the case alone keeps it out. Call it for a wrong call. */
const locked = async (about: { subjectId?: string; key?: string; uploaderId?: string }) => {
  const { id } = await db.childSafetyCase.create({
    data: {
      kind: "photo",
      subjectId: ref(),
      key: "photos/" + ref() + ".jpg",
      lockedKey: "locked/" + ref() + ".jpg",
      wasUp: true,
      uploaderId: ref(),
      facts: {},
      lockedAt: new Date(),
      lockedById: lead,
      ...about,
    },
  });
  return () => db.childSafetyCase.update({ where: { id }, data: { notHarmAt: new Date(), notHarmById: owner.id } });
};
/** One of each kind of thing a call can be about, all by one person but the store's, and a call about each by `by`. */
async function oneOfEach(by: string, at = new Date(Date.now() - 1000)) {
  const ownerId = await writer(),
    name = () => crypto.randomUUID().replaceAll("-", "").slice(0, 16),
    [photoKey, bannerKey] = ["photos/" + name() + ".jpg", "pages/banners/" + name() + ".png"],
    handle = "mo-" + ref().slice(0, 12);
  const page = await db.makerPage.create({
    data: {
      id: ref(),
      userId: ownerId,
      handle,
      name: "Mo",
      photoKey,
      extra: { create: { bannerKey, changedAt: before } },
    } as never,
  });
  const { id: linkId } = await db.pageLink.create({
    data: {
      id: ref(),
      pageId: page.id,
      kind: "link",
      title: "My site",
      url: "https://media.example/",
      position: 0,
    } as never,
  });
  const check = async (kind: string, key: string) =>
    (
      await db.mediaCheck.create({
        data: { id: ref(), ownerId, kind, key, state: "shown", at, decidedAt: at } as never,
      })
    ).id;
  const review = async (words: string, more: object = {}) =>
    (
      await db.playerReview.create({
        data: {
          id: ref(),
          gameId: GAMES[1].id,
          userId: await writer(),
          stars: 2,
          words,
          playedSeconds: 1200,
          ...written,
          ...more,
        } as never,
      })
    ).id;
  const answered = await review("Fine."),
    thread = await db.helpThread.findFirstOrThrow();
  await db.reviewAnswer.create({
    data: { reviewId: answered, userId: ownerId, words: "Thanks.", ...written } as never,
  });
  const listing = async (kind: "extra" | "achievement", pictureKey?: string) => {
    const id = ref(),
      about = { gameId: STORE_GAMES[0]!.id, code: id, version: 1 },
      draft = { ...about, id, state: "sent_back", sentAt: at } as const;
    await (kind === "extra"
      ? db.extraDraft.create({
          data: { ...draft, kind: "keep", name: "Boots", says: "Boots for your frog.", priceCents: 199, pictureKey },
        })
      : db.achievementDraft.create({ data: { ...draft, title: "Dry boots", description: "Keep your boots dry." } }));
    await db.listingCheck.create({
      data: { ...about, kind, listingId: id, decision: "sent_back", reasons: ["rude"], byId: by, at },
    });
    return id;
  };
  const extraKey = "pictures/" + STORE_GAMES[0]!.publicId + "/" + name() + ".png";
  const things = [
    ["talk", await talkBy(ownerId)],
    ["reply", await replyBy(await talkBy(), ownerId)],
    ["review", await review("Slow.", { userId: ownerId })],
    ["answer", answered],
    [
      "message",
      (
        await db.helpMessage.create({
          data: {
            id: ref(),
            threadId: thread.id,
            userId: ownerId,
            words: "It won't start.",
            fromMaker: false,
            madeAt: at,
          } as never,
        })
      ).id,
    ],
    ["link", await check("link", linkId), linkId],
    ["photo", await check("photo", photoKey), photoKey],
    ["banner", await check("banner", bannerKey), bannerKey],
    ["game", "seed-game-soon"],
    ["extra", await listing("extra", extraKey), extraKey],
    ["achievement", await listing("achievement")],
  ] as const;
  const action = (kind: string) =>
    kind === "message"
      ? "report.message.leave_up"
      : kind === "game"
        ? "game.let_in"
        : ["extra", "achievement"].includes(kind)
          ? "listing.send_back"
          : ["link", "photo", "banner"].includes(kind)
            ? "held.show"
            : "report.post.leave_up";
  const calls = [];
  for (const [kind, id, key] of things)
    calls.push({
      kind,
      id,
      key,
      call: await callBy(db, by, { action: action(kind), subjectKind: kind, subjectId: id, at }),
    });
  return { ownerId, photoKey, handle, calls };
}

it("shows nothing of what is locked on the card, and says no more of it than of a thing that is gone", async () => {
  const kai = await learner(),
    { calls } = await oneOfEach(kai.id),
    rows = async () => (await weekOf(leader, kai.id)).calls;
  const thing = ({ post, page, href }: WeekView["calls"][number]) => post ?? page ?? href,
    of = (rows: WeekView["calls"], call: string) => rows.find(({ id }) => id === call)!;
  for (const { kind, id, key, call } of calls) {
    const before = of(await rows(), call),
      mine = of((await myWeek(kai)).calls, call);
    expect([kind, thing(before)]).toEqual([kind, expect.anything()]);
    for (const about of [{ subjectId: id }, ...(key ? [{ key }] : [])]) {
      const wrong = await locked(about),
        now = of(await rows(), call);
      // The line, and nothing about what is there or why it isn't. The person's own page, which links a game, says the same.
      expect([kind, now]).toEqual([kind, { id: call, look: null, line: before.line, href: null }]);
      expect([kind, of((await myWeek(kai)).calls, call)]).toEqual([kind, now]);
      await wrong();
      // One locked by mistake is as it was.
      expect([kind, of(await rows(), call), of((await myWeek(kai)).calls, call)]).toEqual([kind, before, mine]);
    }
  }
});

it("shows nothing of a picture once the press locks it", async () => {
  const kai = await learner(),
    { calls, ownerId, photoKey, handle } = await oneOfEach(kai.id),
    { call } = calls.find(({ kind }) => kind === "photo")!;
  const { POST } = await import("../../../src/routes/api/staff/child-safety/+server.ts"),
    read = async () => (await weekOf(leader, kai.id)).calls.find(({ id }) => id === call)!;
  await root.files.put(photoKey, new Uint8Array([255, 216, 255]));
  expect((await read()).page).toBe("/@" + handle);
  expect(
    (
      await inside(async () =>
        POST(event(leader, "POST", {}, { room: "find", account: ownerId, kind: "photo", key: photoKey })),
      )
    ).status,
  ).toBe(204);
  const row = await read();
  expect([row.page, row.post, row.href]).toEqual([undefined, undefined, null]);
  expect((await myWeek(kai)).calls.find(({ id }) => id === call)).toEqual(row);
  expect(JSON.stringify(await weekOf(leader, kai.id))).not.toMatch(/child_safety|locked/);
});

it("teaches nothing that is locked, and nothing by someone who put up what is", async () => {
  const kai = await learner(),
    { ownerId, calls } = await oneOfEach(lead, new Date(Date.now() + 20_000)),
    taught = calls.filter(({ kind }) => ["talk", "reply", "review", "answer", "game"].includes(kind));
  const under = await called("reply", await replyBy(await talkBy(ownerId))),
    seen = async () => (await cases(kai)).map(({ id }) => id);
  expect(await seen()).toEqual(expect.arrayContaining([under, ...taught.map(({ call }) => call)]));
  for (const { kind, id, call } of taught) {
    const wrong = await locked({ subjectId: id });
    expect([kind, (await seen()).includes(call)]).toEqual([kind, false]);
    await wrong();
    expect([kind, (await seen()).includes(call)]).toEqual([kind, true]);
  }
  const { makerUserId } = await db.game.findUniqueOrThrow({ where: { id: "seed-game-soon" } });
  await locked({ uploaderId: ownerId });
  const wrong = await locked({ uploaderId: makerUserId }),
    left = await seen();
  expect([under, ...taught.map(({ call }) => call)].filter(id => left.includes(id))).toEqual([]);
  await wrong();
  expect(await seen()).toContain(taught.at(-1)!.call);
});
