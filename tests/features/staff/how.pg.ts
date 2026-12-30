import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { may, type StaffJob, type Tick } from "../../../src/features/staff/jobs.ts";
import { HOW_LONGEST, type HowView } from "../../../src/features/staff/rooms/how.browser.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { pickStaffWords } from "../../../src/lib/words/staff/index.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// How we do it: a page for each room, changed by hand or as our AI suggests (staff spec, section 7.7). Nothing is seeded
// here, as nothing is on the live database.
setDefaultTimeout(60_000);
const origin = "https://example.test",
  words = pickStaffWords("en"),
  { first, harm } = words.how;
const jobs = ["owner", "lead", "checker", "help", "money", "read_only"] as const;
let database: TestDatabase, db: TestDatabase["prisma"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const job of jobs) {
    await db.user.create({ data: { id: job, name: job, email: job + "@example.test" } });
  }
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await db.staffHowTo.deleteMany();
  for (const job of jobs) await atWork(db, job, job);
});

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
const looker = { name: "off" };
/** The day the Privacy page covers a lock of a post, or null while it doesn't. */
let postLockSince: string | null = null;
const locals = (job: StaffJob, ticks: Tick[] = []) => ({
  root: { auth: { production: false }, looker, looks: { postLockSince } },
  viewer: { userId: job },
  staff: { userId: job, sessionId: job + "-staff", job, ticks, firstWeek: false, solo: false },
});
const read = async (job: StaffJob, page?: string, ticks: Tick[] = []) => {
  const { load } =
    page === undefined
      ? await import("../../../src/routes/staff/how/+page.server.ts")
      : await import("../../../src/routes/staff/how/[page]/+page.server.ts");
  return inside(
    async () => ((await load({ locals: locals(job, ticks), params: { page } } as never)) as { view: HowView }).view,
  );
};
const press = async (job: StaffJob, page: string, body: object, key: string = crypto.randomUUID()) => {
  const { PUT } = await import("../../../src/routes/api/staff/how/[page]/+server.ts"),
    url = new URL(origin);
  const request = new Request(url, {
    method: "PUT",
    body: JSON.stringify(body),
    headers: { origin, "content-type": "application/json", "Idempotency-Key": key },
  });
  return inside(async () => PUT({ request, url, params: { page }, locals: locals(job) } as never));
};
const pageOf = (view: HowView, slug: string) => view.pages.find(page => page.slug === slug)!;
const suggest = async (slug: string, body: string) =>
  (
    await db.staffHowToSuggestion.create({
      data: { page: { connect: { slug } }, body, aiCallId: "call", state: "open", at: new Date() },
    })
  ).id;
/** A page someone has changed, and when, as a press sends it back. */
const written = async (slug: string, body: string) => {
  const changedAt = new Date(Date.now() - 1000);
  await db.staffHowTo.create({ data: { slug, room: slug, title: slug, body, changedById: "owner", changedAt } });
  return changedAt.toISOString();
};
const lines = () =>
  db.staffRecord.findMany({
    where: { room: "how" },
    orderBy: { at: "asc" },
    select: { action: true, actorId: true, subjectKind: true, subjectId: true },
  });
const nothingMore = async (work: () => Promise<Response>, status: number) => {
  const all = async () => [
      await db.staffHowTo.findMany(),
      await db.staffHowToSuggestion.findMany(),
      await db.staffRecord.count(),
    ],
    before = await all();
  const answer = await work();
  expect(answer.status).toBe(status);
  expect(await all()).toEqual(before);
  return answer;
};

it("names the lock of a post on the page about Held only once staff can lock one", async () => {
  const held = async () => (await read("checker")).pages.find(({ slug }) => slug === "held")!.body.split("\n");
  expect(await held()).toEqual([...first.held.steps, ...harm.closed]);
  try {
    postLockSince = "2027-01-31";
    expect(await held()).toEqual([...first.held.steps, ...harm.open]);
  } finally {
    postLockSince = null;
  }
});

