import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { seed, STUDIO_GAMES } from "../../../scripts/seed-preview.ts";
import { storeId } from "../../../scripts/seed-store.ts";
import { sampleRepo } from "../../../src/features/gamefiles/fake-github.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { recordAiCall, restLooks } from "../../../src/features/record/record.ts";
import type { DeskView } from "../../../src/features/staff/rooms/desk.browser.ts";
import type { SetUpView, SwitchKey } from "../../../src/features/staff/rooms/set-up.browser.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { pngFile } from "../../support/picture-files.ts";
import { atWork, LEFT } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Set up's switches, and what each closes for members (staff spec, section 7.4). The API and the CLI are in tests/api/v1-cli.pg.ts.
setDefaultTimeout(60_000);
const origin = "https://example.test",
  jobs = ["owner", "lead", "checker"] as const;
type Job = (typeof jobs)[number];
let database: TestDatabase, db: TestDatabase["prisma"];
const root = {
  ai: { decisions: createOffDecisions(), writer: createOffWriter() },
  pictures: { name: "off" },
  links: { name: "local" },
  looker: { name: "off" },
  askDatabase: async () => {},
  auth: { baseURL: origin, secret: "test-secret-long-enough-for-better-auth", production: false },
  files: new MemoryFileStore(),
  play: {},
};

async function visit(
  address: string,
  userId: string,
  { job, params = {}, body, method = "PUT" }: { job?: Job; params?: object; body?: object; method?: "PUT" | "POST" },
) {
  const url = new URL(origin),
    request = new Request(
      url,
      body && { method, body: JSON.stringify(body), headers: { origin, "content-type": "application/json" } },
    );
  const event = {
    request,
    url,
    params,
    getClientAddress: () => "192.0.2.1",
    cookies: { get: () => undefined, set: () => {}, delete: () => {} },
    locals: {
      root,
      viewer: { userId, ageBand: "adult", isMember: true },
      staff: job && { userId, sessionId: userId + "-staff", job, ticks: [], firstWeek: false, solo: false },
    },
  };
  const route = await import(`../../../src/routes${address}/+${body ? "server" : "page.server"}.ts`);
  return databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => (body ? route[method](event) : Response.json(await route.load(event))),
  });
}
const as = (job: Job, address: string, more: object = {}) => visit(address, "job-" + job, { job, ...more });
const room = async (job: Job = "lead") => ((await (await as(job, "/staff/set-up")).json()) as { view: SetUpView }).view;
const press = (name: SwitchKey, body: object, job: Job = "lead") =>
  as(job, "/api/staff/switches/[name]", { params: { name }, body });
const answer = (id: string, body: object, job: Job) => as(job, "/api/staff/asks/[id=id]", { params: { id }, body });
const join = async (step: "signup" | "code") =>
  (await (
    await visit("/api/accounts/getting-in", "", {
      method: "POST",
      body: { step, country: "US", phone: "3125550188", code: "123456", password: "eight123" },
    })
  ).json()) as { outcome: string; says?: string };
