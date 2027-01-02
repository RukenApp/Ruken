import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { readdirSync } from "node:fs";
import { seed } from "../../../scripts/seed-preview.ts";
import { may, POWERS, rolesOf, type Power, type StaffJob, type Tick } from "../../../src/features/staff/jobs.ts";
import { resetCodeApp } from "../../../src/features/staff/repository.ts";
import { codeAt } from "../../../src/features/staff/totp.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createSinkMailer } from "../../../src/lib/server/mail.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";
import { codeApps, sealKey } from "../../support/code-app.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { key, openDoor, type Door } from "./door.ts";
import { files, type Drive } from "./presses/drive.ts";
import { presses } from "./presses.ts";

// Makes every press in the manifest and reads the whole database round it: one line when it works, and not one changed
// row when it is refused or when its line cannot be kept (staff spec, section 3.2).
setDefaultTimeout(60_000);
const folder = new URL("./presses/", import.meta.url);
const drives: Drive[] = [];
for (const file of readdirSync(folder)
  .filter(name => name.endsWith(".drives.ts"))
  .sort())
  drives.push(...(await import(new URL(file, folder).href)).drives);

const origin = "https://example.test",
  jobs = POWERS.every_job;
/** What a press leaves for after its answer. Here it is over before `send` gives the answer back. */
const later: Promise<void>[] = [];
const root = {
  inviteOnly: true,
  texter: createFakeTexter(),
  mailer: createSinkMailer(),
  files,
  runInBackground: (task: () => Promise<void>) => {
    later.push(task());
  },
  auth: { baseURL: origin, secret: "test", production: false },
  bans: { phoneKey: new Uint8Array(32).fill(9) },
  staff: { sealKey },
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
  looker: { name: "fake" },
  translator: { name: "off" },
  looks: { saidKey: new Uint8Array(32), postLockSince: "2027-01-31" },
};

