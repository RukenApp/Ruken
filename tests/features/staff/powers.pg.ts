import { afterAll, beforeAll, expect, it } from "bun:test";
import { readdirSync } from "node:fs";
import {
  GAMES,
  HELP_MESSAGES,
  MAKERS,
  REVIEWS,
  STUDIO_GAMES,
  WEEK_PERSON,
  seed,
} from "../../../scripts/seed-preview.ts";
import { FAN_CLIPS } from "../../../scripts/seed-creators.ts";
import { EXTRA_DRAFTS, LANGUAGES } from "../../../scripts/seed-store.ts";
import { GAME_PARTS, NOTE_LETTERS, SOMETHING_ELSE } from "../../../src/features/checks/checks.ts";
import { roomAddress, ROOMS, rolesOf, type Room, type Tick } from "../../../src/features/staff/jobs.ts";
import { shellOf } from "../../../src/features/staff/staff.ts";
import { accessRows } from "../../../src/features/staff/repository.ts";
import { codeAt } from "../../../src/features/staff/totp.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { disputed } from "../../support/dispute.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Every staff address, opened and pressed by every job, against the preview's own people and games.
const jobs = ["owner", "lead", "checker", "help", "money", "read_only"] as const;
type Job = (typeof jobs)[number];
type Person = { id: string; job: Job; ticks: Tick[] };
const origin = "https://example.test",
  reason = "other" as const;
const root = {
  files: new MemoryFileStore(),
  looks: { postLockSince: null },
  inviteOnly: false,
  auth: { baseURL: "https://example.test", production: false },
  bans: { phoneKey: new Uint8Array(32).fill(9) },
  play: {
    siteOrigin: origin,
    gameAddressPattern: "https://{name}.games.test",
    pathHost: "",
    passSecret: "example",
  },
  ai: { decisions: createOffDecisions(), writer: createOffWriter() },
  askDatabase: async () => {},
  pictures: { name: "off" },
  links: { name: "local" },
  looker: { name: "off" },
  translator: { name: "off" },
  uses: {},
};
const member = "seed-member-one",
  post = FAN_CLIPS.find(clip => clip.state === "shown")!.id;
const { slug } = GAMES[0],
  /** The game with a language that waits, once the seed's draft is sent. */ spoken = "test-store-frog",
  waiting = STUDIO_GAMES.find(({ slug }) => slug === "test-waiting")!.slug;
/** A dispute of the books, its payment, and held money. Their ids are made with them. */
const dispute = { dispute: "" },
  payment = { payment: "" },
  held = { hold: "" };
const HELD = "heldpicture0000000000000",
  CASE = "childsafetycase000000000",
  LETTER = "letterofsomeone000000000",
  ASK = "asktoclose00000000000000",
  LOOK = "asktolookagain0000000000";
const review = REVIEWS[0].id,
  answer = HELP_MESSAGES.find(({ fromMaker }) => fromMaker)!.id;

/** Each address, the jobs it opens for in 2.4's table, and the ticks that open it for someone else. */
const checkers: Job[] = ["owner", "lead", "checker"];
const games = { jobs: checkers, tick: "to_check" } as const,
  reports = { jobs: checkers, tick: "safety" } as const;
const owner = { jobs: ["owner"] } as const;
const lookers = { jobs: ["owner", "lead", "checker", "help", "money"], tick: ["help", "safety"] } as const;
const chats = { jobs: ["owner", "lead", "help", "money"], tick: "help" } as const,
  HELP_CHAT = "helpchat0powers000000000";
const leads = { jobs: ["owner", "lead"] } as const,
  worker = "seed-staff-money";
const ADDRESSES: Record<
  string,
  { params?: Record<string, string>; jobs: readonly Job[]; tick?: Tick | readonly Tick[]; press?: object }
