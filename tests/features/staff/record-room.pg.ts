import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { may, POWERS, type StaffJob, type Tick } from "../../../src/features/staff/jobs.ts";
import { pickStaffWords } from "../../../src/lib/words/staff/index.ts";
import type { RecordView, RoomLine } from "../../../src/features/staff/record-lines.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The Record room, read through its own addresses (staff spec, section 3.3).
setDefaultTimeout(60_000);
const origin = "https://example.test",
  w = pickStaffWords(),
  jobs = POWERS.every_job;
type Person = { job: StaffJob; ticks?: Tick[]; id?: string };
const owner: Person = { job: "owner" },
  idOf = ({ job, id = "is-" + job }: Person) => id;
const people: Person[] = [
  ...jobs.map(job => ({ job })),
  { job: "checker", ticks: ["record"], id: "ticked" },
  { job: "checker", ticks: ["to_check", "safety", "help", "money", "set_up"], id: "other-ticks" },
];

let database: TestDatabase, db: TestDatabase["prisma"];
const start = Date.parse("2026-12-20T12:00:00Z");
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await db.user.createMany({
    data: people.map(person => ({
      id: idOf(person),
      name: "Name of " + idOf(person),
      email: idOf(person) + "@example.test",
    })),
  });
  for (const person of people) await atWork(db, idOf(person), person.job, person.ticks);
  await db.user.create({
    data: {
      id: "maker",
      name: "Pixel Fern",
      email: "maker@example.test",
      makerPage: { create: { handle: "pixelfern", name: "Fern" } },
    },
  });
  await db.game.createMany({
    data: [
      ["cats", "Rain Cats"],
      ["soup", "Soup Day"],
      ["twin-one", "Twin"],
      ["twin-two", "Twin"],
      ["down", "Take Down"],
      ["echo", "Echo"],
    ].map(([slug, name], n) => ({
      id: "game-" + slug,
      slug: slug!,
      name: name!,
      publicId: "publicida" + "abcdef"[n],
      makerUserId: "maker",
      oneLine: "Play.",
      ageRating: "age_7" as const,
      repoFullName: "a/b",
      playsOn: "computer_only" as const,
    })),
  });
  await db.playerReview.create({
    data: {
      id: "a-review",
      gameId: "game-cats",
      userId: "maker",
      stars: 4,
      words: "Words of a review",
      playedSeconds: 900,
      madeAt: new Date(start),
      changedAt: new Date(start),
    },
  });
  const by = (person: Person) => ({ actor: "person" as const, actorId: idOf(person), job: person.job });
  // Sixty lines for each person, taking turns, so everyone's own lines run over a page.
  const own = people.flatMap((person, p) =>
    Array.from({ length: 60 }, (_, n) => ({
      ...by(person),
      action: "game.let_in",
      room: "games",
      subjectKind: "game",
      subjectId: "game-soup",
      at: new Date(start + (n * people.length + p) * 1000),
    })),
  );
  const at = (n: number) => new Date(start + 3600_000 + n * 1000),
    checker = by({ job: "checker" });
  await db.staffRecord.createMany({
    data: [
      ...own,
      { ...checker, at: at(1), action: "sign_in", room: "sign_in" },
      {
        ...checker,
        at: at(2),
        action: "report.post.take_down",
        room: "reports",
        subjectKind: "review",
        subjectId: "a-review",
        detail: { reports: 2, reason: "scam" },
      },
      {
        ...checker,
        at: at(3),
        action: "game.send_back",
        room: "games",
        subjectKind: "game",
        subjectId: "game-cats",
        detail: { name: "rude" },
      },
      {
        ...by({ job: "help" }),
        at: at(4),
        action: "account.details",
        room: "find",
        subjectKind: "account",
        subjectId: "maker",
        why: "Help chat",
      },
      { actor: "ai", at: at(5), action: "game.let_in", room: "games", subjectKind: "game", subjectId: "game-cats" },
      { actor: "system", at: at(6), action: "game.let_in", room: "games", subjectKind: "game", subjectId: "gone-game" },
    ],
  });
});
afterAll(async () => {
  await database?.stop();
});

