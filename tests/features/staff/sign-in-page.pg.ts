import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { actions, load } from "../../../src/routes/staff/sign-in/+page.server.ts";
import { codeAt, fromBase32 } from "../../../src/features/staff/totp.ts";
import { type Door, origin, password, openDoor } from "./door.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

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

/** Runs the page's own action, and keeps what it did to the cookies. */
async function press(action: keyof typeof actions, form: Record<string, string>, locals: object = {}) {
  const set: [string, string, object][] = [],
    deleted: string[] = [],
    body = new FormData();
  for (const [name, value] of Object.entries(form)) body.set(name, value);
  const url = new URL(origin + "/staff/sign-in?/" + action);
  const cookies = {
    get: () => undefined,
    delete: (name: string) => deleted.push(name),
    set: (name: string, value: string, options: object) => set.push([name, value, options]),
    parse: (line: string) => ({
      name: line.slice(0, line.indexOf("=")),
      value: line.slice(line.indexOf("=") + 1).split(";")[0],
    }),
  };
  const event = {
    request: new Request(url, { method: "POST", body }),
    url,
    cookies,
    getClientAddress: () => "192.0.2.1",
    locals: { root: t.root, viewer: null, staff: null, ...locals },
  };
  const result = await t.inside(async () => {
    try {
      return await actions[action](event as never);
    } catch (thrown) {
      return thrown as object;
    }
  });
  return { result: result as { status: number; data?: object; location?: string }, set, deleted };
}

it("answers an account that is not staff exactly as it answers a wrong password", async () => {
  const lead = await t.person("lead", { job: "lead" }),
    member = await t.person("member"),
    other = await t.person("other");
  const tries = (phone: string, typed: string) => press("sign-in", { country: "US", phone, password: typed });
  const wrong = await tries(lead.phone, "not the password");
  expect(wrong).toEqual({
    result: expect.objectContaining({ status: 401, data: { problem: "wrongpw" } }),
    set: [],
    deleted: [],
  });
  expect(await tries(member.phone, password)).toEqual(wrong);
  expect(await tries(other.phone, "not the password")).toEqual(wrong);
  expect(await tries("+13125550199", password)).toEqual(wrong);
  expect(await tries(member.phone, "")).toEqual(await tries(lead.phone, ""));
  expect(await t.db.session.count()).toBe(3);
  // Each try counts against its number the same way too.
  const guards = await t.db.signInGuard.findMany();
  expect(guards.map(guard => guard.failures).sort()).toEqual([1, 1, 2, 2]);
  expect(await t.lines()).toEqual([]);
});

it("does not say that the password was right, or undo a deletion, once an account is not staff or not active", async () => {
  const leaving = await t.person("leaving", { job: "help" });
  await t.db.user.update({ where: { id: "leaving" }, data: { status: "pending_deletion" } });
  const { result, set } = await press("sign-in", { country: "US", phone: leaving.phone, password });
  expect(result).toMatchObject({ status: 401, data: { problem: "wrongpw" } });
  expect(set).toEqual([]);
  expect((await t.db.user.findUniqueOrThrow({ where: { id: "leaving" } })).status).toBe("pending_deletion");
});

it("signs staff in as a member and goes on to the code", async () => {
  const help = await t.person("help", { job: "help" });
  const { result, set } = await press("sign-in", { country: "US", phone: help.phone, password });
  expect(result).toMatchObject({ status: 303, location: "/staff/sign-in" });
  expect(set.map(([name]) => name)).toEqual(["rk_session"]);
  // Signed in already, only the password is asked, and the number is the person's own.
  expect((await press("sign-in", { password }, { viewer: help })).result).toMatchObject({ status: 303 });
  const stranger = await t.person("stranger");
  expect((await press("sign-in", { password }, { viewer: stranger })).result).toMatchObject({
    status: 400,
    data: { problem: "badphone" },
  });
  expect(await t.db.staffSession.count()).toBe(0);
});

it("set a strict, HttpOnly cookie for 12 hours through the page", async () => {
  const viewer = await t.person("checker", { job: "checker", app: true });
  const { result, set } = await press("sign-in", { code: await t.code() }, { viewer });
  expect(result).toMatchObject({ status: 303, location: "/staff" });
  expect(set).toEqual([
    [
      "rk_staff",
      expect.stringMatching(/^[\w-]{43}$/),
      { path: "/", httpOnly: true, sameSite: "strict", secure: false, maxAge: 43_200 },
    ],
  ]);
  expect((await press("sign-in", { code: "123456" })).result).toMatchObject({
    status: 303,
    location: "/staff/sign-in",
  });
  expect((await press("sign-in", { code: await t.wrongCode() }, { viewer })).result).toMatchObject({
    status: 401,
    data: { problem: "wrong" },
  });
});

it("ends when the person signs out of the staff pages, with one line", async () => {
  const who = await t.person("checker", { job: "checker", app: true }),
    token = await t.signedIn(who);
  const staff = (await t.rows.session(token, who, true))!;
  const { result, deleted } = await press("sign-out", {}, { viewer: who, staff });
  expect(result).toMatchObject({ status: 303, location: "/staff/sign-in" });
  expect(deleted).toEqual(["rk_staff"]);
  await t.rows.signOut(staff);
  expect(await t.rows.session(token, who, true)).toBeNull();
  expect(await t.lines()).toEqual(["sign_in checker", "sign_in.sign_out checker"]);
});

it("has nobody to ask about the Owner's lost phone, or a stranger's", async () => {
  await t.person("owner", { job: "owner", app: true });
  for (const locals of [{ viewer: { userId: "owner" } }, {}])
    expect((await press("lost-phone", {}, locals)).result).toMatchObject({ status: 409, data: { problem: "refused" } });
});

it("goes straight on to the staff pages when the person is in already", async () => {
  const open = (staff: object | null) =>
    t.inside(async () => {
      try {
        return await load({ locals: { root: t.root, viewer: null, staff } } as never);
      } catch (thrown) {
        return thrown;
      }
    });
  expect(await open({ userId: "x" })).toMatchObject({ status: 303, location: "/staff" });
  expect(await open(null)).toMatchObject({ topRow: false, menu: false, door: { state: "password", name: null } });
});

it("answers a set-up that another session opened with the new picture", async () => {
  const real = await t.person("new", { role: "curator" }),
    thief = await t.memberSession(real, "thief");
  const opened = async (viewer: object) =>
    (await t.inside(async () => load({ locals: { root: t.root, viewer, staff: null } } as never))) as {
      door: { key: string };
    };
  const {
    door: { key: old },
  } = await opened(real);
  await opened(thief);
  const { result, set } = await press("set-up", { code: await codeAt(fromBase32(old)!, Date.now()) }, { viewer: real });
  expect(result).toMatchObject({ status: 409, data: { problem: "changed", door: { state: "set-up" } } });
  expect(set).toEqual([]);
  const { key } = (result.data as { door: { key: string } }).door;
  expect(key).not.toBe(old);
  expect((await opened(real)).door.key).toBe(key);
  expect(
    (await press("set-up", { code: await codeAt(fromBase32(key)!, Date.now()) }, { viewer: real })).result,
  ).toMatchObject({ status: 303, location: "/staff" });
});