> = {
  "/staff": { jobs },
  "/staff/desk": { jobs },
  "/staff/find": lookers,
  "/staff/accounts/[id=id]": { params: { id: member }, ...lookers },
  "/staff/games": games,
  "/staff/games/[slug]": { params: { slug: waiting }, ...games },
  "/staff/games/[slug]/languages": { params: { slug: spoken }, ...games },
  "/staff/store/[listing=id]": { params: { listing: EXTRA_DRAFTS[0].id }, ...games },
  "/api/staff/listings/[listing=id]": {
    params: { listing: EXTRA_DRAFTS[0].id },
    ...games,
    press: { decision: "accepted" },
  },
  "/staff/reports": reports,
  "/staff/reports/look-again": reports,
  "/staff/reports/clip/[post=id]": { params: { post }, ...reports },
  "/api/staff/creators/posts/[post=id]": { params: { post }, ...reports, press: { leaveUp: true } },
  "/api/staff/appeals/[id=id]": { params: { id: LOOK }, ...reports, press: { do: "change", why: "Because." } },
  "/staff/reports/[slug]": { params: { slug }, ...reports },
  "/staff/reports/post/[kind=post]/[id=id]": { params: { kind: "review", id: review }, ...reports },
  "/staff/reports/help/[id=id]": { params: { id: answer }, ...reports },
  "/staff/reports/page/[handle]": { params: { handle: MAKERS[0].handle }, ...reports },
  "/api/staff/reports": { ...reports, press: { kind: "game", id: slug } },
  "/api/staff/reports/page/[handle]": {
    params: { handle: MAKERS[0].handle },
    ...reports,
    press: { do: "take-down", reason, version: "any" },
  },
  "/staff/held": reports,
  "/staff/child-safety": owner,
  "/staff/child-safety/[id=id]": { params: { id: CASE }, ...owner },
  "/api/staff/held": reports,
  "/api/staff/held/[id=id]": { params: { id: HELD }, ...reports, press: { do: "keep-out", reason } },
  "/api/staff/child-safety": {
    ...reports,
    press: { account: member, kind: "photo", key: "photos/fedcba9876543210.jpg", room: "find" },
  },
  "/api/staff/child-safety/[id=id]": { params: { id: CASE }, ...owner, press: { do: "report", number: "12345" } },
  "/staff/ai": { jobs: checkers },
  "/api/staff/ai/spot/[id=id]": { params: { id: "seedmodcall0xxxxxxxxxxxx" }, jobs: checkers, press: { agreed: true } },
  "/api/staff/ai/limit": { ...leads, tick: "set_up", press: { cents: 100_000, was: 500, why: "It ran out." } },
  "/api/staff/ai/again": { ...owner, press: { what: "staff" } },
  "/api/staff/ai/switches/[name]": { params: { name: "ai_looks" }, ...owner, press: { off: false } },
  "/api/staff/ai/ask": { jobs, press: { question: "How many reports are open?" } },
  "/api/staff/rooms": { jobs },
  "/staff/help": chats,
  "/staff/help/[chat=id]": { params: { chat: HELP_CHAT }, ...chats },
  "/api/staff/chats/[chat=id]": { params: { chat: HELP_CHAT }, ...chats, press: { do: "take", seen: "any" } },
  "/staff/money": { jobs: ["owner", "lead", "money", "read_only"], tick: "money" },
  "/staff/money/close": { jobs: ["owner", "lead", "money", "read_only"], tick: "money" },
  "/api/staff/money/months/[month=month]/check": {
    params: { month: "2026-11" },
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { last: null },
  },
  "/api/staff/money/months/[month=month]/file": {
    params: { month: "2026-11" },
    jobs: ["owner", "lead", "money", "read_only"],
    tick: "money",
    press: { save: true },
  },
  "/api/staff/money/months/[month=month]/final": {
    params: { month: "2026-11" },
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { check: "any", saw: [], alone: false },
  },
  "/staff/money/disputes": { jobs: ["owner", "lead", "money", "read_only"], tick: "money" },
  "/staff/money/disputes/[dispute=id]": {
    params: dispute,
    jobs: ["owner", "lead", "money", "read_only"],
    tick: "money",
  },
  "/api/staff/money/disputes/[dispute=id]": {
    params: dispute,
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { fight: "They played it." },
  },
  "/staff/money/fix": { jobs: ["owner", "lead", "money", "read_only"], tick: "money" },
  "/api/staff/money/fixes": {
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { against: "books", cents: 25, why: "A fee was wrong.", look: true },
  },
  "/staff/money/payday": { jobs: ["owner", "lead", "money", "read_only"], tick: "money" },
  "/api/staff/money/payday": {
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { code: "123456", alone: false },
  },
  "/api/staff/money/payday/[run=id]": {
    params: { run: "seednorun000xxxxxxxxxxxx" },
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { stop: true, why: "Because." },
  },
  "/api/staff/money/payouts/[payout=id]": {
    params: { payout: "seednopayout000xxxxxxxxx" },
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { look: true },
  },
  "/staff/money/people": { jobs: ["owner", "lead", "money", "read_only"], tick: "money" },
  "/api/staff/money/people/[id=id]/confirm": {
    params: { id: member },
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { ask: true },
  },
  "/staff/money/cash-out": { jobs: ["owner", "lead", "money", "read_only"], tick: "money" },
  "/api/staff/money/cash-out": {
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { cents: 100, way: "any", code: "123456", alone: false },
  },
  "/api/staff/money/cash-out/[run=id]": {
    params: { run: "seednorun000xxxxxxxxxxxx" },
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { stop: true, why: "Because." },
  },
  "/api/staff/money/way": { ...owner, press: { kind: "bank", code: "123456", alone: false } },
  "/api/staff/money/reserve": { ...owner, press: { costsCents: 0, backCents: 0 } },
  "/staff/money/payments/[payment=id]": {
    params: payment,
    jobs: ["owner", "lead", "money", "read_only"],
    tick: "money",
  },
  // It opens an account, so read only needs a tick that opens those.
  "/api/staff/money/payments/[payment=id]": {
    params: payment,
    jobs: ["owner", "lead", "money"],
    tick: ["money", "safety"],
    press: { why: "money" },
  },
  // A Checker holds money and sees none of the rest, and the money tick doesn't open what they hold.
  "/staff/money-held": { jobs: ["owner", "lead", "checker", "money"] },
  "/staff/money-held/plays": { jobs: ["owner", "lead", "checker", "money"] },
  "/api/staff/money/holds": {
    jobs: ["owner", "lead", "checker", "money"],
    press: { studio: member, month: "2026-11", reason: "check", note: "Because.", owed: 0 },
  },
  "/api/staff/money/plays": {
    jobs: ["owner", "lead", "checker", "money"],
    press: { studio: member, month: "2026-11", game: "any", account: "any", why: "money" },
  },
  "/api/staff/money/holds/[hold=id]": {
    params: held,
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { end: "pay", why: "Because.", code: "123456", alone: false },
  },
  "/staff/money/questions": { jobs: ["owner", "lead", "money", "read_only"], tick: "money" },
  "/api/staff/money/questions/[question=id]": {
    params: { question: "a".repeat(24) },
    jobs: ["owner", "lead", "money"],
    tick: "money",
    press: { answer: "Because." },
  },
  "/staff/numbers": owner,
  "/staff/letters": leads,
  "/staff/letters/[id=id]": { params: { id: LETTER }, ...leads },
  "/api/staff/letters/[id=id]": { params: { id: LETTER }, ...leads, press: { outcome: "answered", words: "Yes." } },
  "/staff/owner": owner,
  "/api/staff/owner/away": {
    ...owner,
    press: { do: "away", from: "2030-01-01", until: "2030-01-08", cover: "job-lead" },
  },
  "/api/staff/owner/invites": { ...owner, press: { do: "make", places: 5 } },
  "/staff/set-up": { jobs: ["owner", "lead"], tick: "set_up" },
  "/api/staff/switches/[name]": {
    params: { name: "new_games" },
    ...leads,
    tick: "set_up",
    press: { off: true, reason: "flood" },
  },
  "/staff/record": { jobs },
  "/api/staff/record": { jobs, press: { first: "any", last: "any", count: 1 } },
  "/staff/people": leads,
  "/staff/people/[id=id]": { params: { id: worker }, ...leads },
  "/staff/people/[id=id]/first-week": { params: { id: WEEK_PERSON.id }, ...leads },
  "/staff/first-week": { jobs },
  "/staff/practice": { jobs },
  "/staff/how": { jobs },
  "/staff/how/[page]": { params: { page: "held" }, jobs },
  "/api/staff/how/[page]": {
    params: { page: "held" },
    ...leads,
    press: { do: "edit", body: "Ask a Lead.", since: null },
  },
  "/api/staff/look-over/[id=id]": { params: { id: "seedmodrecord14xxxxxxxxx" }, ...leads, press: { agreed: true } },
  "/api/staff/practice": { jobs, press: { case: "any", call: "leave" } },
  "/api/staff/people": { ...leads, press: { account: member, job: "help" } },
  "/api/staff/people/[id=id]": {
    params: { id: worker },
    ...leads,
    press: { do: "end", reason: "left", version: "any" },
  },
  "/api/staff/find": { ...lookers, press: { q: "+1 312 555 0100" } },
  "/api/staff/accounts/[id=id]/details": { params: { id: member }, ...lookers, press: { why: "help" } },
  "/api/staff/accounts/[id=id]/happened": { params: { id: member }, ...lookers },
  "/api/staff/accounts/[id=id]/standing": {
    params: { id: member },
    ...reports,
    press: { do: "strike", reason, note: "", step: "warning" },
  },
  "/staff/safety": reports,
  "/api/staff/asks": { jobs: checkers, press: { kind: "ban", account: member, reason, why: "Because." } },
  // Someone who may ask but not answer can still take back what they asked.
  "/api/staff/asks/[id=id]": { params: { id: ASK }, jobs: checkers, press: { do: "yes" } },
  "/api/staff/accounts/[id=id]/refund": {
    params: { id: member },
    jobs: ["owner", "lead", "help", "money"],
    tick: "help",
    press: { payment: "pay-2-" + member, reason, step: "refund" },
  },
  "/api/staff/notes": { ...lookers, press: { account: member, words: "Because." } },
  "/api/staff/games/[slug]": { params: { slug: waiting }, ...games, press: { do: "take-down", reason: "Because." } },
  "/api/staff/games/[slug]/store": { params: { slug: waiting }, ...reports, press: { off: true, why: "Because." } },
  "/api/staff/reports/[slug]": { params: { slug }, ...reports, press: { do: "leave-up" } },
  "/api/staff/posts/[kind=post]/[id=id]": {
    params: { kind: "review", id: review },
    ...reports,
    press: { action: "take-down", reason, version: "any" },
  },
  "/api/staff/help/[message=id]": { params: { message: answer }, ...reports, press: { decision: "take_down", reason } },
};