async function call(
  person: Person,
  {
    method = "load",
    query = "",
    search,
    body,
    from = origin,
  }: {
    method?: "load" | "GET" | "POST";
    query?: string;
    search?: string;
    body?: object;
    from?: string;
  } = {},
) {
  const route =
    method === "load"
      ? await import("../../../src/routes/staff/record/+page.server.ts")
      : await import("../../../src/routes/api/staff/record/+server.ts");
  const url = new URL(origin + "/api/staff/record?" + query),
    userId = idOf(person);
  const request = new Request(
    url,
    body
      ? { method, body: JSON.stringify(body), headers: { origin: from, "content-type": "application/json" } }
      : { headers: search === undefined ? {} : { "staff-search": encodeURIComponent(search) } },
  );
  const event = {
    request,
    url,
    params: {},
    locals: {
      root: {},
      viewer: { userId },
      staff: { userId, sessionId: userId + "-staff", job: person.job, ticks: person.ticks ?? [] },
    },
  };
  return databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      const answer = await (route as unknown as Record<string, (event: object) => Promise<Response | object>>)[method]!(
        event,
      );
      return answer instanceof Response ? answer : Response.json(answer);
    },
  });
}
const opened = async (person: Person, query = "") =>
  ((await (await call(person, { query })).json()) as { view: RecordView }).view;
const read = async (person: Person, ask: Parameters<typeof call>[1]) => {
  const response = await call(person, { method: "GET", ...ask });
  expect([response.status, response.headers.get("cache-control")]).toEqual([200, "private, no-store"]);
  return (await response.json()) as Pick<RecordView, "lines" | "next">;
};
/** Every line a person can get to, by asking for more until there is none. */
async function reach(person: Person, search?: string) {
  let { lines, next } = await read(person, { search });
  while (next) {
    const page = await read(person, { search, query: "cursor=" + next });
    lines = [...lines, ...page.lines];
    next = page.next;
  }
  return lines;
}
const ids = (lines: RoomLine[]) => lines.map(({ id }) => id);

it.each(people)(
  "shows $job with $ticks the lines that job may see, on the page, in more, in a search and in a file",
  async person => {
    const everyone = may(person.job, person.ticks ?? [], "record_all"),
      view = await opened(person);
    const rows = await db.staffRecord.findMany({
      where: { action: { not: "record.save" }, ...(!everyone && { actorId: idOf(person) }) },
      orderBy: [{ at: "desc" }, { id: "desc" }],
      select: { id: true },
    });
    expect([view.all, view.lines.length]).toEqual([everyone, 50]);
    const all = (await reach(person)).filter(({ action }) => action !== "record.save");
    expect(ids(all)).toEqual(ids(rows as RoomLine[]));
    if (!everyone) expect(new Set(all.map(({ actorName }) => actorName))).toEqual(new Set(["Name of " + idOf(person)]));
    // No other person's id or name comes any other way: not from a filter, a search, a link or somebody else's line.
    const stranger =
      rows.length &&
      (await db.staffRecord.findFirstOrThrow({
        where: { actorId: person.job === "help" ? "is-money" : "is-help", subjectId: "game-soup" },
      }));
    if (!everyone && stranger) {
      for (const search of ["is-help", "account", "Rain Cats", "@pixelfern"])
        for (const line of await reach(person, search)) expect(line.actorName).toBe("Name of " + idOf(person));
      for (const show of ["ai", "look_ups"])
        expect(
          (await read(person, { query: "show=" + show })).lines.every(
            ({ actorName }) => actorName === "Name of " + idOf(person),
          ),
        ).toBe(true);
      expect(
        (await call(person, { method: "POST", body: { first: stranger.id, last: stranger.id, count: 1 } })).status,
      ).toBe(409);
    }
    const file = await call(person, {
        method: "POST",
        body: { first: view.lines[0]!.id, last: view.lines[49]!.id, count: 50 },
      }),
      text = await file.text();
    expect(file.status).toBe(200);
    expect(text.trimEnd().split("\r\n")).toHaveLength(51);
    if (!everyone) expect(new Set(text.match(/Name of [\w-]+/g))).toEqual(new Set(["Name of " + idOf(person)]));
  },
);

it("names what a line is about and hands out no id but the line's own", async () => {
  const text = await (await call(owner)).text(),
    { lines } = JSON.parse(text).view as RecordView;
  const said = lines.filter(({ action, about }) => action !== "record.save" && about?.name !== "Soup Day");
  expect(said.map(({ action, about, reasons }) => [action, about, reasons])).toEqual([
    ["game.let_in", { kind: "game", name: null }, []],
    ["game.let_in", { kind: "game", name: "Rain Cats" }, []],
    ["account.details", { kind: "account", name: "Pixel Fern" }, []],
    ["game.send_back", { kind: "game", name: "Rain Cats" }, [{ part: "name", code: "rude" }]],
    ["report.post.take_down", { kind: "review", name: "Rain Cats" }, [{ code: "scam" }]],
    ["sign_in", null, []],
  ]);
  for (const id of ['"is-checker"', "game-cats", "gone-game", "a-review", "Words of a review", '"maker"'])
    expect(text).not.toContain(id);
});