/** Every row of every table, but the counters a limit keeps, which count a refused press too. */
async function everything(db: TestDatabase["prisma"]) {
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> 'RateLimit'`;
  const rows = await db.$queryRawUnsafe<{ name: string; hash: string }[]>(
    tables
      .map(
        ({ name }) =>
          `SELECT '${name}' AS name, md5(coalesce(string_agg(t::text, '|' ORDER BY t::text), '')) AS hash FROM "${name}" t`,
      )
      .join(" UNION ALL "),
  );
  return Object.fromEntries(rows.map(({ name, hash }) => [name, hash]));
}
/** Runs some work while no line can be kept. */
async function withoutLines(db: TestDatabase["prisma"], work: () => Promise<unknown>) {
  await db.$executeRaw`CREATE FUNCTION no_line() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'no line today'; END $$`;
  await db.$executeRaw`CREATE TRIGGER no_line BEFORE INSERT ON "StaffRecord" FOR EACH ROW EXECUTE FUNCTION no_line()`;
  try {
    await work();
  } finally {
    await db.$executeRaw`DROP FUNCTION no_line() CASCADE`;
  }
}
/** Runs some work while everyone on staff but `jobchecker` is paused. */
async function withNobodyElse<T>(db: TestDatabase["prisma"], work: () => Promise<T>) {
  const others = {
    userId: {
      in: (
        await db.staffMember.findMany({ where: { endedAt: null, pausedAt: null, userId: { not: "jobchecker" } } })
      ).map(({ userId }) => userId),
    },
  };
  await db.staffMember.updateMany({ where: others, data: { pausedAt: new Date() } });
  try {
    return await work();
  } finally {
    await db.staffMember.updateMany({ where: others, data: { pausedAt: null } });
  }
}

const DOOR = "/staff/sign-in?/";
it("makes every press there is, for each line it can write", () => {
  const lines = presses.flatMap(({ press, lines }) => Object.keys(lines).map(action => press + " " + action));
  const made = [...drives.map(({ press, action }) => press + " " + action), ...Object.keys(AT_THE_DOOR)];
  expect([...new Set(made)].sort()).toEqual(lines.sort());
});

describe("a staff press", () => {
  let database: TestDatabase, db: TestDatabase["prisma"];
  beforeAll(async () => {
    database = await startTestDatabase();
    db = database.prisma;
    await seed(db as unknown as PrismaClient);
    for (const job of jobs)
      await db.user.create({
        data: {
          id: "job" + job,
          name: job,
          email: job + "@example.test",
          staffAssignments: { create: rolesOf(job).map(role => ({ role })) },
        },
      });
    // There is one Owner at a time, and here it is `jobowner`.
    await db.staffMember.updateMany({ where: { job: "owner" }, data: { endedAt: new Date() } });
    for (const job of jobs) await atWork(db, "job" + job, job);
  });
  afterAll(async () => {
    await database?.stop();
  });

  // One person of each job makes every press here, which is more than anyone may in 10 minutes.
  beforeEach(async () => {
    await db.rateLimit.deleteMany({ where: { key: { contains: ":job" } } });
  });

  async function send(
    { press }: Drive,
    params: object,
    job: string | null,
    body: object,
    key = crypto.randomUUID(),
    from = origin,
    ticks: Tick[] = [],
  ) {
    const [method, id] = press.split(" ") as [string, string];
    const route = await import(`../../../src/routes${id}/+server.ts`);
    const url = new URL(origin),
      userId = job ? "job" + job : "seed-member-one";
    const request = new Request(url, {
      method,
      body: body instanceof ReadableStream ? body : JSON.stringify(body),
      headers: { origin: from, "content-type": "application/json", "Idempotency-Key": key },
    });
    const event = {
      request,
      url,
      params,
      locals: {
        root,
        viewer: { userId, ageBand: "adult" },
        staff: job && { userId, sessionId: userId + "-staff", job, ticks, firstWeek: false, solo: true },
      },
    };
    const said = await databasePerRequest(
      () => db,
      () => {},
    )({ event: {} as never, resolve: () => route[method](event) });
    // The month's file is sent by that work, which goes on only while someone reads it.
    const [read] = await Promise.all([said.body && said.arrayBuffer(), ...later.splice(0)]);
    return new Response(read, said);
  }

  it.each(drives.map((drive, n) => ({ n, name: drive.press + " writes " + drive.action, drive })))(
    "$n $name",
    async ({ drive }) => {
      const { press, action, make, again, same, alone, later, room, limit, also = [], status = 200, by } = drive,
        power = presses.find(row => row.press === press)!.lines[action] as Power;
      const { params, body, stale, subject, why, detail, aiCallId } = await make(db, {});
      const before = await everything(db),
        allowed = jobs.filter(job => may(job, [], power)),
        who = by ?? allowed.at(-1)!,
        actorId = "job" + who;

      for (const job of [null, ...jobs.filter(job => !allowed.includes(job))])
        expect((await send(drive, params, job, body)).status, String(job)).toBe(404);
      expect((await send(drive, params, who, body, undefined, "https://other.test")).status).toBe(403);
      expect([400, 409]).toContain((await send(drive, params, who, {})).status);
      if (stale) expect((await send(drive, params, who, stale)).status).toBe(409);
      const key = (limit ?? "api:actions:") + actorId,
        full = { count: 1000, lastRequest: BigInt(Date.now()) };
      await db.rateLimit.upsert({ where: { key }, create: { id: key, key, ...full }, update: full });
      const limited = await send(drive, params, who, body);
      expect([limited.status, limited.headers.get("cache-control")]).toEqual([429, "private, no-store"]);
      // Look up and the account page say to wait in words only.
      if (!limit) expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
      await db.rateLimit.delete({ where: { key } });
      if (!later)
        await withoutLines(db, async () => {
          await expect(send(drive, params, who, body)).rejects.toThrow(drive.hides ?? "no line today");
        });
      expect(await everything(db)).toEqual(before);

      const seen = (await db.staffRecord.findMany({ select: { id: true } })).map(({ id }) => id),
        start = Date.now(),
        once = crypto.randomUUID();
      const response = await send(drive, params, who, body, once);
      expect([response.status, response.headers.get("cache-control")]).toEqual([status, "private, no-store"]);
      const lines = () => db.staffRecord.findMany({ where: { id: { notIn: seen } } });
      const all = await lines(),
        written = all.filter(line => line.action === action);
      expect(
        all
          .filter(line => line.action !== action)
          .map(line => line.action)
          .sort(),
      ).toEqual(also.toSorted());
      expect(written).toEqual([
        {
          id: expect.any(String),
          at: expect.any(Date),
          actor: "person",
          actorId,
          job: who,
          action,
          room: room ?? (press.includes("/games/") ? "games" : "reports"),
          subjectKind: subject?.kind ?? null,
          subjectId: subject?.id ?? null,
          why: why ?? null,
          doneAlone: false,
          aiCallId: aiCallId ?? null,
          detail: detail ?? null,
        },
      ]);
      expect(Math.abs(written[0]!.at.getTime() - start)).toBeLessThan(30_000);
      const after = await everything(db);
      expect(
        Object.keys(after).filter(table => after[table] !== before[table]).length,
        "the press changed something beside the record",
      ).toBeGreaterThan(alone ? 0 : 1);
      // Looking or saving again is another press. Anything else sent twice is one, or is refused.
      if (again) return;
      await send(drive, params, who, body, once);
      expect(same ? [status] : [404, 409]).toContain((await send(drive, params, who, body)).status);
      expect(await lines()).toHaveLength(1 + also.length);
      expect(await everything(db)).toEqual(after);
    },
  );

  /** Someone whose job doesn't have the power, and the tick that gives it or opens more of the room. No tick gives the rest. */
  const TICKED: Partial<Record<Power, [StaffJob, Tick[]]>> = {
    to_check: ["read_only", ["to_check"]],
    reports: ["read_only", ["safety"]],
    look_up: ["read_only", ["help"]],
    refund: ["read_only", ["help"]],
    refund_yes: ["read_only", ["money"]],
    money_see: ["checker", ["money"]],
    money_move: ["read_only", ["money"]],
    every_job: ["checker", ["record"]],
  };
  const LOST: Record<string, (userId: string) => Promise<unknown>> = {
    "is taken off staff": userId => db.staffMember.update({ where: { userId }, data: { endedAt: new Date() } }),
    "is paused": userId => db.staffMember.update({ where: { userId }, data: { pausedAt: new Date() } }),
    "gets another job": userId => db.staffMember.update({ where: { userId }, data: { job: "help" } }),
    "has their code app reset": userId => db.$transaction(tx => resetCodeApp(tx as never, userId)),
    "signs out": userId => db.session.deleteMany({ where: { userId } }),
    "loses their tick": userId => db.staffTick.deleteMany({ where: { userId } }),
  };
  it.each(drives.map((drive, n) => ({ n, name: drive.press + " writes no " + drive.action, drive })))(
    "$n $name when who presses loses their place half way through",
    async ({ drive }) => {
      const { press, action, make, status = 200, by } = drive,
        power = presses.find(row => row.press === press)!.lines[action] as Power;
      const byJob: [StaffJob, Tick[]] = [by ?? jobs.filter(job => may(job, [], power)).at(-1)!, []],
        byTick = TICKED[power];
      const { params, body } = await make(db, {}),
        bytes = new TextEncoder().encode(JSON.stringify(body)),
        half = bytes.length >> 1;
      /** Sends half a body, runs `meanwhile` once the server has asked for the rest, then sends that. */
      const halves = async (job: StaffJob, ticks: Tick[], meanwhile: (userId: string) => Promise<unknown>) => {
        const staff = await atWork(db, "job" + job, job, ticks);
        await db.staffAssignment.createMany({
          data: rolesOf(job, ticks).map(role => ({ userId: staff.userId, role })),
          skipDuplicates: true,
        });
        let parts = 0;
        return send(
          drive,
          params,
          job,
          new ReadableStream(
            {
              async pull(to) {
                if (!parts++) return to.enqueue(bytes.slice(0, half));
                await meanwhile(staff.userId);
                to.enqueue(bytes.slice(half));
                to.close();
              },
            },
            { highWaterMark: 0 },
          ),
          undefined,
          undefined,
          ticks,
        );
      };
      try {
        for (const [what, lose] of Object.entries(LOST)) {
          const who = what === "loses their tick" ? byTick : byJob;
          if (!who) continue;
          let before = {};
          const refused = await halves(...who, async userId => {
            await lose(userId);
            before = await everything(db);
          });
          expect([refused.status, await refused.text(), refused.headers.get("cache-control")], what).toEqual([
            404,
            "",
            "private, no-store",
          ]);
          expect(await everything(db), what).toEqual(before);
        }
        // A tick more takes nothing away.
        const [job, ticks] = byTick ?? byJob;
        // Their app was reset above when nobody has it by a tick.
        if ("code" in body) await codeApps(db, "job" + job);
        expect(
          (await halves(job, ticks, userId => atWork(db, userId, job, [...new Set<Tick>([...ticks, "money"])]))).status,
        ).toBe(status);
      } finally {
        for (const [job] of [byJob, byTick ?? byJob]) {
          const userId = "job" + job;
          await db.staffAssignment.deleteMany({ where: { userId } });
          await db.staffAssignment.createMany({ data: rolesOf(job).map(role => ({ userId, role })) });
          await atWork(db, userId, job);
        }
      }
    },
  );

  const cases = drives.flatMap(drive => (drive.own ?? []).map(whose => ({ drive, whose })));
  it.each(
    cases.map(({ drive, whose }, n) => ({ n, name: drive.action + " on their own as its " + whose, drive, whose })),
  )("$n nobody does $name unless nobody else can", async ({ drive, whose }) => {
    const { params, body, subject } = await drive.make(db, { [whose]: "jobchecker" }),
      before = await everything(db);
    const refused = await send(drive, params, "checker", body);
    expect([refused.status, await refused.text()]).toEqual([404, ""]);
    expect(await everything(db)).toEqual(before);
    // What the request says about it changes nothing.
    expect([400, 404]).toContain((await send(drive, params, "checker", { ...body, solo: true, own: null })).status);
    expect(await everything(db)).toEqual(before);
    const seen = (await db.staffRecord.findMany({ select: { id: true } })).map(({ id }) => id);
    expect((await withNobodyElse(db, () => send(drive, params, "checker", body))).status).toBe(drive.status ?? 200);
    expect(
      await db.staffRecord.findMany({
        where: { id: { notIn: seen } },
        select: { action: true, actorId: true, subjectId: true, doneAlone: true },
      }),
    ).toEqual([{ action: drive.action, actorId: "jobchecker", subjectId: subject!.id, doneAlone: true }]);
  });

  it("says on the page why someone else decides, and not when nobody else can", async () => {
    const page = async (address: string, params: object) => {
      const { load } = await import(`../../../src/routes/staff/${address}/+page.server.ts`);
      const event = {
        params,
        url: new URL(origin),
        locals: {
          root,
          viewer: { userId: "jobchecker" },
          staff: { userId: "jobchecker", job: "checker", ticks: [], solo: true },
        },
      };
      return (
        await databasePerRequest(
          () => db,
          () => {},
        )({ event: {} as never, resolve: async () => Response.json(await load(event)) })
      ).json();
    };
    const address = {
      creators: "reports/clip/[post=id]",
      games: "games/[slug]",
      reports: "reports/[slug]",
      page: "reports/page/[handle]",
      posts: "reports/post/[kind=post]/[id=id]",
      help: "reports/help/[id=id]",
      listings: "store/[listing=id]",
    };
    for (const { drive, whose } of [
      ...cases,
      ...drives.filter(({ own }) => own).map(drive => ({ drive, whose: "nobody" })),
    ]) {
      // Held is one list, and tests/features/staff/held.pg.ts reads whose each card is. The queue has no case of its own to open.
      if (drive.room === "held" || drive.alone) continue;
      // Locking a game file has no page of its own. Open the game check or report that holds the button.
      const screen =
        drive.press === "POST /api/staff/child-safety"
          ? drives.find(other => other.press === `POST /api/staff/${drive.room}/[slug]`)!
          : drive;
      const { params } = await screen.make(db, { [whose]: "jobchecker" }),
        room = (screen.press.includes("/page/") ? "page" : screen.press.split("/")[3]) as keyof typeof address;
      const at = room === "help" ? { id: params.message } : params,
        own = { writer: "yours", reporter: "reported", maker: "on_your_game" }[whose] ?? null;
      expect((await page(address[room], at)).view.own, drive.action + " " + whose).toBe(own);
      expect((await withNobodyElse(db, () => page(address[room], at))).view.own).toBeNull();
    }
  });
});

type Ready = { form?: Record<string, string>; viewer: Awaited<ReturnType<Door["person"]>>; staff?: object };
const checker = { job: "checker", app: true } as const;
/** The door's own lines, from Unit B. Nobody there has a power yet, so what is refused is a press with nobody signed in. */
const AT_THE_DOOR: Record<string, (door: Door) => Promise<Ready>> = {
  ["POST " + DOOR + "sign-in sign_in"]: async t => ({
    viewer: await t.person("who", checker),
    form: { code: await t.code() },
  }),
  ["POST " + DOOR + "sign-in sign_in.wrong_code"]: async t => ({
    viewer: await t.person("who", checker),
    form: { code: await t.wrongCode() },
  }),
  ["POST " + DOOR + "sign-in sign_in.locked"]: async t => {
    const viewer = await t.person("who", checker);
    for (let n = 0; n < 4; n++) await t.signIn(viewer, await t.wrongCode());
    return { viewer, form: { code: await t.wrongCode() } };
  },
  ["POST " + DOOR + "set-up sign_in.set_up"]: async t => {
    const viewer = await t.person("who", { job: "checker" }),
      secret = await t.rows.setUpSecret("who", viewer.sessionId, key);
    return { viewer, form: { code: await codeAt(secret!, t.clock.epochMs()) } };
  },
  ["POST " + DOOR + "lost-phone sign_in.lost_phone"]: async t => ({ viewer: await t.person("who", checker) }),
  ["POST " + DOOR + "sign-out sign_in.sign_out"]: async t => {
    const viewer = await t.person("who", checker),
      token = await t.signedIn(viewer);
    return { viewer, staff: (await t.rows.session(token, viewer, false))! };
  },
};

describe("a press at the door", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await startTestDatabase();
  });
  afterAll(async () => {
    await database?.stop();
  });

  it.each(Object.entries(AT_THE_DOOR))("%s", async (name, ready) => {
    const t = await openDoor(database),
      { form = {}, viewer, staff = null } = await ready(t);
    const [, address, action] = name.split(" ") as [string, string, string];
    const { actions } = await import("../../../src/routes/staff/sign-in/+page.server.ts");
    const send = (locals: object) => {
      const url = new URL("http://localhost:5173" + address),
        body = new FormData();
      for (const [field, value] of Object.entries(form)) body.set(field, value);
      const event = {
        url,
        request: new Request(url, { method: "POST", body }),
        getClientAddress: () => "192.0.2.1",
        cookies: { get: () => undefined, set() {}, delete() {} },
        locals: { root: t.root, ...locals },
      };
      return t.inside(async () => {
        const run = actions[address.slice(DOOR.length) as keyof typeof actions];
        // A form action redirects by throwing.
        try {
          return await run(event as never);
        } catch (thrown) {
          if (thrown instanceof Error) throw thrown;
          return thrown;
        }
      });
    };
    const before = await everything(t.db),
      seen = (await t.db.staffRecord.findMany({ select: { id: true } })).map(({ id }) => id);
    await send({ viewer: null, staff: null });
    await withoutLines(t.db, async () => {
      await expect(send({ viewer, staff })).rejects.toThrow("no line today");
    });
    expect(await everything(t.db)).toEqual(before);
    await send({ viewer, staff });
    expect(await t.db.staffRecord.findMany({ where: { id: { notIn: seen } }, omit: { id: true, at: true } })).toEqual([
      {
        actor: "person",
        actorId: "who",
        job: "checker",
        action,
        room: "sign_in",
        subjectKind: null,
        subjectId: null,
        why: null,
        doneAlone: false,
        aiCallId: null,
        detail: null,
      },
    ]);
  });
});