let database: TestDatabase, db: TestDatabase["prisma"];
const people: Person[] = [
  ...jobs.map(job => ({ id: "job-" + job, job, ticks: [] })),
  { id: "ticked-games", job: "help", ticks: ["to_check"] },
  { id: "ticked-reports", job: "read_only", ticks: ["safety"] },
  { id: "ticked-rest", job: "help", ticks: ["help", "money", "record", "set_up"] },
];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  const at = new Date();
  // There is one Owner at a time, and here it is someone these tests set up.
  await db.staffMember.updateMany({ where: { job: "owner" }, data: { endedAt: at } });
  for (const { id, job, ticks } of people)
    await db.user.create({
      data: {
        id,
        name: id,
        email: id + "@example.test",
        staffAssignments: { create: rolesOf(job, ticks).map(role => ({ role })) },
      },
    });
  await db.languageDraft.update({
    where: { id: LANGUAGES.draft.id },
    data: { state: "waiting", version: 1, sentAt: at },
  });
  dispute.dispute = (await disputed(db)).id;
  payment.payment = (await db.moneyDispute.findUniqueOrThrow({ where: { id: dispute.dispute } })).moneyInId;
  held.hold = (
    await db.moneyHold.create({
      data: {
        studioUserId: member,
        period: "2026-11",
        cents: 100,
        says: "Because.",
        byId: "job-checker",
        at,
        parts: { create: { userId: member, cents: 100 } },
      },
    })
  ).id;
  const by = { userId: "job-help", madeAt: at, changedAt: at, reason };
  await db.gameReport.create({ data: { ...by, gameId: GAMES[0].id } });
  await db.pageReport.create({ data: { ...by, pageUserId: MAKERS[0].id } });
  await db.reviewReport.create({ data: { ...by, reviewId: review, onAnswer: false } });
  await db.helpReport.create({ data: { ...by, messageId: answer } });
  await db.creatorReport.create({
    data: { userId: member, postId: post, reason: "copied", madeAt: at, changedAt: at },
  });
  await db.mediaCheck.create({
    data: {
      id: HELD,
      ownerId: "seed-member-one",
      kind: "photo",
      key: "photos/0123456789abcdef.jpg",
      state: "held",
      at,
    },
  });
  await db.letter.create({
    data: {
      id: LETTER,
      sentAs: crypto.randomUUID(),
      kind: "privacy",
      email: "sam@example.test",
      language: "en",
      words: "What do you keep?",
      details: {},
      at,
    },
  });
  await db.childSafetyCase.create({
    data: {
      id: CASE,
      kind: "photo",
      subjectId: "gone",
      key: "photos/fedcba9876543210.jpg",
      lockedKey: "locked/one.jpg",
      sentAt: at,
      wasUp: true,
      uploaderId: member,
      facts: { name: "Test", signIns: [], joined: at.toISOString() },
      lockedAt: at,
      lockedById: "job-checker",
      settledAt: at,
    },
  });
  await db.rukenChat.create({
    data: {
      id: HELP_CHAT,
      userId: member,
      state: "waiting",
      why: "asked",
      waitsAt: at,
      madeAt: at,
      lastAt: at,
      messages: { create: { writer: "member", words: "Hi", madeAt: at } },
    },
  });
  await db.staffAsk.create({
    data: {
      id: ASK,
      kind: "ban",
      subjectKind: "account",
      subjectId: member,
      why: "Because.",
      askedById: "job-checker",
      askedAt: at,
    },
  });
  const { id: subjectId } = await db.pageTakedown.create({
    data: { pageUserId: member, reason, byId: "job-owner", at },
  });
  await db.appeal.create({
    data: {
      id: LOOK,
      userId: member,
      subjectKind: "page",
      subjectId,
      words: "Because.",
      askedAt: at,
      firstCallById: "job-owner",
    },
  });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const ticked = (tick: Tick | readonly Tick[] = [], ticks: readonly Tick[]) =>
  [tick].flat().some(one => ticks.includes(one));
