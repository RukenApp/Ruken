import { afterAll, beforeAll, beforeEach, describe, expect, it, setDefaultTimeout } from "bun:test";
import { createHash } from "node:crypto";
import { endStaffSessions, resetCodeApp } from "../../../src/features/staff/repository.ts";
import { staffDoor } from "../../../src/features/staff/staff.ts";
import { codeAt, fromBase32 } from "../../../src/features/staff/totp.ts";
import { POST as resetJob } from "../../../src/routes/jobs/staff-code-reset/+server.ts";
import { type Door, key, MINUTE, origin, openDoor } from "./door.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

type Person = Awaited<ReturnType<Door["person"]>>;
setDefaultTimeout(30_000);
let database: TestDatabase, t: Door;
beforeAll(async () => {
  database = await startTestDatabase();
}, 60_000);
beforeEach(async () => {
  t = await openDoor(database);
});
afterAll(async () => {
  await database?.stop();
});

const rolesOf = async (userId: string) =>
  (await t.db.staffAssignment.findMany({ where: { userId }, select: { role: true } })).map(({ role }) => role).sort();

describe("set up", () => {
  const door = () => staffDoor(t.root, t.clock);
  const open = (who: Person) => t.inside(() => door().open(who));

  it.each([
    ["owner", "owner", ["owner"]],
    ["head_curator", "lead", ["head_curator", "moderator"]],
    ["curator", "checker", ["curator"]],
    ["moderator", "checker", ["curator", "moderator"]],
    ["support", "help", ["support"]],
    ["finance", "money", ["finance"]],
  ] as const)(
    "puts someone with the %s role on staff as %s when their first six numbers are right",
    async (role, job, roles) => {
      const who = await t.person("new", { role });
      const shown = await open(who);
      if (shown.state !== "set-up") throw new Error(shown.state);
      expect(await open(who)).toEqual(shown);
      expect(shown.link).toBe(`otpauth://totp/Ruken%20staff:new?secret=${shown.key}&issuer=Ruken%20staff`);
      const made = fromBase32(shown.key)!;
      expect(made).toHaveLength(20);
      const right = await codeAt(made, t.clock.epochMs());
      expect(await t.inside(() => door().setUp(who, String((Number(right) + 1) % 1e6).padStart(6, "0")))).toEqual({
        outcome: "wrong",
      });
      expect([await t.db.staffMember.count(), await t.db.staffSession.count(), await t.lines()]).toEqual([0, 0, []]);

      const result = await t.inside(() => door().setUp(who, right));
      if (result.outcome !== "in") throw new Error(result.outcome);
      expect(await t.rows.session(result.token, who, true)).toEqual({
        userId: "new",
        sessionId: expect.any(String),
        job,
        ticks: [],
        firstWeek: false,
        solo: true,
      });
      expect(await t.lines()).toEqual(["sign_in.set_up new"]);
      expect(await rolesOf("new")).toEqual([...roles]);
      // Shown once: the secret is sealed, and nothing hands it out again.
      expect((await open(who)).state).toBe("code");
      const app = await t.db.staffCodeApp.findUniqueOrThrow({ where: { userId: "new" } });
      expect(Buffer.from(app.sealed).includes(Buffer.from(made))).toBe(false);
      // The first six numbers are used up.
      expect(await t.rows.signIn("new", who.sessionId, right, key)).toEqual({ outcome: "wrong" });
    },
  );

  it("takes no role away from someone who held more than their job does", async () => {
    const who = await t.person("new", { role: "moderator" });
    await t.db.staffAssignment.createMany({
      data: [
        { userId: "new", role: "finance" },
        { userId: "new", role: "support" },
      ],
    });
    const shown = await open(who);
    if (shown.state !== "set-up") throw new Error(shown.state);
    const result = await t.inside(async () =>
      door().setUp(who, await codeAt(fromBase32(shown.key)!, t.clock.epochMs())),
    );
    if (result.outcome !== "in") throw new Error(result.outcome);
    expect(await t.rows.session(result.token, who, true)).toMatchObject({ job: "checker" });
    expect(await rolesOf("new")).toEqual(["curator", "finance", "moderator", "support"]);
  });

  it("keeps the job and the first week of someone a Lead added", async () => {
    const who = await t.person("new", { job: "money" });
    const shown = await open(who);
    if (shown.state !== "set-up") throw new Error(shown.state);
    const result = await t.inside(async () =>
      door().setUp(who, await codeAt(fromBase32(shown.key)!, t.clock.epochMs())),
    );
    if (result.outcome !== "in") throw new Error(result.outcome);
    expect(await t.rows.session(result.token, who, true)).toMatchObject({ job: "money", firstWeek: true });
    expect(await t.db.staffMember.findUniqueOrThrow({ where: { userId: "new" } })).toMatchObject({
      addedById: "owner",
      aloneAt: null,
    });
  });

  it("asks for the password again when the member signed in more than 10 minutes ago", async () => {
    const who = await t.person("new", { role: "curator" });
    const shown = await open(who);
    if (shown.state !== "set-up") throw new Error(shown.state);
    t.clock.advance(10 * MINUTE + 1);
    expect(await open(who)).toEqual({ state: "password", name: "Name of new" });
    expect(
      await t.inside(async () => door().setUp(who, await codeAt(fromBase32(shown.key)!, t.clock.epochMs()))),
    ).toEqual({ outcome: "refused" });
    expect(await t.db.staffMember.count()).toBe(0);
  });

  it("finishes once when two requests carry the same numbers", async () => {
    const who = await t.person("new", { role: "curator" });
    const shown = await open(who);
    if (shown.state !== "set-up") throw new Error(shown.state);
    const right = await codeAt(fromBase32(shown.key)!, t.clock.epochMs());
    const both = await Promise.all([1, 2].map(() => t.rows.finishSetUp("new", who.sessionId, right, key)));
    expect(both.map(({ outcome }) => outcome).sort()).toEqual(["in", "refused"]);
    expect([await t.db.staffSession.count(), await t.lines()]).toEqual([1, ["sign_in.set_up new"]]);
  });

  it("confirms only a secret no other member session has seen", async () => {
    const real = await t.person("new", { role: "curator" }),
      thief = await t.memberSession(real, "thief");
    const keyFor = async (who: Person) => {
      const shown = await open(who);
      if (shown.state !== "set-up") throw new Error(shown.state);
      return fromBase32(shown.key)!;
    };
    const finish = async (who: Person, secret: Uint8Array<ArrayBuffer>) =>
      t.inside(async () => door().setUp(who, await codeAt(secret, t.clock.epochMs())));

    // Both ways round: whoever opened set-up last has the only secret that works.
    const seen = await keyFor(thief),
      first = await keyFor(real);
    expect(first).not.toEqual(seen);
    expect(await finish(thief, seen)).toEqual({ outcome: "changed" });
    await keyFor(thief);
    // Set-up opened between this page's load and its press. It is told so, and has a new secret to scan.
    expect(await finish(real, first)).toEqual({ outcome: "changed" });
    expect([await t.db.staffMember.count(), await t.lines()]).toEqual([0, []]);
    const second = await keyFor(real);
    expect(second).not.toEqual(first);
    expect((await finish(real, second)).outcome).toBe("in");

    t.clock.advance(MINUTE);
    expect(await open(thief)).toMatchObject({ state: "code" });
    expect(await t.inside(async () => door().code(thief, await codeAt(seen, t.clock.epochMs())))).toEqual({
      outcome: "wrong",
    });
    expect((await t.inside(async () => door().code(real, await codeAt(second, t.clock.epochMs())))).outcome).toBe("in");
  });

  it("shows two tabs the same secret, even when they open at once", async () => {
    const who = await t.person("new", { role: "curator" });
    const shown = await Promise.all([1, 2, 3].map(() => t.rows.setUpSecret("new", who.sessionId, key)));
    expect(shown[0]).toHaveLength(20);
    expect(shown[1]).toEqual(shown[0]!);
    expect(shown[2]).toEqual(shown[0]!);
  });

  it("offers nothing to a member who is not staff", async () => {
    const member = await t.person("member");
    expect(await open(member)).toEqual({ state: "password", name: null });
    expect(await t.rows.finishSetUp("member", member.sessionId, "123456", key)).toEqual({ outcome: "refused" });
    expect(await t.db.staffCodeApp.count()).toBe(0);
  });
});