/** One press in Studio, with the status and what its maker reads. */
async function studio(
  address: "send" | "state" | "answers",
  { slug, makerUserId }: (typeof STUDIO_GAMES)[number],
  body: object = {},
) {
  const response = await visit("/api/make/[game]/" + address, makerUserId, {
      method: "POST",
      params: { game: slug },
      body,
    }),
    said = await response.text();
  return [response.status, said && (JSON.parse(said) as { problem?: string }).problem];
}
const png = pngFile({ width: 1200, height: 400 });
/** A new picture for the game's page, from Studio. */
async function banner({ slug, makerUserId }: Pick<(typeof STUDIO_GAMES)[number], "slug" | "makerUserId">) {
  const url = new URL(origin),
    request = new Request(url, {
      method: "POST",
      headers: { origin, "content-length": String(png.length) },
      body: png,
    });
  const { POST } = await import("../../../src/routes/api/make/[game]/look/banner/+server.ts");
  const response = await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: () =>
      POST({
        request,
        url,
        params: { game: slug },
        locals: { root, viewer: { userId: makerUserId } },
      } as never) as Promise<Response>,
  });
  const said = await response.text();
  return [response.status, said && (JSON.parse(said) as { problem?: string }).problem];
}
const newFiles = {
  question: "files",
  repoFullName: sampleRepo,
  repoBranch: "main",
  repoFolder: "",
  madeWith: "custom_web",
  connectHosts: [],
};
/** Asks us to look again at a game, from its page in Studio. */
async function lookAgain({ slug, makerUserId }: (typeof STUDIO_GAMES)[number]) {
  const { actions } = await import("../../../src/routes/make/[game]/check/+page.server.ts");
  const url = new URL(origin),
    request = new Request(url, {
      method: "POST",
      headers: { origin },
      body: new URLSearchParams({ words: "It says how to win." }),
    });
  const event = {
    request,
    url,
    params: { game: slug },
    locals: { root, viewer: { userId: makerUserId, ageBand: "adult" } },
    setHeaders() {},
  };
  const response = await databasePerRequest(
    () => db,
    () => {},
  )({ event: {} as never, resolve: async () => Response.json(await actions["look-again"]!(event as never)) });
  return response.json();
}
const gameIn = (state: string) => STUDIO_GAMES.find(game => game.state === state)!;
const closed = "Sending games is closed for a bit.";
const lines = async () =>
  (await db.staffRecord.findMany({ orderBy: { at: "asc" } })).map(({ action, actorId, subjectId, why, doneAlone }) => [
    action,
    actorId,
    subjectId,
    why,
    doneAlone,
  ]);

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await db.staffMember.updateMany({ data: { endedAt: new Date() } });
  for (const job of jobs) {
    await db.user.create({
      data: {
        id: "job-" + job,
        name: job,
        email: job + "@example.test",
        staffAssignments: { create: rolesOf(job).map(role => ({ role })) },
      },
    });
    await atWork(db, "job-" + job, job);
  }
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await db.$executeRaw`ALTER TABLE "StaffRecord" DISABLE TRIGGER USER`;
  await db.$executeRaw`TRUNCATE "StaffRecord", "StaffAsk", "StaffSwitch", "RateLimit" CASCADE`;
  await db.$executeRaw`ALTER TABLE "StaffRecord" ENABLE TRIGGER USER`;
  await db.staffMember.updateMany({ where: { userId: { startsWith: "job-" } }, data: { pausedAt: null } });
});

it("has every switch on until someone turns it off, and says who did, when and why", async () => {
  expect((await room()).switches).toEqual(
    (
      [
        "sign_ups",
        "buying",
        "payouts",
        "new_games",
        "ai_game_check",
        "ai_send_back",
        "ai_auto_hide",
        "ai_help",
        "live_streams",
      ] as const
    ).map(name => ({ name, off: null })),
  );
  for (const [name, body, why] of [
    ["ai_send_back", { off: true, reason: "broken" }, "Something is broken"],
    ["ai_auto_hide", { off: true, reason: "other", why: " It hid a joke. " }, "It hid a joke."],
  ] as const) {
    const { switches } = (await (await press(name, body)).json()) as SetUpView;
    expect(switches.find(one => one.name === name)!.off).toEqual({ at: expect.any(String), by: "lead", why });
    expect((await press(name, body, "owner")).status, "it is off already").toBe(409);
    expect((await press(name, { off: false }, "owner")).status).toBe(200);
    expect((await room()).switches.every(({ off }) => !off)).toBe(true);
    expect((await press(name, { off: false })).status, "it is on already").toBe(409);
  }
  expect(await lines()).toEqual([
    ["switch.off", "job-lead", "ai_send_back", "Something is broken", false],
    ["switch.on", "job-owner", "ai_send_back", null, false],
    ["switch.off", "job-lead", "ai_auto_hide", "It hid a joke.", false],
    ["switch.on", "job-owner", "ai_auto_hide", null, false],
  ]);
});

it("refuses a press with no reason, a reason nobody offered, or a switch there isn't", async () => {
  for (const body of [
    {},
    { off: true },
    { off: true, reason: "bored" },
    { off: true, reason: "other" },
    { off: true, reason: "other", why: " " },
    { off: true, reason: "flood", why: "Also this." },
    { off: false, reason: "flood" },
    { off: false, why: "It works." },
    { off: "yes", reason: "flood" },
    { off: true, reason: "flood", more: 1 },
  ])
    expect((await press("new_games", body)).status, JSON.stringify(body)).toBe(400);
  expect((await press("sign_ups", { off: false })).status, "asking needs a why").toBe(400);
  for (const name of ["cash_out", "toString", ""])
    expect((await press(name as SwitchKey, { off: true, reason: "flood" })).status).toBe(404);
  expect((await press("new_games", { off: true, reason: "flood" }, "checker")).status).toBe(404);
  expect([await db.staffSwitch.count(), await lines()]).toEqual([0, []]);
});