/** What an address answers someone. Kit turns what a load throws into the answer, and this reads it the same way. */
async function visit(address: string, person: Person | null, body?: object) {
  const { params = {} } = ADDRESSES[address]!,
    api = address.startsWith("/api/");
  const route = await import(`../../../src/routes${address}/+${api ? "server" : "page.server"}.ts`);
  const url = new URL(origin),
    userId = person?.id ?? "seed-member-one";
  const request = new Request(
    url,
    body && {
      method: "POST",
      body: JSON.stringify(body),
      headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    },
  );
  const event = {
    request,
    url,
    params,
    locals: {
      root,
      viewer: { userId, ageBand: "adult" },
      staff: person && {
        userId,
        sessionId: userId + "-staff",
        job: person.job,
        ticks: person.ticks,
        firstWeek: false,
        solo: false,
      },
    },
  };
  return databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      try {
        const said = await (body ? (route.POST ?? route.PUT) : (route.GET ?? route.load))(event);
        return said instanceof Response ? said : Response.json(said);
      } catch (cause) {
        const { status, location } = cause as { status?: number; location?: string };
        if (!status) throw cause;
        return new Response(null, { status, headers: { ...(location && { location }) } });
      }
    },
  });
}

it("names every staff address on disk but the door", () => {
  const found = readdirSync("src/routes", { recursive: true, encoding: "utf8" })
    .map(path => "/" + path.replaceAll("\\", "/"))
    .filter(path => /^\/(?:api\/)?staff\/(?:.*\/)?\+(?:page\.server|server)\.ts$/.test(path))
    .map(path => path.slice(0, path.lastIndexOf("/")));
  expect(found.filter(address => address !== "/staff/sign-in").sort()).toEqual(Object.keys(ADDRESSES).sort());
});