describe("the six numbers", () => {
  it("open one session when two requests carry the same code, and never work again", async () => {
    const who = await t.person("checker", { job: "checker", app: true });
    const typed = await t.code();
    const both = await Promise.all([1, 2, 3, 4].map(() => t.signIn(who, typed)));
    expect(both.map(({ outcome }) => outcome).sort()).toEqual(["in", "wrong", "wrong", "wrong"]);
    expect(await t.db.staffSession.count()).toBe(1);
    // A code from an earlier step is refused as well, though it was never typed.
    expect(await t.signIn(who, await t.code(-1))).toEqual({ outcome: "wrong" });
  });

  it("claims a step in the database even when two requests have both read the one before", async () => {
    const who = await t.person("checker", { job: "checker", app: true });
    const step = BigInt(Math.floor(t.clock.epochMs() / 30_000));
    // Something else claims the step after this sign-in has read the row and before it claims.
    const held = t.db.$transaction(async tx => {
      await tx.staffCodeApp.update({ where: { userId: "checker" }, data: { lastStep: step } });
      await new Promise(resolve => setTimeout(resolve, 700));
    });
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(await t.signIn(who)).toEqual({ outcome: "wrong" });
    await held;
    expect(await t.db.staffSession.count()).toBe(0);
  });

  it("lock staff sign-in for 15 minutes on the fifth wrong code, and refuse the right one meanwhile", async () => {
    const who = await t.person("checker", { job: "checker", app: true });
    for (let i = 0; i < 4; i++) expect(await t.signIn(who, await t.wrongCode())).toEqual({ outcome: "wrong" });
    expect(await t.signIn(who, await t.wrongCode())).toEqual({ outcome: "locked" });
    expect(await t.signIn(who)).toEqual({ outcome: "locked" });
    expect(await t.inside(() => staffDoor(t.root, t.clock).open(who))).toMatchObject({ state: "locked" });
    expect(await t.lines()).toEqual(["sign_in.locked checker", ...Array(4).fill("sign_in.wrong_code checker")]);
    t.clock.advance(15 * MINUTE - 1000);
    expect(await t.signIn(who)).toEqual({ outcome: "locked" });
    t.clock.advance(1000);
    expect(await t.signIn(who)).toMatchObject({ outcome: "in" });
  });

  it("count five wrong ones exactly when they come at once, and forget them after a right one", async () => {
    const who = await t.person("checker", { job: "checker", app: true });
    const typed = await t.wrongCode();
    for (let i = 0; i < 4; i++) await t.signIn(who, typed);
    await t.signedIn(who);
    t.clock.advance(MINUTE);
    const burst = await Promise.all(Array.from({ length: 8 }, async () => t.signIn(who, await t.wrongCode())));
    expect(burst.filter(({ outcome }) => outcome === "wrong")).toHaveLength(4);
    expect((await t.lines()).filter(line => line.startsWith("sign_in.locked"))).toHaveLength(1);
  });

  it.each(["", "12345", "1234567", "abcdef", "12 456"])("refuse %p", async typed => {
    expect(await t.signIn(await t.person("checker", { job: "checker", app: true }), typed)).toEqual({
      outcome: "wrong",
    });
  });

  it("keep only the hash of the session's token, and write a line with ids alone", async () => {
    const who = await t.person("checker", { job: "checker", app: true });
    const token = await t.signedIn(who);
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
    const row = await t.db.staffSession.findFirstOrThrow();
    expect(row.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
    expect(JSON.stringify([row, await t.db.staffRecord.findMany()])).not.toContain(token);
    expect(await t.db.staffRecord.findFirst({ omit: { id: true } })).toEqual({
      at: row.madeAt,
      actor: "person",
      actorId: "checker",
      job: "checker",
      action: "sign_in",
      room: "sign_in",
      subjectKind: null,
      subjectId: null,
      why: null,
      doneAlone: false,
      aiCallId: null,
      detail: null,
    });
  });
});

describe("the staff session", () => {
  it("goes idle after 30 minutes, and only a request to a staff address keeps it", async () => {
    const who = await t.person("checker", { job: "checker", app: true }),
      token = await t.signedIn(who);
    t.clock.advance(29 * MINUTE);
    expect(await t.rows.session(token, who, true)).not.toBeNull();
    t.clock.advance(29 * MINUTE);
    expect(await t.rows.session(token, who, false)).not.toBeNull();
    t.clock.advance(MINUTE);
    expect(await t.rows.session(token, who, true)).toBeNull();
  });

  it("ends after 12 hours however busy it is", async () => {
    const who = await t.person("checker", { job: "checker", app: true }),
      token = await t.signedIn(who);
    for (let i = 0; i < 28; i++) {
      t.clock.advance(25 * MINUTE);
      expect(await t.rows.session(token, who, true)).not.toBeNull();
    }
    t.clock.advance(20 * MINUTE);
    expect(await t.rows.session(token, who, true)).toBeNull();
  });

  it("opens for nobody else, and for no other member session", async () => {
    const who = await t.person("checker", { job: "checker", app: true }),
      other = await t.person("lead", { job: "lead", app: true });
    const token = await t.signedIn(who);
    expect(await t.rows.session(token, { ...who, sessionId: "another" }, true)).toBeNull();
    expect(await t.rows.session(token, other, true)).toBeNull();
    expect(await t.rows.session(token + "x", who, true)).toBeNull();
    expect(await t.rows.session((await t.db.staffSession.findFirstOrThrow()).tokenHash, who, true)).toBeNull();
  });

  const at = () => new Date(t.clock.epochMs());
  it.each([
    ["a pause", () => t.db.staffMember.update({ where: { userId: "checker" }, data: { pausedAt: at() } }), "refused"],
    [
      "leaving staff",
      () => t.db.staffMember.update({ where: { userId: "checker" }, data: { endedAt: at() } }),
      "refused",
    ],
    ["a reset", () => t.db.$transaction(tx => resetCodeApp(tx, "checker", t.clock)), "refused"],
    ["ending every session", () => t.db.$transaction(tx => endStaffSessions(tx, "checker", t.clock)), "in"],
  ] as const)("is refused at once after %s", async (_, end, next) => {
    const who = await t.person("checker", { job: "checker", app: true }),
      token = await t.signedIn(who);
    await end();
    expect(await t.rows.session(token, who, true)).toBeNull();
    t.clock.advance(MINUTE);
    expect((await t.signIn(who)).outcome).toBe(next);
  });

  it("knows its ticks, and whether anyone else could give a second yes", async () => {
    const who = await t.person("owner", { job: "owner", app: true }),
      token = await t.signedIn(who);
    await t.db.staffTick.create({ data: { userId: "owner", room: "money", givenById: "owner", givenAt: at() } });
    await t.person("checker", { job: "checker" });
    expect(await t.rows.session(token, who, true)).toMatchObject({ job: "owner", ticks: ["money"], solo: true });
    await t.person("lead", { job: "lead" });
    expect(await t.rows.session(token, who, true)).toMatchObject({ solo: false });
    await t.db.staffMember.update({ where: { userId: "lead" }, data: { pausedAt: at() } });
    expect(await t.rows.session(token, who, true)).toMatchObject({ solo: true });
  });

  it("ends when the person signs out of the staff pages, with one line", async () => {
    const who = await t.person("checker", { job: "checker", app: true }),
      token = await t.signedIn(who);
    const staff = (await t.rows.session(token, who, true))!;
    await t.rows.signOut(staff);
    await t.rows.signOut(staff);
    expect(await t.rows.session(token, who, true)).toBeNull();
    expect(await t.lines()).toEqual(["sign_in checker", "sign_in.sign_out checker"]);
  });
});

describe("a lost phone", () => {
  it("asks once, a Lead when there is one and the Owner when there is not", async () => {
    const who = await t.person("checker", { job: "checker", app: true }),
      lead = await t.person("lead", { job: "lead", app: true });
    const opened = () => t.inside(() => staffDoor(t.root, t.clock).open(who));
    expect(await opened()).toMatchObject({ state: "code", ask: "lead", asked: false });
    expect([await t.rows.askLostPhone("checker"), await t.rows.askLostPhone("checker")]).toEqual(["lead", "lead"]);
    expect(await t.lines()).toEqual(["sign_in.lost_phone checker"]);
    expect(await opened()).toMatchObject({ state: "lost-sent", asked: true });
    expect(await t.rows.askLostPhone(lead.userId)).toBe("owner");
    await t.db.staffMember.update({ where: { userId: "lead" }, data: { endedAt: new Date() } });
    expect(await opened()).toMatchObject({ ask: "owner" });
    // Signing in with the code app says the phone turned up.
    await t.signedIn(who);
    expect(await opened()).toMatchObject({ state: "code", asked: false });
  });

  it("has nobody to ask for the Owner, a member, or someone who left", async () => {
    await t.person("owner", { job: "owner", app: true });
    await t.person("member");
    await t.person("left", { job: "help", app: true });
    await t.db.staffMember.update({ where: { userId: "left" }, data: { endedAt: new Date() } });
    for (const id of ["owner", "member", "left"]) expect(await t.rows.askLostPhone(id)).toBeNull();
    expect(await t.lines()).toEqual([]);
  });

  const job = (authorization?: string) =>
    t.inside(async () =>
      resetJob({
        request: new Request(origin, { method: "POST", ...(authorization && { headers: { authorization } }) }),
        locals: { root: t.root },
      } as never),
    );

  it("is reset for the Owner alone by the job, behind the jobs secret", async () => {
    const owner = await t.person("owner", { job: "owner", app: true });
    await t.person("lead", { job: "lead", app: true });
    const token = await t.signedIn(owner);
    for (const header of [undefined, "Bearer wrong", "the jobs secret"]) {
      const refused = await job(header);
      expect([refused.status, await refused.text()]).toEqual([404, ""]);
    }
    expect(await t.db.staffCodeApp.count()).toBe(2);
    const done = await job("Bearer the jobs secret");
    expect([done.status, await done.json()]).toEqual([200, { reset: true }]);
    expect(await t.db.staffCodeApp.findMany({ select: { userId: true } })).toEqual([{ userId: "lead" }]);
    expect(await t.rows.session(token, owner, true)).toBeNull();
    expect((await t.inside(() => staffDoor(t.root, t.clock).open(owner))).state).toBe("set-up");
    expect(await t.db.staffRecord.findFirstOrThrow({ where: { actor: "system" } })).toMatchObject({
      action: "sign_in.reset",
      subjectKind: "account",
      subjectId: "owner",
      actorId: null,
    });
  });

  it("answers the job 409 when the Owner has no code app", async () => {
    await t.person("lead", { job: "lead", app: true });
    const none = await job("Bearer the jobs secret");
    expect([none.status, await none.json()]).toEqual([409, { reset: false }]);
    expect(await t.db.staffCodeApp.count()).toBe(1);
  });
});

describe("someone whose job has ended or is paused", () => {
  it.each([
    ["endedAt", "out"],
    ["pausedAt", "paused"],
  ] as const)("with %s set, sees %s and gets in no way", async (field, state) => {
    const who = await t.person("left", { role: "curator", job: "checker", app: true });
    await t.db.staffMember.update({ where: { userId: "left" }, data: { [field]: new Date() } });
    expect(await t.inside(() => staffDoor(t.root, t.clock).open(who))).toEqual({ state });
    expect(await t.signIn(who)).toEqual({ outcome: "refused" });
    await t.db.staffCodeApp.deleteMany();
    expect(await t.inside(() => staffDoor(t.root, t.clock).open(who))).toEqual({ state });
    expect(await t.rows.finishSetUp("left", who.sessionId, "123456", key)).toEqual({ outcome: "refused" });
    expect([await t.db.staffCodeApp.count(), await t.db.staffSession.count(), await t.lines()]).toEqual([0, 0, []]);
  });
});

it("does nothing at all when the record cannot be written", async () => {
  const who = await t.person("checker", { job: "checker", app: true }),
    fresh = await t.person("new", { role: "moderator" });
  await t.person("lead", { job: "lead" });
  const token = await t.signedIn(who),
    staff = (await t.rows.session(token, who, true))!;
  const owner = await t.person("owner", { job: "owner", app: true });
  const newSecret = (await t.rows.setUpSecret("new", fresh.sessionId, key))!;
  t.clock.advance(MINUTE);
  await t.db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT "refuse_all" CHECK (false) NOT VALID`;
  const kept = async () =>
    JSON.stringify(
      [
        await t.db.staffMember.findMany({ orderBy: { userId: "asc" } }),
        await t.db.staffSession.findMany(),
        await t.db.rateLimit.findMany(),
        await t.db.staffCodeApp.findMany({ orderBy: { userId: "asc" } }),
        await t.db.staffAssignment.findMany(),
      ],
      (_, value) => (typeof value === "bigint" ? String(value) : value),
    );
  const before = await kept();
  const wrong = await t.wrongCode();
  for (const work of [
    () => t.signIn(who),
    () => t.signIn(who, wrong),
    () => t.rows.askLostPhone("checker"),
    () => t.rows.signOut(staff),
    () => t.rows.resetOwner(),
    async () => t.rows.finishSetUp("new", fresh.sessionId, await codeAt(newSecret, t.clock.epochMs()), key),
  ]) {
    await expect(work()).rejects.toThrow();
    expect(await kept()).toBe(before);
  }
  expect((await t.db.staffCodeApp.findUniqueOrThrow({ where: { userId: owner.userId } })).confirmedAt).not.toBeNull();
  await t.db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT "refuse_all"`;
});