describe("the switches for new posts", () => {
  const all = ["ai_looks", "ai_look_messages", "ai_look_hide", "ai_look_care"],
    DAY = 86_400_000,
    waits = async () => Object.fromEntries((await room("owner")).looks.rows.map(({ name, waits }) => [name, waits]));
  const look = (name: string, body: object, job: Job = "owner") =>
    as(job, "/api/staff/ai/switches/[name]", { params: { name }, body });
  const on = async () => (await room("owner")).looks.rows.flatMap(row => (row.on ? [row.name] : []));
  const statuses = async (...presses: [string, object][]) => {
    const said = [];
    for (const [name, body] of presses) said.push((await look(name, body)).status);
    return said;
  };
  const limit = () =>
    db.aiBudget.create({
      data: { month: new Date("2026-01-01"), limitMicros: 25_000_000, changedById: "job-owner", changedAt: new Date() },
    });
  /** Cards that somebody decided, the last one last. */
  const decided = (decisions: string[], more: object = {}) =>
    db.aiFlag.createMany({
      data: decisions.map((decision, n) => ({
        kind: "talk",
        thingId: crypto.randomUUID(),
        personId: "job-checker",
        reason: "scam",
        wouldHide: true,
        at: new Date(Date.now() - DAY),
        decision,
        decidedAt: new Date(Date.now() - (1000 - n) * 1000),
        ...more,
      })),
    });
  /** New posts have been checked for this long. */
  const checkedFor = (ms: number) =>
    db.staffSwitch.create({
      data: { name: "ai_looks", off: false, why: "", byId: "job-owner", at: new Date(Date.now() - ms) },
    });
  beforeEach(async () => {
    root.looker.name = "fake";
    await db.aiFlag.deleteMany();
    await db.aiBudget.deleteMany();
  });

  it("start off, and none goes on before what it waits for is there", async () => {
    root.looker.name = "off";
    expect((await room("owner")).looks).toEqual({
      owner: true,
      first: { days: 0, agreed: 0, of: 0, ready: false },
      rows: [
        { name: "ai_looks", on: false, last: null, waits: ["checker", "limit", "privacy"] },
        { name: "ai_look_messages", on: false, last: null, waits: ["first", "privacy"] },
        { name: "ai_look_hide", on: false, last: null, waits: ["first"] },
        { name: "ai_look_care", on: false, last: null, waits: ["first", "guide", "privacy"] },
      ],
    });
    const every = all.map((name): [string, object] => [
        name,
        { off: false, ...(name === "ai_look_hide" && { why: "I read them all." }) },
      ]),
      none = all.map(() => 409);
    expect(await statuses(...every)).toEqual(none);
    // With a key and a limit, it still waits for the Privacy page.
    root.looker.name = "vendor";
    await limit();
    expect(await waits()).toMatchObject({ ai_looks: ["privacy"] });
    expect(await statuses(...every)).toEqual(none);
    // A row that says on changes nothing while that isn't there.
    await checkedFor(30 * DAY);
    expect(await waits()).toEqual({
      ai_looks: ["privacy"],
      ai_look_messages: ["first", "privacy"],
      ai_look_hide: ["first"],
      ai_look_care: ["first", "guide", "privacy"],
    });
    expect(await statuses(...every)).toEqual(none);
    expect([await on(), await lines()]).toEqual([[], []]);
  });

  it("go on in order, and all go off with the first, each with its own line", async () => {
    expect(await waits()).toEqual({
      ai_looks: ["limit"],
      ai_look_messages: ["first"],
      ai_look_hide: ["first"],
      ai_look_care: ["first"],
    });
    await limit();
    expect(
      await statuses(
        ["ai_look_messages", { off: false }],
        ["ai_looks", { off: false }],
        ["ai_looks", { off: false }],
        ["ai_look_messages", { off: false }],
        ["ai_look_hide", { off: false, why: "I read them all." }],
        ["ai_look_care", { off: false }],
      ),
    ).toEqual([409, 200, 409, 200, 200, 200]);
    expect(await on()).toEqual(all as never);
    const { looks } = (await (await look("ai_looks", { off: true, reason: "flood" })).json()) as SetUpView;
    expect(looks.rows.map(({ on, last }) => [on, last?.why])).toEqual(all.map(() => [false, "Too much at once"]));
    const said = await lines();
    expect(said.slice(0, 4)).toEqual([
      ["switch.on", "job-owner", "ai_looks", null, false],
      ["switch.on", "job-owner", "ai_look_messages", null, false],
      ["switch.on", "job-owner", "ai_look_hide", "I read them all.", false],
      ["switch.on", "job-owner", "ai_look_care", null, false],
    ]);
    // One press wrote these, at one moment.
    expect(said.slice(4).sort()).toEqual(
      all.map(name => ["switch.off", "job-owner", name, "Too much at once", false]).sort(),
    );
    // On again, it brings none of the others back.
    expect(await statuses(["ai_looks", { off: false }])).toEqual([200]);
    expect(await on()).toEqual(["ai_looks"]);
  });

  it("hide with no reason only after 28 days, when staff agreed with 48 of the newest 50", async () => {
    await limit();
    await checkedFor(28 * DAY - 60_000);
    // The oldest two are past the newest 50. A card it wouldn't have hidden, and one that closed by itself, say nothing.
    await decided([
      ...Array(2).fill("left_up"),
      ...Array(46).fill("taken_down"),
      "kept_hidden",
      "kept_hidden",
      "left_up",
      "put_back",
    ]);
    await decided(["left_up"], { wouldHide: false });
    await decided(["changed"]);
    const first = async () => (await room("owner")).looks.first,
      hide = () => statuses(["ai_look_hide", { off: false }]);
    expect([await first(), await hide()]).toEqual([{ days: 27, agreed: 48, of: 50, ready: false }, [409]]);
    await db.staffSwitch.update({
      where: { name: "ai_looks" },
      data: { at: new Date(Date.now() - 28 * DAY - 60_000) },
    });
    await decided(["left_up"], { decidedAt: new Date() });
    expect([await first(), await hide()]).toEqual([{ days: 28, agreed: 47, of: 50, ready: false }, [409]]);
    await db.aiFlag.deleteMany({ where: { decision: { in: ["left_up", "put_back"] } } });
    expect([await first(), await hide()]).toEqual([{ days: 28, agreed: 48, of: 48, ready: false }, [409]]);
    await decided(["taken_down", "taken_down"]);
    expect([await first(), await hide()]).toEqual([{ days: 28, agreed: 50, of: 50, ready: true }, [200]]);
    expect(await lines()).toEqual([["switch.on", "job-owner", "ai_look_hide", null, false]]);
  });

  it("say when hiding stopped itself, and why, and let the Owner turn it on again", async () => {
    await limit();
    await checkedFor(DAY);
    await db.staffSwitch.create({
      data: {
        name: "ai_look_hide",
        off: true,
        why: "Staff put back more than 1 in 10 of what our AI hid",
        byId: "system",
        at: new Date(),
      },
    });
    const hiding = async () => (await room("owner")).looks.rows.find(({ name }) => name === "ai_look_hide");
    expect(await hiding()).toMatchObject({
      on: false,
      last: { by: "itself", why: "Staff put back more than 1 in 10 of what our AI hid" },
      waits: [],
    });
    expect(await statuses(["ai_look_hide", { off: false, why: "It learned." }])).toEqual([200]);
    expect(await hiding()).toMatchObject({ on: true, last: { by: "owner" } });
  });

  it("say what checks new posts in Is everything working?", async () => {
    const checks = async () => (await room()).up.services.looks;
    expect(await checks()).toBe("unchecked");
    await checkedFor(DAY);
    // With no money for the full check, only the free checker looks.
    expect(await checks()).toBe("free");
    await limit();
    expect(await checks()).toBe("practice");
    await db.$transaction(tx => restLooks(tx, "key", new Date()));
    expect(await checks()).toBe("free");
    await db.$transaction(tx =>
      recordAiCall(tx, { at: new Date(), port: "decisions", adapter: "fake", purpose: "look_free", answer: "key" }),
    );
    expect(await checks()).toBe("down");
    // Started again, the full check has the next post. With no key at all, nothing does.
    await db.staffSwitch.deleteMany({ where: { name: "ai_looks_rest" } });
    expect(await checks()).toBe("practice");
    root.looker.name = "off";
    expect(await checks()).toBe("down");
    root.looker.name = "fake";
    // Off, it is nobody's fault.
    expect(await statuses(["ai_looks", { off: true, reason: "flood" }])).toEqual([200]);
    expect(await checks()).toBe("unchecked");
  });

  it("are the Owner's alone, and refuse a press that says too little or too much", async () => {
    await limit();
    expect((await room("lead")).looks.owner).toBe(false);
    for (const job of ["lead", "checker"] as const)
      expect((await look("ai_looks", { off: false }, job)).status).toBe(404);
    for (const [name, body] of [
      ["ai_looks", {}],
      ["ai_looks", { off: true }],
      ["ai_looks", { off: true, reason: "other" }],
      ["ai_looks", { off: false, why: "It is time." }],
      ["ai_looks", { off: false, reason: "flood" }],
      ["ai_looks", { off: false, more: 1 }],
      ["ai_look_hide", { off: false, why: " " }],
    ] as const)
      expect((await look(name, body)).status, name + JSON.stringify(body)).toBe(400);
    for (const name of ["new_games", "ai_looks_rest", "ai_over_words", "toString", ""])
      expect((await look(name, { off: false })).status, name).toBe(404);
    // The switches a Lead has reach none of these.
    for (const name of all) expect((await press(name as SwitchKey, { off: false })).status, name).toBe(404);
    expect([await db.staffSwitch.count(), await lines()]).toEqual([0, []]);
  });

  it("never leave hiding on with nothing to need it, when two presses come at once", async () => {
    await limit();
    await checkedFor(DAY);
    const [off] = await Promise.all([
      look("ai_looks", { off: true, reason: "broken" }),
      look("ai_look_hide", { off: false, why: "I read them all." }),
    ]);
    expect([off.status, await on()]).toEqual([200, []]);
  });
});