it("keeps to a filter, and finds an action, a game and a member", async () => {
  const actions = async (ask: Parameters<typeof call>[1]) =>
    [...new Set((await read(owner, ask)).lines.map(({ action, actor }) => actor + " " + action))].sort();
  expect(await actions({ query: "show=ai" })).toEqual(["ai game.let_in"]);
  expect(await actions({ query: "show=look_ups" })).toEqual(["person account.details"]);
  expect(await actions({ query: "show=sign_ins" })).toEqual(["person sign_in"]);
  expect((await opened(owner, "show=ai")).lines).toHaveLength(1);
  expect((await opened(owner, "show=nothing")).show).toBeNull();
  for (const search of ["Take down", "took down"])
    expect(await actions({ search }), search).toEqual(["person report.post.take_down"]);
  expect(await actions({ search: "sent back" })).toEqual(["person game.send_back"]);
  expect(await actions({ search: "review" })).toEqual(["person report.post.take_down"]);
  const about = async (search: string) => (await reach(owner, search)).map(({ about }) => about?.name ?? null);
  expect(new Set(await about("rain cats"))).toEqual(new Set(["Rain Cats"]));
  expect(new Set(await about("soup"))).toEqual(new Set(["Soup Day"]));
  expect(await about("@pixelfern")).toEqual(["Pixel Fern"]);
  for (const none of ["Twin", "Danna", "%", "@nobody", "Rain_Cats"]) expect(await about(none), none).toEqual([]);
  // Two games can share a name, and one can be called what an action is.
  const at = new Date(start - 1000),
    line = { actor: "system" as const, at, action: "sign_in.reset", room: "sign_in", subjectKind: "game" };
  await db.staffRecord.createMany({
    data: ["twin-one", "twin-two", "down"].map(slug => ({ ...line, id: slug, subjectId: "game-" + slug })),
  });
  expect(new Set(ids(await reach(owner, "Twin")))).toEqual(new Set(["twin-one", "twin-two"]));
  expect(ids(await reach(owner, "Take Down"))).toContain("down");
  expect((await read(owner, { query: "show=ai", search: "Rain Cats" })).lines).toHaveLength(1);
});

it("finds a staff member's lines by their name, and nobody else's", async () => {
  const by = async (person: Person, search: string) => [
    ...new Set((await reach(person, search)).map(({ actorName }) => actorName)),
  ];
  expect(await by(owner, "name of is-help")).toEqual(["Name of is-help"]);
  expect(await by(owner, "is-help")).toEqual(["Name of is-help"]);
  expect((await reach(owner, "is-help")).filter(({ action }) => action !== "record.save")).toHaveLength(61);
  // Not from the middle of a word, not somebody who is no staff member, and not with somebody else's own lines.
  for (const none of ["s-help", "Pixel", "Name%help"]) expect(await reach(owner, none), none).toEqual([]);
  expect(await reach({ job: "checker" }, "is-help")).toEqual([]);
  await db.user.update({ where: { id: "is-money" }, data: { status: "deleted" } });
  expect(await reach(owner, "is-money")).toEqual([]);
  await db.user.update({ where: { id: "is-money" }, data: { status: "active" } });
});

it("refuses what it cannot read, and too many searches", async () => {
  const status = async (ask: Parameters<typeof call>[1]) => (await call(owner, ask)).status;
  for (const ask of [{ query: "cursor=bad" }, { search: "a".repeat(81) }, { search: "a\0" }])
    expect(await status({ method: "GET", ...ask })).toBe(400);
  const first = (await opened(owner)).lines[0]!.id,
    before = await db.staffRecord.count();
  const one = { first, last: first, count: 1 };
  for (const body of [
    {},
    { first },
    { first, count: 1 },
    { ...one, last: 1 },
    { ...one, count: 0 },
    { ...one, count: 1.5 },
    { ...one, count: 1001 },
    { ...one, count: "1" },
    { ...one, search: 1 },
    { ...one, search: "a\0" },
  ])
    expect(await status({ method: "POST", body })).toBe(400);
  expect(await status({ method: "POST", body: { ...one, count: 1000 } })).toBe(409);
  expect(await status({ method: "POST", body: one, from: "https://other.test" })).toBe(403);
  const key = "api:staff:record:is-owner",
    full = { count: 120, lastRequest: BigInt(Date.now()) };
  await db.rateLimit.upsert({ where: { key }, create: { id: key, key, ...full }, update: full });
  const limited = await call(owner, { method: "GET", search: "Rain Cats" });
  expect([limited.status, Number(limited.headers.get("retry-after")) > 0]).toEqual([429, true]);
  // A search in a save reads as much, so it counts as one.
  expect(await status({ method: "POST", body: { ...one, search: "Rain Cats" } })).toBe(429);
  expect(await status({ method: "GET" })).toBe(200);
  await db.rateLimit.delete({ where: { key } });
  expect(await db.staffRecord.count()).toBe(before);
});

