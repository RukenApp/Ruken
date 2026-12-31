import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { letterHour } from "../../../src/features/letters/letters.ts";
import type { LetterList, LetterView } from "../../../src/features/staff/rooms/letters.browser.ts";
import { addWords } from "../../../src/lib/words/languages.ts";
import { words as es } from "../../../src/lib/words/contact/es.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { MailMessage } from "../../../src/lib/server/mail.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Writing to Ruken without an account, from the form to the answer: what is kept, who hears of it, and when it is deleted.
setDefaultTimeout(60_000);
const origin = "https://example.test",
  HOUR = 3_600_000,
  YEAR = 365 * 24 * HOUR;
let database: TestDatabase,
  db: TestDatabase["prisma"],
  sent: MailMessage[] = [],
  works = true,
  later: (() => Promise<void>)[] = [];
const root = {
  auth: { baseURL: origin, production: false },
  language: "es",
  mailer: {
    send: async (mail: MailMessage) => {
      sent.push(mail);
      return works;
    },
  },
  runInBackground: (task: () => Promise<void>) => void later.push(task),
};

const inDatabase = async <T>(run: () => Promise<T>): Promise<T> => {
  let answer: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await run();
      return new Response();
    },
  });
  return answer!;
};
const request = (method: string, body: object, key: string = crypto.randomUUID(), from = origin) =>
  new Request(origin, {
    method,
    body: JSON.stringify(body),
    headers: { origin: from, "content-type": "application/json", "idempotency-key": key },
  });

async function write(
  body: object,
  { key, from, place = "203.0.113.9" }: { key?: string; from?: string; place?: string } = {},
) {
  const { POST } = await import("../../../src/routes/api/contact/+server.ts");
  return inDatabase(async () => {
    const event = {
      request: request("POST", body, key, from),
      url: new URL(origin),
      locals: { root },
      getClientAddress: () => place,
    };
    const response = await POST(event as never);
    for (const task of later.splice(0)) await task();
    return response;
  });
}
const staff = (job: string) => ({
  root,
  viewer: { userId: "job-" + job },
  staff: { userId: "job-" + job, sessionId: "job-" + job + "-staff", job, ticks: [], firstWeek: false, solo: false },
});
const list = async () => {
  const { load } = await import("../../../src/routes/staff/letters/+page.server.ts");
  return inDatabase(
    async () => ((await load({ params: {}, locals: staff("lead") } as never)) as { view: LetterList }).view,
  );
};
const answer = async (id: string, body: object, { job = "lead", key }: { job?: string; key?: string } = {}) => {
  const { PUT } = await import("../../../src/routes/api/staff/letters/[id=id]/+server.ts");
  return inDatabase(async () =>
    PUT({ request: request("PUT", body, key), url: new URL(origin), params: { id }, locals: staff(job) } as never),
  );
};
const hour = () => inDatabase(() => letterHour(root as never));

const picture = {
  kind: "private-picture",
  where: "ruken.io/@someone",
  name: "Sam Reed",
  email: "sam@example.test",
  sworn: ["about_me", "no_yes"],
};
const question = { kind: "privacy", words: "What do you keep about me?", email: "sam@example.test", sworn: [] };

beforeAll(async () => {
  addWords({ "./contact/es.ts": es });
  database = await startTestDatabase();
  db = database.prisma;
  for (const job of ["owner", "lead"] as const)
    await db.user.create({
      data: {
        id: "job-" + job,
        name: job,
        email: job + "@example.test",
        emailVerified: true,
      },
    });
  for (const job of ["owner", "lead"] as const) await atWork(db, "job-" + job, job);
});
afterAll(() => database.stop());
beforeEach(async () => {
  await db.letter.deleteMany();
  await db.rateLimit.deleteMany();
  [sent, works, later] = [[], true, []];
});