it("closes joining, for someone halfway too, until a second person says yes", async () => {
  expect((await join("signup")).outcome).toBe("nobday");
  expect((await press("sign_ups", { off: true, reason: "flood" })).status).toBe(200);
  const closed = { outcome: "joining-closed", says: "Joining is closed for a bit. Try again later." };
  expect([await join("signup"), await join("code")]).toEqual([closed, closed]);

  const asked = (await (await press("sign_ups", { off: false, why: "It is quiet again." })).json()) as SetUpView;
  expect(asked.asks).toMatchObject([
    { kind: "sign_ups", by: "lead", mine: true, seat: "own", why: "It is quiet again.", about: { id: "" } },
  ]);
  expect(asked.switches[0]!.off, "asking changes nothing").not.toBeNull();
  expect((await press("sign_ups", { off: false, why: "Me too." }, "owner")).status, "one ask at a time").toBe(409);
  expect((await answer(asked.asks[0]!.id, { do: "yes" }, "lead")).status).toBe(404);
  expect((await answer(asked.asks[0]!.id, { do: "yes" }, "checker")).status).toBe(404);
  expect(await join("signup")).toEqual(closed);

  // The Desk has it for whoever can answer, and not for whoever asked.
  const desk = async (job: Job) =>
    ((await (await as(job, "/staff/desk")).json()) as { desk: DeskView }).desk.asks.map(({ kind }) => kind);
  expect([await desk("owner"), await desk("lead"), await desk("checker")]).toEqual([["sign_ups"], [], []]);
  expect((await answer(asked.asks[0]!.id, { do: "yes" }, "owner")).status).toBe(200);
  expect((await join("signup")).outcome).toBe("nobday");
  expect(await room()).toMatchObject({
    asks: [],
    switches: [{ name: "sign_ups", off: null }, {}, {}, {}, {}, {}, {}, {}, { name: "live_streams", off: null }],
  });
  expect((await lines()).map(([action, who, , , alone]) => [action, who, alone])).toEqual([
    ["switch.off", "job-lead", false],
    ["ask.make", "job-lead", false],
    ["switch.on", "job-owner", false],
  ]);
});