it("shows everyone each page as it was first written, opened at one about their own rooms", async () => {
  for (const job of jobs) {
    const view = await read(job);
    expect(view.pages.map(({ title, body, changed }) => ({ title, steps: body.split("\n"), changed }))).toEqual(
      [first.games, first.reports, first.held, first.safety, first.set_up].map(one => ({
        title: one.title,
        steps: [...one.steps, ...(one === first.held ? harm.closed : [])],
        changed: null,
      })),
    );
    expect([view.open, view.mayChange, view.mayDecide]).toEqual([
      "to-check",
      may(job, [], "handbook"),
      job === "owner",
    ]);
  }
  expect((await read("help", undefined, ["safety"])).open).toBe("reports");
  expect((await read("help", "set-up")).open).toBe("set-up");
  for (const page of ["games", "constructor", ""]) expect(read("owner", page)).rejects.toMatchObject({ status: 404 });
});

it("keeps what a Lead or the owner writes, one step on each line, with a line that says which page", async () => {
  const before = await db.staffRecord.count(),
    key = crypto.randomUUID(),
    body = { do: "edit", body: "  Ask first.\n\n Then press. ", since: null };
  const answer = await press("lead", "set-up", body, key);
  expect(answer.status).toBe(200);
  expect(pageOf((await answer.json()) as HowView, "set-up")).toMatchObject({
    body: "Ask first.\nThen press.",
    changed: { by: "lead" },
    title: "Set up",
  });
  // The same press sent again is one change.
  expect((await press("lead", "set-up", body, key)).status).toBe(200);
  expect(await lines()).toEqual([{ action: "how.edit", actorId: "lead", subjectKind: "how", subjectId: "set-up" }]);
  expect(await db.staffRecord.count()).toBe(before + 1);
  const { at } = pageOf(await read("checker"), "set-up").changed!;
  expect((await press("owner", "set-up", { do: "edit", body: "Ask the owner.", since: at })).status).toBe(200);
  expect(pageOf(await read("checker"), "set-up")).toMatchObject({ body: "Ask the owner.", changed: { by: "owner" } });
  // Nothing but the page's name is in the record, and its words are on no line.
  const { load } = await import("../../../src/routes/staff/record/+page.server.ts");
  const record = (await inside(
    async () => await load({ locals: locals("owner"), url: new URL(origin), params: {} } as never),
  )) as { view: { lines: { action: string; about: unknown }[] } };
  expect(record.view.lines.find(({ action }) => action === "how.edit")!.about).toEqual({ kind: "how", name: "Set up" });
});

it("changes nothing for an old page, and answers with the page as it is now", async () => {
  const since = await written("held", "One.");
  for (const old of [null, new Date(0).toISOString()]) {
    const { says, now } = (await (
      await nothingMore(() => press("lead", "held", { do: "edit", body: "Two.", since: old }), 409)
    ).json()) as { says: string; now: HowView };
    expect(says).toBe(words.shell.fresh);
    expect(pageOf(now, "held").body).toBe("One.");
  }
  // Two people at once: one of them is told.
  for (const [slug, from] of [
    ["held", since],
    ["reports", null],
  ] as const) {
    const both = await Promise.all(
      (["lead", "owner"] as const).map(job => press(job, slug, { do: "edit", body: job, since: from })),
    );
    expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(pageOf(await read("lead"), slug).body).toBe(both[0]!.status === 200 ? "lead" : "owner");
  }
});