it("keeps a private picture's request with 48 hours to it, tells the writer nothing they typed, and tells the Owner nothing at all of it", async () => {
  const response = await write(picture);
  expect(response.status).toBe(200);
  const { number } = (await response.json()) as { number: string };
  const [kept] = await db.letter.findMany();
  expect(kept).toMatchObject({
    kind: "private-picture",
    name: "Sam Reed",
    language: "es",
    details: { sworn: picture.sworn },
  });
  expect(kept!.dueAt!.getTime() - kept!.at.getTime()).toBe(48 * HOUR);
  expect(number.replace("-", "").toLowerCase()).toBe(kept!.id.slice(-8));
  const [toThem, toOwner] = sent;
  expect(toThem).toMatchObject({ to: "sam@example.test", subject: "Ruken recibió tu mensaje" });
  expect(toThem!.text).toContain(number);
  expect(toOwner!.to).toBe("owner@example.test");
  expect(toOwner!.text).toContain(origin + "/staff/letters");
  expect(toThem!.text + toOwner!.text).not.toMatch(/Sam|someone@|@someone/);
  expect(sent).toHaveLength(2);
  expect(kept!.id).toMatch(/^[a-z][a-z0-9]{23}$/);
});

it("keeps one message however often it is sent with the same receipt", async () => {
  const key = crypto.randomUUID(),
    first = await (await write(question, { key })).json();
  expect(await (await write(question, { key })).json()).toEqual(first);
  expect(await db.letter.count()).toBe(1);
  expect(sent).toHaveLength(2);
  // Other words with that receipt are not that message, and the writer has to hear so.
  expect((await write({ ...question, words: "And delete it." }, { key })).status).toBe(409);
  expect(await db.letter.count()).toBe(1);
});

it("takes nothing from another site, nothing broken, and only so much from one place", async () => {
  expect((await write(question, { from: "https://evil.test" })).status).toBe(403);
  expect((await write({ ...picture, sworn: [] })).status).toBe(400);
  expect((await write(question, { key: "once" })).status).toBe(400);
  expect(await db.letter.count()).toBe(0);
  expect((await write({ ...question, email: "x<sam@example.test>" })).status).toBe(400);
  for (let i = 0; i < 10; i++)
    expect((await write({ ...question, email: i % 2 ? "sam@example.test" : `sam+${i}@example.test` })).status).toBe(
      200,
    );
  const over = await write(question);
  expect([over.status, Number(over.headers.get("retry-after")) > 0]).toEqual([429, true]);
  expect((await write(question, { place: "198.51.100.7" })).status).toBe(200);
  // One address hears of three a day, so nobody can fill a mailbox with it.
  expect(sent.filter(({ to }) => to.startsWith("sam"))).toHaveLength(3);
});

it("tells the Owner again each hour until the email goes, and twice a day once a day is left of the 48 hours", async () => {
  works = false;
  await write(picture);
  sent = [];
  await hour();
  expect(sent).toHaveLength(1);
  works = true;
  await hour();
  await hour();
  expect(sent).toHaveLength(2);
  await db.letter.updateMany({ data: { dueAt: new Date(Date.now() + 23 * HOUR) } });
  await hour();
  await hour();
  expect(sent.map(({ subject }) => subject).slice(2)).toEqual(["A private picture still waits"]);
  await db.letter.updateMany({
    data: { dueAt: new Date(Date.now() - HOUR), remindedAt: new Date(Date.now() - 12 * HOUR) },
  });
  await hour();
  expect(sent.at(-1)!.text).toContain("are over");
  expect(sent).toHaveLength(4);
});

it("tells the Owner once of something locked for child safety", async () => {
  const at = new Date();
  await db.childSafetyCase.create({
    data: {
      kind: "photo",
      subjectId: "gone",
      key: "photos/fedcba9876543210.jpg",
      lockedKey: "locked/one.jpg",
      sentAt: at,
      wasUp: true,
      uploaderId: "job-lead",
      facts: {},
      lockedAt: at,
      lockedById: "job-lead",
    },
  });
  await hour();
  await hour();
  expect(sent.map(({ to, subject }) => [to, subject])).toEqual([
    ["owner@example.test", "Something was locked for child safety"],
  ]);
});