it("keeps joining closed after a no, and lets someone alone say yes to their own ask", async () => {
  await press("sign_ups", { off: true, reason: "broken" });
  const ask = async () =>
    ((await (await press("sign_ups", { off: false, why: "It works." })).json()) as SetUpView).asks[0]!;
  expect((await answer((await ask()).id, { do: "no", why: "Not yet." }, "owner")).status).toBe(200);
  expect((await answer((await ask()).id, { do: "take-back" }, "lead")).status).toBe(200);
  expect((await join("signup")).outcome).toBe("joining-closed");
  await db.staffMember.update({ where: { userId: "job-owner" }, data: { pausedAt: new Date() } });
  const alone = await ask();
  expect(alone.seat).toBe("alone");
  expect((await answer(alone.id, { do: "yes" }, "lead")).status).toBe(200);
  expect((await join("signup")).outcome).toBe("nobday");
  expect((await lines()).at(-1)).toEqual(["switch.on", "job-lead", "sign_ups", null, true]);
});

it("stops buying at the store's own address until a second person says yes, and only for whoever has the switch", async () => {
  const buyer = storeId("buyer"),
    body = { method: "card", token: "fake-card", version: 1 };
  const buy = async (extra: string) =>
    (
      await visit("/api/extras/[extra=id]/buy", buyer, { method: "POST", params: { extra: storeId(extra) }, body })
    ).json() as Promise<{ state: string }>;
  const started = () => db.extraCheckout.count({ where: { userId: buyer } }),
    before = await started();
  expect((await press("buying", { off: true, reason: "broken" }, "checker")).status).toBe(404);
  expect((await press("buying", { off: true, reason: "broken" })).status).toBe(200);
  expect([await buy("hats"), await started()]).toEqual([{ state: "paused" }, before]);
  // Joining is a switch of its own.
  expect((await join("signup")).outcome).toBe("nobday");

  expect((await press("buying", { off: false })).status, "asking needs a why").toBe(400);
  expect((await press("buying", { off: false, why: "Refunds are fixed." }, "checker")).status).toBe(404);
  await press("sign_ups", { off: true, reason: "flood" });
  await press("sign_ups", { off: false, why: "It is quiet again." }, "owner");
  const { asks } = (await (await press("buying", { off: false, why: "Refunds are fixed." })).json()) as SetUpView;
  expect(asks).toMatchObject([
    { kind: "sign_ups", by: "owner", seat: "second" },
    { kind: "buying", by: "lead", seat: "own", about: { id: "" } },
  ]);
  const { id } = asks[1]!;
  for (const job of ["lead", "checker"] as const) expect((await answer(id, { do: "yes" }, job)).status, job).toBe(404);
  expect([await buy("hats"), await started()]).toEqual([{ state: "paused" }, before]);
  expect((await answer(id, { do: "yes" }, "owner")).status).toBe(200);
  const now = await room();
  expect([now.asks.map(({ kind }) => kind), now.switches.filter(({ off }) => off).map(({ name }) => name)]).toEqual([
    ["sign_ups"],
    ["sign_ups"],
  ]);
  expect(await buy("hats")).toEqual({ state: "yours" });
  expect((await lines()).filter(([, , about]) => about === "buying")).toEqual([
    ["switch.off", "job-lead", "buying", "Something is broken", false],
    ["ask.make", "job-lead", "buying", "Refunds are fixed.", false],
    ["switch.on", "job-owner", "buying", null, false],
  ]);
});