it("lets only the owner answer a suggestion, and only someone who may change a page see one", async () => {
  const since = await written("safety", "One.\nTwo."),
    id = await suggest("safety", "One.\nThree.");
  expect(pageOf(await read("checker"), "safety").suggestion).toBeNull();
  expect(pageOf(await read("lead"), "safety").suggestion).toEqual({ id, body: "One.\nThree." });
  await nothingMore(() => press("lead", "safety", { do: "take", suggestion: id, since }), 404);
  await nothingMore(() => press("lead", "safety", { do: "leave", suggestion: id }), 404);
  await nothingMore(() => press("checker", "safety", { do: "edit", body: "Mine.", since }), 404);
  // It is a suggestion for that page only, and for the page as the owner saw it.
  await nothingMore(() => press("owner", "held", { do: "leave", suggestion: id }), 409);
  await nothingMore(
    () => press("owner", "safety", { do: "take", suggestion: id, since: new Date(0).toISOString() }),
    409,
  );
  const after = pageOf(
    (await (await press("owner", "safety", { do: "take", suggestion: id, since })).json()) as HowView,
    "safety",
  );
  expect(after).toMatchObject({ body: "One.\nThree.", suggestion: null, changed: { by: "owner" } });
  expect(await db.staffHowToSuggestion.findUniqueOrThrow({ where: { id } })).toMatchObject({
    state: "taken",
    decidedById: "owner",
  });
  await nothingMore(() => press("owner", "safety", { do: "take", suggestion: id, since: after.changed!.at }), 409);
  // Saying no leaves the page, and brings the next one.
  const [no, next] = [await suggest("safety", "Four."), await suggest("safety", "Five.")];
  const left = pageOf(
    (await (await press("owner", "safety", { do: "leave", suggestion: no })).json()) as HowView,
    "safety",
  );
  expect(left).toMatchObject({ body: "One.\nThree.", changed: after.changed, suggestion: { id: next } });
  expect((await lines()).filter(({ subjectId }) => subjectId === "safety").map(({ action }) => action)).toEqual([
    "how.take",
    "how.leave",
  ]);
});

it("refuses anything that isn't one whole change", async () => {
  const since = await written("held", "One.");
  for (const body of [
    { do: "edit", body: " \n ", since },
    { do: "edit", body: "a".repeat(HOW_LONGEST + 1), since },
    { do: "edit", body: "a\0", since },
    { do: "edit", body: "Two." },
    { do: "edit", body: "Two.", since: "never" },
    { do: "edit", body: "Two.", since, title: "Mine" },
    { do: "take", suggestion: "x", since: null },
    { do: "leave", suggestion: "a b" },
    { do: "other" },
    {},
  ])
    await nothingMore(() => press("owner", "held", body), 400);
  await nothingMore(() => press("owner", "__proto__", { do: "edit", body: "Two.", since: null }), 404);
  // The longest page there can be fits in one press.
  expect((await press("owner", "held", { do: "edit", body: "字".repeat(HOW_LONGEST), since })).status).toBe(200);
});

it("has no page for someone in danger before the owner said yes to it, and then keeps it like the rest", async () => {
  await expect(read("owner", "in-danger")).rejects.toMatchObject({ status: 404 });
  await nothingMore(() => press("lead", "in-danger", { do: "edit", body: "One.", since: null }), 404);
  looker.name = "vendor";
  await expect(read("owner", "in-danger")).rejects.toMatchObject({ status: 404 });
  // The preview's made-up checker sends nothing to anyone, so there it shows.
  looker.name = "fake";
  try {
    const view = await read("checker", "in-danger"),
      page = pageOf(view, "in-danger");
    expect([view.open, view.pages.map(({ slug }) => slug)]).toEqual([
      "in-danger",
      ["to-check", "reports", "held", "in-danger", "safety", "set-up"],
    ]);
    expect([page.title, page.body.split("\n")]).toEqual([first.care.title, [...first.care.steps]]);
    expect(page.body.length).toBeLessThanOrEqual(HOW_LONGEST);
    expect((await press("lead", "in-danger", { do: "edit", body: "Call 911 first.", since: null })).status).toBe(200);
    expect(pageOf(await read("checker"), "in-danger")).toMatchObject({
      body: "Call 911 first.",
      changed: { by: "lead" },
    });
  } finally {
    looker.name = "off";
  }
});