for (const [address, { jobs: open, tick, press }] of Object.entries(ADDRESSES)) {
  it.each(people)(address + " for $job with $ticks", async person => {
    const allowed = open.includes(person.job) || ticked(tick, person.ticks);
    if (!press || address.endsWith("[slug]")) {
      const { status, headers } = await visit(address, person);
      expect(status).toBe(!allowed ? 404 : address === "/staff" ? 303 : 200);
      if (address === "/staff") expect(headers.get("location")).toBe("/staff/desk");
    }
    if (!press) return;
    // An empty order is refused for what it says once the power lets it in, so nothing here changes a row.
    const pressed = await visit(address, person, {});
    expect(allowed ? [400, 409] : [404]).toContain(pressed.status);
    if (!allowed) expect(await pressed.text()).toBe("");
  });
}

it("a press by a job without the power changes nothing, and neither does a member's", async () => {
  const rows = async () =>
    JSON.stringify([
      await db.game.findMany({
        where: { slug: { in: [slug, waiting] } },
        orderBy: { id: "asc" },
        select: { state: true, changedAt: true },
      }),
      await db.playerReview.findUnique({ where: { id: review } }),
      await db.helpMessage.findUnique({ where: { id: answer } }),
      await db.mediaCheck.findMany(),
      await db.childSafetyCase.findMany(),
      await db.moderationNotice.count(),
      await db.gameReport.count(),
      await db.pageReport.count(),
      await db.pageTakedown.count(),
      await db.reviewReport.count(),
      await db.helpReport.count(),
      await db.gameReview.count(),
      await db.staffRecord.count(),
      await db.staffNote.count(),
      await db.staffMember.findMany({ orderBy: { userId: "asc" } }),
      await db.staffAssignment.count(),
      await db.commandReceipt.count(),
      await db.accountStrike.count(),
      await db.accountHold.count(),
      await db.aiSpotCheck.count(),
      Number((await db.aiBudget.findFirstOrThrow({ orderBy: { month: "desc" } })).limitMicros),
      await db.staffAsk.findMany({ orderBy: { id: "asc" } }),
      await db.staffAway.count(),
      await db.invite.count(),
      await db.bannedPhone.count(),
      await db.gameStoreOff.count(),
      await db.moneyDispute.findMany(),
      await db.disputeFight.count(),
      await db.moneyHold.findMany(),
      await db.appeal.findMany({ orderBy: { id: "asc" } }),
      await db.creatorReport.findMany({ orderBy: { id: "asc" } }),
      await db.rukenChat.findMany({ include: { messages: true } }),
    ]);
  const before = await rows();
  for (const [address, { press, jobs: open, tick }] of Object.entries(ADDRESSES)) {
    if (!press) continue;
    for (const who of [null, ...people.filter(({ job, ticks }) => !open.includes(job) && !ticked(tick, ticks))])
      expect((await visit(address, who, press)).status, address + " " + who?.id).toBe(404);
  }
  expect(await rows()).toBe(before);
});