/** Buying is off, and the lead asked to turn it back on. */
async function askedToBuy() {
  await press("buying", { off: true, reason: "broken" });
  return ((await (await press("buying", { off: false, why: "Refunds are fixed." })).json()) as SetUpView).asks[0]!.id;
}
const buyingOff = async () => (await room()).switches.some(({ name, off }) => name === "buying" && !!off);

it("keeps buying off when whoever says yes left staff, was paused or was signed out since their page opened", async () => {
  const id = await askedToBuy(),
    at = new Date();
  try {
    for (const [why, stop] of [
      ["left", () => db.staffMember.update({ where: { userId: "job-owner" }, data: { endedAt: at } })],
      ["paused", () => db.staffMember.update({ where: { userId: "job-owner" }, data: { pausedAt: at } })],
      ["signed out", () => db.session.deleteMany({ where: { userId: "job-owner" } })],
    ] as const) {
      await atWork(db, "job-owner", "owner");
      await stop();
      expect((await answer(id, { do: "yes" }, "owner")).status, why).toBe(404);
      expect([await buyingOff(), (await db.staffAsk.findUniqueOrThrow({ where: { id } })).answer], why).toEqual([
        true,
        null,
      ]);
    }
  } finally {
    await atWork(db, "job-owner", "owner");
  }
  expect((await answer(id, { do: "yes" }, "owner")).status).toBe(200);
  expect(await buyingOff()).toBe(false);
});

it("takes one answer when two people answer the ask to sell again at once", async () => {
  const second = "job-second";
  await db.user.create({ data: { id: second, name: "second", email: second + "@example.test" } });
  await atWork(db, second, "lead");
  try {
    for (let round = 0; round < 4; round++) {
      const id = await askedToBuy();
      const answers = await Promise.all([
        answer(id, { do: "yes" }, "owner"),
        visit("/api/staff/asks/[id=id]", second, {
          job: "lead",
          params: { id },
          body: round % 2 ? { do: "yes" } : { do: "no", why: "Not yet." },
        }),
      ]);
      expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
      const { answer: said } = await db.staffAsk.findUniqueOrThrow({ where: { id } });
      expect(await buyingOff()).toBe(said === "no");
      expect((await lines()).filter(([action, who]) => action !== "ask.make" && who !== "job-lead")).toHaveLength(
        round + 1,
      );
      if (said === "no") await db.staffSwitch.deleteMany();
    }
  } finally {
    await db.staffMember.update({ where: { userId: second }, data: { endedAt: new Date() } });
  }
});