it("shows staff what has a time to keep first, and closes one with an email in the writer's language and a line in the record", async () => {
  await write(question);
  await write(picture);
  const { rows } = await list();
  expect(rows.map(({ kind }) => kind)).toEqual(["private-picture", "privacy"]);
  const { id } = rows[0]!,
    key = crypto.randomUUID(),
    body = { outcome: "took_down", words: "We took it down." };
  expect((await answer(id, { ...body, outcome: "answered" })).status).toBe(400);
  expect((await answer(id, { ...body, words: " " })).status).toBe(400);
  expect((await answer(id, body, { job: "checker" })).status).toBe(404);
  sent = [];
  const closed = (await (await answer(id, body, { key })).json()) as LetterView & { told: boolean };
  expect(closed).toMatchObject({ outcome: "took_down", answer: "We took it down.", told: true, name: "Sam Reed" });
  expect(sent).toMatchObject([{ to: "sam@example.test", subject: "Ruken respondió a tu mensaje" }]);
  // The same press again sends no second email, and somebody else's is too late.
  expect((await answer(id, body, { key })).status).toBe(200);
  expect((await answer(id, body, { job: "owner" })).status).toBe(409);
  expect(sent).toHaveLength(1);
  const lines = await db.staffRecord.findMany({ where: { action: "letter.answer" } });
  expect(lines).toHaveLength(1);
  expect(JSON.stringify(lines)).not.toMatch(/Sam|example\.test/);
});

it("says when the answer's email didn't go", async () => {
  await write(question);
  const { id } = (await db.letter.findFirst())!;
  works = false;
  const key = crypto.randomUUID(),
    body = { outcome: "answered", words: "Here it is." };
  expect(await (await answer(id, body, { key })).json()).toMatchObject({ told: false });
  // Sent again it still says so, as nothing went.
  works = true;
  expect(await (await answer(id, body, { key })).json()).toMatchObject({ told: false });
});

it("asks the writer something and leaves it open, with its time still running", async () => {
  await write(picture);
  const { id, dueAt } = (await db.letter.findFirst())!;
  sent = [];
  const open = (await (await answer(id, { outcome: "asked", words: "Which clip is it?" })).json()) as LetterView;
  expect(open).toMatchObject({ asked: "Which clip is it?", answeredAt: null, dueAt: dueAt!.toISOString(), told: true });
  expect(sent).toMatchObject([{ to: "sam@example.test", subject: "Ruken tiene una pregunta sobre tu mensaje" }]);
  expect(sent[0]!.text).toContain(open.number);
  expect((await list()).rows).toMatchObject([{ id, answeredAt: null }]);
  expect((await answer(id, { outcome: "took_down", words: "We took it down." })).status).toBe(200);
});

it("deletes an answered one after a year, or three for what a court can ask about, and never one that waits", async () => {
  const at = new Date(Date.now() - 4 * YEAR);
  const row = (kind: string, years: number | null) => ({
    id: kind.replace("-", "") + String(years),
    sentAs: crypto.randomUUID(),
    kind,
    email: "sam@example.test",
    language: "en",
    details: {},
    at,
    toldAt: at,
    ...(years !== null && {
      answeredAt: new Date(Date.now() - years * YEAR - HOUR),
      outcome: "answered",
      answer: "Done.",
    }),
  });
  await db.letter.createMany({
    data: [row("other", 0), row("other", 1), row("other", null), row("copying", 1), row("copying", 3)],
  });
  await hour();
  expect((await db.letter.findMany({ orderBy: { id: "asc" } })).map(({ id }) => id)).toEqual([
    "copying1",
    "other0",
    "othernull",
  ]);
});

it("offers the inbox only to someone signed in, and only where questions to Ruken are open", async () => {
  const { load } = await import("../../../src/routes/(public)/contact/+page.server.ts");
  const offers = (viewer: object | null, production: boolean) =>
    load({ locals: { viewer, root: { ...root, auth: { ...root.auth, production } } } } as never);
  expect(offers({ userId: "job-lead" }, false)).toEqual({ chat: true });
  expect(offers(null, false)).toEqual({ chat: false });
  // It isn't open on ruken.io yet (HELP_CHAT_SINCE).
  expect(offers({ userId: "job-lead" }, true)).toEqual({ chat: false });
});