it("saves the lines on the screen, leaves out newer ones, and says so in the record", async () => {
  const seen = await opened(owner),
    more = await read(owner, { query: "cursor=" + seen.next }),
    lines = [...seen.lines, ...more.lines];
  await db.staffRecord.create({ data: { at: new Date(), actor: "system", action: "sign_in.reset", room: "sign_in" } });
  const response = await call(owner, {
    method: "POST",
    body: { first: lines[0]!.id, last: lines.at(-1)!.id, count: lines.length },
  });
  expect([response.status, response.headers.get("content-type"), response.headers.get("cache-control")]).toEqual([
    200,
    "text/csv; charset=utf-8",
    "private, no-store",
  ]);
  expect(response.headers.get("content-disposition")).toMatch(/^attachment; filename="record-\d{4}-\d\d-\d\d\.csv"$/);
  const rows = (await response.text()).trimEnd().split("\r\n").slice(1);
  expect(rows.map(row => row.slice(1, 25))).toEqual(lines.map(({ at }) => at));
  const line = () =>
    db.staffRecord.findFirstOrThrow({
      orderBy: [{ at: "desc" }, { id: "desc" }],
      select: { action: true, actorId: true, detail: true, why: true },
    });
  expect(await line()).toEqual({
    action: "record.save",
    actorId: "is-owner",
    detail: { lines: 100, searched: false },
    why: null,
  });
  // A search can be a person's name, so the line does not keep it.
  const [found] = (await read(owner, { search: "@pixelfern" })).lines;
  const one = await call(owner, {
    method: "POST",
    body: { first: found!.id, last: found!.id, count: 1, search: "@pixelfern", show: "look_ups" },
  });
  expect(await one.text()).toContain(
    '"Name of is-help looked at the details of Pixel Fern","' + w.rooms.find + '","Pixel Fern","Help chat",""',
  );
  expect(await line()).toEqual({
    action: "record.save",
    actorId: "is-owner",
    detail: { lines: 1, searched: true, show: "look_ups" },
    why: null,
  });
});

it("saves nothing when the lines are no longer those on the screen", async () => {
  const line = (n: number) => ({
    id: "echo-" + n,
    at: new Date(start - n * 1000),
    actor: "system" as const,
    action: "game.let_in",
    room: "games",
    subjectKind: "game",
    subjectId: "game-echo",
  });
  await db.staffRecord.createMany({ data: [1, 3].map(line) });
  const lines = await reach(owner, "Echo"),
    save = { search: "Echo", first: lines[0]!.id, last: lines[1]!.id, count: 2 };
  expect(ids(lines)).toEqual(["echo-1", "echo-3"]);
  // One comes in between them, late.
  await db.staffRecord.create({ data: line(2) });
  const before = await db.staffRecord.count(),
    refused = await call(owner, { method: "POST", body: save });
  expect([refused.status, await refused.json()]).toEqual([409, { says: w.record.moved }]);
  expect(await db.staffRecord.count()).toBe(before);
  expect((await call(owner, { method: "POST", body: { ...save, count: 3 } })).status).toBe(200);
});