it("stops payouts with one press, and lets them go again only with a second yes", async () => {
  const payoutsOff = async () => (await room()).switches.some(({ name, off }) => name === "payouts" && !!off);
  expect((await press("payouts", { off: true, reason: "broken" }, "checker")).status).toBe(404);
  expect((await press("payouts", { off: true, reason: "broken" })).status).toBe(200);
  // This is the row that the hour of payday reads before it sets any money aside.
  expect(await db.staffSwitch.findUniqueOrThrow({ where: { name: "payouts" } })).toMatchObject({
    off: true,
    byId: "job-lead",
  });
  expect((await press("payouts", { off: false })).status, "asking needs a why").toBe(400);
  const { asks } = (await (await press("payouts", { off: false, why: "Coinflow answers again." })).json()) as SetUpView,
    { id } = asks[0]!;
  expect(asks).toMatchObject([{ kind: "payouts", seat: "own", about: { id: "" } }]);
  expect((await answer(id, { do: "yes" }, "lead")).status).toBe(404);
  expect(await payoutsOff()).toBe(true);
  expect((await answer(id, { do: "yes" }, "owner")).status).toBe(200);
  expect(await payoutsOff()).toBe(false);
  expect(await lines()).toEqual([
    ["switch.off", "job-lead", "payouts", "Something is broken", false],
    ["ask.make", "job-lead", "payouts", "Coinflow answers again.", false],
    ["switch.on", "job-owner", "payouts", null, false],
  ]);
});

it("keeps payouts off when whoever asked for them was paused since, and joining opens all the same", async () => {
  const off = async () => (await room("owner")).switches.flatMap(({ name, off }) => (off ? [name] : []));
  const asks = async (name: SwitchKey) =>
    ((await (await press(name, { off: false, why: "It works again." })).json()) as SetUpView).asks.find(
      ({ kind }) => kind === name,
    )!.id;
  for (const name of ["sign_ups", "payouts"] as const) await press(name, { off: true, reason: "broken" });
  const [joining, paying] = [await asks("sign_ups"), await asks("payouts")];
  await db.staffMember.update({ where: { userId: "job-lead" }, data: { pausedAt: new Date() } });
  // Turning payouts on lets money leave. Letting people join doesn't, so that ask outlives whoever made it.
  const no = await answer(paying, { do: "yes" }, "owner");
  expect([
    no.status,
    ((await no.json()) as { says?: string }).says,
    (await answer(joining, { do: "yes" }, "owner")).status,
    await off(),
  ]).toEqual([409, LEFT, 200, ["payouts"]]);
  expect((await db.staffAsk.findUniqueOrThrow({ where: { id: paying } })).answer).toBe("taken_back");
  // It is over, also once they are back.
  await db.staffMember.update({ where: { userId: "job-lead" }, data: { pausedAt: null } });
  expect((await answer(paying, { do: "yes" }, "owner")).status).toBe(409);
  expect([(await answer(await asks("payouts"), { do: "yes" }, "owner")).status, await off()]).toEqual([200, []]);
});

it("one staff member can stop and restore streams, but the room and the command both wait for the streams gate", async () => {
  const name = "live_streams";
  expect((await press(name, { off: true, reason: "broken" })).status).toBe(200);
  expect((await room()).switches.find(row => row.name === name)?.off?.by).toBe("lead");
  expect((await press(name, { off: false })).status).toBe(200);
  expect((await room()).switches.find(row => row.name === name)?.off).toBeNull();
  root.auth.production = true;
  try {
    expect((await room()).switches.some(row => row.name === name)).toBe(false);
    expect((await press(name, { off: true, reason: "broken" })).status).toBe(404);
  } finally {
    root.auth.production = false;
  }
});

it("has no switch for payouts where nobody can be paid, and nobody asks for it there", async () => {
  await db.staffAsk.create({
    data: {
      kind: "payouts",
      subjectKind: "switch",
      subjectId: "payouts",
      why: "It works.",
      askedById: "job-owner",
      askedAt: new Date(),
    },
  });
  expect((await room()).asks).toMatchObject([{ kind: "payouts", why: "It works." }]);
  root.auth.production = true;
  try {
    expect((await room()).asks).toEqual([]);
    expect((await room()).switches.map(({ name }) => name)).not.toContain("payouts");
    for (const body of [
      { off: true, reason: "flood" },
      { off: false, why: "It works." },
    ])
      expect((await press("payouts", body)).status).toBe(404);
    expect(await db.staffSwitch.count()).toBe(0);
  } finally {
    root.auth.production = false;
  }
});

it("says that nothing is sold in production, where the switch opens nothing", async () => {
  expect((await room()).sells).toBe(true);
  root.auth.production = true;
  try {
    expect((await room()).sells).toBe(false);
    const buy = () =>
      visit("/api/extras/[extra=id]/buy", storeId("buyer"), {
        method: "POST",
        params: { extra: storeId("hats") },
        body: { method: "card", token: "fake-card", version: 1 },
      });
    expect((await buy()).status).toBe(404);
    expect((await press("buying", { off: true, reason: "flood" })).status).toBe(200);
    expect((await buy()).status).toBe(404);
  } finally {
    root.auth.production = false;
  }
});