it("tells a staff account with no session so, and a member nothing", async () => {
  const press = async (userId: string) => {
    const { POST } = await import("../../../src/routes/api/staff/games/[slug]/+server.ts");
    const url = new URL(origin),
      request = new Request(url, { method: "POST", body: "{}", headers: { origin } });
    return databasePerRequest(
      () => db,
      () => {},
    )({
      event: {} as never,
      resolve: async () =>
        POST({ request, url, params: { slug: waiting }, locals: { root, viewer: { userId }, staff: null } } as never),
    });
  };
  expect([(await press("job-checker")).status, (await press("seed-member-one")).status]).toEqual([401, 404]);
});

// The roles from before the portal, and the job each one becomes at set-up.
it.each([
  ["owner", "owner"],
  ["head_curator", "lead"],
  ["curator", "checker"],
  ["moderator", "checker"],
  ["support", "help"],
  ["finance", "money"],
] as const)(
  "someone who was %s sets up as %s and opens every room listed for that job, and no other",
  async (role, job) => {
    const id = "was-" + role,
      sessionId = id + "-session",
      clock = new TestClock(new Date().toISOString()),
      at = new Date(clock.epochMs());
    const rows = accessRows(clock, db),
      key = new Uint8Array(32).fill(7);
    await db.user.create({
      data: {
        id,
        name: id,
        email: id + "@example.test",
        staffAssignments: { create: { role } },
        sessions: { create: { id: sessionId, token: id, createdAt: at, expiresAt: new Date(at.getTime() + 864e5) } },
      },
    });
    const secret = await rows.setUpSecret(id, sessionId, key);
    const door = await rows.finishSetUp(id, sessionId, await codeAt(secret!, clock.epochMs()), key);
    if (door.outcome !== "in") throw new Error(door.outcome);
    const staff = (await rows.session(door.token, { userId: id, sessionId }, true))!;
    expect(staff.job).toBe(job);

    // What the room list shows them, against every room that has a page.
    const pages = Object.keys(ADDRESSES);
    let listed: string[] = [],
      alone: string[] = [];
    const list = async (firstWeek: boolean) =>
      (
        await shellOf(pages)({ staff: { ...staff, firstWeek }, viewer: { name: id }, open: () => true } as never)
      ).rooms.map(({ href }) => href);
    await databasePerRequest(
      () => db,
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        listed = await list(true);
        alone = await list(false);
        return new Response();
      },
    });
    // They come with a role from before, so they work alone, and the rooms of a first week aren't listed.
    expect(staff.firstWeek).toBe(false);
    expect(alone).toEqual(listed.filter(address => address !== "/staff/first-week" && address !== "/staff/practice"));
    const rooms = (Object.keys(ROOMS) as Room[]).map(roomAddress).filter(address => pages.includes(address));
    expect(rooms).toContain("/staff/games");
    for (const address of rooms) {
      const { status } = await visit(address, { id, job: staff.job, ticks: staff.ticks });
      expect(status, address).toBe(listed.includes(address) ? 200 : 404);
    }
  },
);

it("sends a game back with a full note on every part", async () => {
  const address = "/api/staff/games/[slug]",
    checker = people.find(({ id }) => id === "job-checker")!,
    note = "字".repeat(NOTE_LETTERS);
  await atWork(db, checker.id, checker.job);
  const { version } = await (await visit(address, checker)).json();
  const sent = await visit(address, checker, {
    do: "send-back",
    version,
    reason: "",
    parts: GAME_PARTS.map(part => ({ part, reason: SOMETHING_ELSE, note })),
  });
  expect(sent.status).toBe(200);
  const { parts } = await db.gameReview.findFirstOrThrow({
    where: { game: { slug: waiting } },
    orderBy: { decidedAt: "desc" },
    include: { parts: true },
  });
  expect(parts.map(one => [one.part, one.note]).sort()).toEqual(GAME_PARTS.map(part => [part, note]).sort());
});