it("shows what our AI locked for harm to a child to the Owner alone, on the screen, in a search and in a file, and what a person locked to all who read the record", async () => {
  const review = {
      room: "child_safety",
      action: "child_safety.lock",
      subjectKind: "review",
      subjectId: "lockedreview",
    },
    photo = { ...review, subjectKind: "photo", subjectId: "lockedphoto" };
  const line = (id: string, n: number, more: object) => ({ id, at: new Date(start + 10_800_000 + n * 1000), ...more });
  await db.staffRecord.createMany({
    data: [
      line("lock-ai", 0, { actor: "ai", aiCallId: "a-call", ...review }),
      line("lock-late", 1, { actor: "system", ...review }),
      line("lock-person", 2, { actor: "person", actorId: "is-checker", job: "checker", ...photo }),
    ] as never,
  });
  const locks = (lines: { id: string }[]) => ids(lines as never).filter(id => id.startsWith("lock-"));
  const all = ["lock-person", "lock-late", "lock-ai"],
    search = "it could harm a child";
  for (const asked of [undefined, search]) expect(locks(await reach(owner, asked))).toEqual(all);
  for (const person of [
    { job: "lead" },
    { job: "read_only" },
    { job: "checker", ticks: ["record"], id: "ticked" },
  ] as Person[]) {
    const who = idOf(person);
    for (const asked of [undefined, search]) expect(locks(await reach(person, asked)), who).toEqual(["lock-person"]);
    for (const show of ["ai", "presses"])
      expect(locks((await opened(person, "show=" + show)).lines), who + " " + show).toEqual(
        show === "ai" ? [] : ["lock-person"],
      );
    // Nor in a file that starts or ends at one of them.
    expect(
      (await call(person, { method: "POST", body: { first: "lock-ai", last: "lock-ai", count: 1 } })).status,
      who,
    ).toBe(409);
  }
  expect(
    (await call(owner, { method: "POST", body: { first: "lock-person", last: "lock-ai", count: 3 } })).status,
  ).toBe(200);
  // The line itself is always written.
  expect(await db.staffRecord.count({ where: { id: { in: all } } })).toBe(3);
});

it("shows that someone asked about harm to a child to the Owner alone, in the room, in more, in a search and in a file", async () => {
  const account = { subjectKind: "account", subjectId: "asker" },
    hidden = ["child_safety.look_change", "child_safety.look_keep"],
    when = (n: number) => new Date(start + 7200_000 + n * 1000);
  await db.user.create({
    data: {
      id: "asker",
      name: "Dana",
      email: "asker@example.test",
      makerPage: { create: { handle: "dana", name: "Dana" } },
    },
  });
  // The Checker was the Owner once. Even their own lines are the Owner's now.
  await db.staffRecord.createMany({
    data: Array.from({ length: 55 }, (_, n) => ({
      id: "harm-" + String(n).padStart(2, "0"),
      at: when(n),
      actor: "person" as const,
      actorId: "is-checker",
      job: "checker" as const,
      room: "safety",
      action: n % 11 === 5 ? hidden[n % 2]! : "account.lift",
      ...account,
    })),
  });
  const all = await db.staffRecord.findMany({
    where: { subjectId: "asker" },
    orderBy: [{ at: "desc" }, { id: "desc" }],
    select: { id: true, action: true },
  });
  const open = all.filter(({ action }) => !hidden.includes(action)).map(({ id }) => id),
    secret = all.find(({ action }) => hidden.includes(action))!.id;
  expect([all.length, open.length]).toEqual([55, 50]);
  expect(ids(await reach(owner, "@dana"))).toEqual(all.map(({ id }) => id));
  expect(new Set((await reach(owner, "looked again")).map(({ action }) => action))).toEqual(new Set(hidden));
  for (const person of [
    { job: "lead" },
    { job: "read_only" },
    { job: "checker", ticks: ["record"], id: "ticked" },
    { job: "checker" },
  ] as Person[]) {
    const who = idOf(person),
      page = await read(person, { search: "@dana" });
    // Fifty fill the page, so neither a short page nor a next one gives away that there are more.
    expect([ids(page.lines), page.next], who).toEqual([open, null]);
    for (const lines of [
      (await opened(person, "show=presses")).lines,
      await reach(person),
      await reach(person, "account"),
      await reach(person, "looked again"),
    ])
      expect(
        lines.filter(({ action }) => hidden.includes(action)),
        who,
      ).toEqual([]);
    const file = (first: string, last: string, count: number) =>
      call(person, { method: "POST", body: { search: "@dana", first, last, count } });
    const saved = await file(open[0]!, open.at(-1)!, 50);
    expect([saved.status, (await saved.text()).trimEnd().split("\r\n").length], who).toEqual([200, 51]);
    expect((await file(secret, secret, 1)).status, who).toBe(409);
  }
  const mine = await call(owner, {
    method: "POST",
    body: { search: "@dana", first: all[0]!.id, last: all.at(-1)!.id, count: 55 },
  });
  expect((await mine.text()).trimEnd().split("\r\n")).toHaveLength(56);
});