it("closes sending a game from Studio, and opens it with one press", async () => {
  const send = () => studio("send", gameIn("waiting")),
    open = await send();
  expect(open[1]).not.toBe(closed);
  await press("new_games", { off: true, reason: "flood" });
  expect(await send()).toEqual([409, closed]);
  expect((await press("new_games", { off: false })).status).toBe(200);
  expect(await send()).toEqual(open);
});

it("puts an unchanged game back while new games are off, and not one that would go to a person again", async () => {
  const off = gameIn("taken_off"),
    where = { id: off.id },
    state = async () => {
      const { state, pendingSince } = await db.game.findUniqueOrThrow({ where });
      return [state, !!pendingSince];
    };
  const putBack = () => studio("state", off, { action: "put-back" });
  await db.game.update({ where, data: { livePullId: off.pullId, changedAt: new Date() } });
  await press("new_games", { off: true, reason: "flood" });
  expect([await putBack(), await state()]).toEqual([
    [409, closed],
    ["taken_off", false],
  ]);
  await db.game.update({ where, data: { changedAt: null } });
  expect((await putBack())[1]).toBeFalsy();
  expect(await state()).toEqual(["live", false]);
  // Open again, a changed one goes to a person.
  await db.game.update({ where, data: { state: "taken_off", changedAt: new Date() } });
  await press("new_games", { off: false });
  expect((await putBack())[1]).toBeFalsy();
  expect(await state()).toEqual(["waiting", true]);
});

it("lets a maker ask us to look again at a sent-back game while new games are off", async () => {
  const back = gameIn("sent_back");
  await press("new_games", { off: true, reason: "flood" });
  expect(await lookAgain(back)).toEqual({ asked: true });
  expect(await db.game.findUniqueOrThrow({ where: { id: back.id } })).toMatchObject({
    state: "waiting",
    pendingSince: expect.any(Date),
  });
});

it("keeps new files and a new picture for a live game out of To check while new games are off", async () => {
  const live = gameIn("live"),
    where = { id: live.id },
    waits = async () => {
      const { pendingSince, heldBannerKey } = await db.game.findUniqueOrThrow({ where });
      return [!!pendingSince, !!heldBannerKey];
    };
  await press("new_games", { off: true, reason: "flood" });
  expect([await banner(live), await waits()], "a picture alone").toEqual([
    [409, closed],
    [false, false],
  ]);
  expect((await studio("answers", live, newFiles))[0], "files are kept, and sent to nobody").toBe(200);
  expect([await banner(live), await waits()], "files, then a picture").toEqual([
    [409, closed],
    [false, false],
  ]);
  await press("new_games", { off: false });
  expect((await banner(live))[0]).toBe(204);
  expect(await waits()).toEqual([true, true]);
});

it("keeps the files of a game that waits as they are while new games are off", async () => {
  const waiting = gameIn("waiting"),
    now = () => db.game.findUniqueOrThrow({ where: { id: waiting.id }, include: { pulls: { select: { id: true } } } });
  await db.game.update({
    where: { id: waiting.id },
    data: { state: "waiting", pendingSince: new Date(), pendingPullId: waiting.pullId },
  });
  await press("new_games", { off: true, reason: "flood" });
  const before = await now();
  expect(await studio("answers", waiting, newFiles)).toEqual([409, closed]);
  expect(await now()).toEqual(before);
  await press("new_games", { off: false });
  expect((await studio("answers", waiting, newFiles))[0]).toBe(200);
  expect((await now()).pendingPullId).not.toBe(before.pendingPullId);
});

it("sends no changed game through asking us to look again while new games are off", async () => {
  const back = gameIn("sent_back"),
    where = { id: back.id };
  await db.appeal.deleteMany({ where: { userId: back.makerUserId } });
  await db.game.update({
    where,
    data: { state: "sent_back", pendingSince: null, pendingPullId: null, changedAt: null },
  });
  await press("new_games", { off: true, reason: "flood" });
  expect((await studio("answers", back, newFiles))[0]).toBe(200);
  expect([
    await lookAgain(back),
    await db.appeal.count({ where: { userId: back.makerUserId } }),
    (await db.game.findUniqueOrThrow({ where })).state,
  ]).toEqual([{ status: 409, data: { problem: closed } }, 0, "sent_back"]);
  await press("new_games", { off: false });
  expect(await lookAgain(back)).toEqual({ asked: true });
});
