import { Temporal } from "@js-temporal/polyfill";
import { beforeAll, afterAll, it, expect } from "bun:test";
import { accountsOf, newBrowserValue } from "../../../src/features/accounts/accounts.ts";
import { POST as gettingIn } from "../../../src/routes/api/accounts/getting-in/+server.ts";
import { chicagoDayOf } from "../../../src/lib/clock.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";
import { createSinkMailer } from "../../../src/lib/server/mail.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

const clock = new TestClock(new Date().toISOString());
const texter = createFakeTexter();
const tasks: Promise<void>[] = [];
const origin = "http://localhost:5173";
const root = {
  auth: { baseURL: origin, secret: "test-secret-long-enough-for-better-auth", production: false },
  mailer: createSinkMailer(),
  texter,
  runInBackground: (task: () => Promise<void>) => tasks.push(task()),
} as unknown as App.Locals["root"];
let database: TestDatabase;
let service: ReturnType<typeof accountsOf>;
beforeAll(async () => {
  database = await startTestDatabase();
  service = accountsOf(root, database.prisma, clock);
});
afterAll(async () => {
  await database?.stop();
});

const address = "192.0.2.1";
const input = {
  country: "US",
  region: null,
  phone: "+13125550149",
  birthDate: { year: 2000, month: 3, day: 4 },
  password: "fernmoss",
  browser: newBrowserValue(),
  address,
};

/** Someone who turns 14 this many days from now: 1 is still 13 today, 0 turns 14 today. */
function fourteenIn(days: number) {
  const { year, month, day } = Temporal.PlainDate.from(chicagoDayOf(clock.epochMs()))
    .subtract({ years: 14 })
    .add({ days });
  return { year, month, day };
}

async function nothingKept() {
  const db = database.prisma;
  expect(tasks).toHaveLength(0);
  expect([
    await db.user.count(),
    await db.verification.count(),
    await db.pendingSignUp.count(),
    await db.rateLimit.count(),
  ]).toEqual([0, 0, 0, 0]);
}

function signIn(phoneNumber: string, password: string) {
  return service.auth().handler(
    new Request(origin + "/api/auth/sign-in/phone-number", {
      method: "POST",
      headers: { origin, "content-type": "application/json", "x-ruken-client-ip": address },
      body: JSON.stringify({ phoneNumber, password }),
    }),
  );
}

it("checks country, synthetic phone and birthday before storing or sending anything", async () => {
  expect(await service.beginSignUp({ ...input, country: "GB" })).toBe("closed");
  expect(await service.beginSignUp({ ...input, phone: "+13125550201" })).toBe("bad-phone");
  expect(await service.beginSignUp({ ...input, birthDate: { year: 2020, month: 2, day: 29 } })).toBe("too-young");
  await nothingKept();
});

it("refuses 13 in Quebec, and Canada with no province, before storing or sending anything", async () => {
  const thirteen = { ...input, country: "CA", phone: "+15145550114", birthDate: fourteenIn(1) };
  expect(await service.beginSignUp({ ...thirteen, region: "QC" })).toBe("too-young");
  for (const region of [null, "", "qc", "TX"])
    expect(await service.beginSignUp({ ...thirteen, region }), String(region)).toBe("no-region");
  await nothingKept();
});

it("refuses the same when a request skips the page, and gives that browser no cookie", async () => {
  const url = new URL("/api/accounts/getting-in", origin);
  const { year, month, day } = fourteenIn(1);
  const body = {
    step: "signup",
    country: "CA",
    phone: "5145550114",
    password: "fernmoss",
    year: String(year),
    month: String(month),
    day: String(day),
  };
  const join = async (more: object) => {
    const request = new Request(url, {
      method: "POST",
      headers: { origin },
      body: JSON.stringify({ ...body, ...more }),
    });
    const cookies = {
      get: () => undefined,
      set() {
        throw new Error("A cookie was set");
      },
    };
    const event = { request, url, cookies, locals: { root, viewer: null }, getClientAddress: () => address } as never;
    const response = await databasePerRequest(
      () => database.prisma,
      () => {},
    )({ event: {} as never, resolve: async () => gettingIn(event) });
    return response.json();
  };
  expect(await join({ region: "QC" })).toEqual({ outcome: "too-young" });
  expect(await join({})).toEqual({ outcome: "noprovince" });
  await nothingKept();
});

it("refuses 17 in Australia, New Zealand and Japan, and a phone number from any of them, before storing or sending anything", async () => {
  const { year, month, day } = fourteenIn(1);
  for (const [country, phone] of [
    ["AU", "0412 345 678"],
    ["NZ", "021 234 5678"],
    ["JP", "090 1234 5678"],
  ] as const) {
    expect(
      await service.beginSignUp({
        ...input,
        country,
        phone: "",
        email: "bay@example.com",
        birthDate: { year: year - 4, month, day },
      }),
      country,
    ).toBe("too-young");
    expect(await service.beginSignUp({ ...input, country, phone }), country).toBe("bad-phone");
  }
  await nothingKept();
});

it("accepts 14 in Quebec from the birthday itself, and 13 in Ontario and in a US state", async () => {
  const db = database.prisma;
  for (const [country, region, phone, days] of [
    ["CA", "QC", "+15145550115", 0],
    ["CA", "ON", "+14165550116", 1],
    ["US", "IL", "+13125550117", 1],
  ] as const) {
    const place = { country, region, phone, address: "192.0.2." + phone.slice(-3), browser: newBrowserValue() };
    expect(await service.beginSignUp({ ...input, ...place, birthDate: fourteenIn(days) }), region).toBe("sent");
    await Promise.all(tasks);
    expect(texter.last(phone)?.code, region).toMatch(/^\d{6}$/);
  }
  expect(await db.pendingSignUp.count()).toBe(3);
  await db.pendingSignUp.deleteMany();
});

it("does not move a 13-year-old's account to Quebec until they turn 14, and leaves the rest of it alone", async () => {
  const db = database.prisma;
  const person = async (id: string, adultOn: Date | null) => {
    await db.user.create({ data: { id, name: "Player", email: id + "@place.example.test", adultOn } });
    return () =>
      db.user.findUniqueOrThrow({ where: { id }, select: { status: true, countryCode: true, regionCode: true } });
  };
  const at = (time: string) => accountsOf(root, db, new TestClock(time));
  const dayBefore = at("2026-10-14T04:59:59Z"),
    birthday = at("2026-10-14T05:00:00Z");
  const young = await person("moves-at-13", new Date("2030-10-14"));
  expect(await dayBefore.savePlace("moves-at-13", "CA", "ON")).toBe("saved");
  expect(await dayBefore.savePlace("moves-at-13", "CA", "QC")).toBe("too-young");
  expect(await young()).toEqual({ status: "active", countryCode: "CA", regionCode: "ON" });
  expect(await birthday.savePlace("moves-at-13", "CA", "QC")).toBe("saved");
  expect(await young()).toEqual({ status: "active", countryCode: "CA", regionCode: "QC" });
  // Only adults join from Australia, New Zealand and Japan.
  for (const country of ["AU", "NZ", "JP"])
    expect(await birthday.savePlace("moves-at-13", country, null), country).toBe("too-young");
  expect(await young()).toEqual({ status: "active", countryCode: "CA", regionCode: "QC" });
  // Nobody can say someone with no age is too young.
  await person("moves-no-age", null);
  expect(await dayBefore.savePlace("moves-no-age", "CA", "QC")).toBe("saved");
});

it("waitlists one synthetic contact, sends nothing and caps attempts by address", async () => {
  const asks = Array.from({ length: 10 }, () => service.waitlist("GB", input.phone, address));
  expect(await Promise.all(asks)).toEqual(Array(10).fill(200));
  expect(await service.waitlist("GB", input.phone, address)).toBe(429);
  expect(await service.waitlist("US", input.phone, address)).toBe(400);
  expect(await database.prisma.countryWaitlist.count()).toBe(1);
  expect(texter.last(input.phone)).toBeNull();
});

it("signs in a fixed V1 scrypt credential without replacing it", async () => {
  const phoneNumber = "+13125550199";
  const password =
    "842da78873205eb51e1f454c2bd68d87:976d103f7f74b9f4a97aae1cda7a47bb97b8ae5e2966bc907f832ede2a081364d986be990f0b50dd1e5aef185f93ba301e6def4b27473a9f7f93be0c9cec94a0";
  await database.prisma.user.create({
    data: {
      id: "existing",
      name: "Player",
      email: "existing@phone.ruken.invalid",
      phoneNumber,
      phoneNumberVerified: true,
      accounts: { create: { providerId: "credential", accountId: "existing", password } },
    },
  });
  expect((await signIn(phoneNumber, "v1-fixture")).status).toBe(200);
  expect((await database.prisma.account.findFirstOrThrow({ where: { userId: "existing" } })).password).toBe(password);
});

it("a verified reset signs in from the real address even after its fifth guess", async () => {
  const phone = "+13125550111";
  const id = "reset-at-limit";
  const db = database.prisma;
  await db.user.create({
    data: {
      id,
      name: "Player",
      email: id + "@test.ruken.invalid",
      phoneNumber: phone,
      phoneNumberVerified: true,
      accounts: {
        create: {
          providerId: "credential",
          accountId: id,
          password: await (await service.auth().$context).password.hash("oldpassword"),
        },
      },
    },
  });
  for (let i = 0; i < 5; i++) expect(await service.signIn(phone, "notright", address)).toBe("wrongpw");
  expect(await service.signIn(phone, "oldpassword", address)).toBe("many");
  expect(await service.forgot(phone, address)).toBe("sent");
  await Promise.all(tasks);
  const code = texter.last(phone)?.code;
  if (!code) throw new Error("No reset code");
  expect(await service.signIn(phone, "newpassword", address, code)).toBeArray();
  expect((await db.session.findFirstOrThrow({ where: { userId: id } })).ipAddress).toBe(address);
});

it("takes no easy password and no name that sounds like Ruken's own", async () => {
  expect(await service.beginSignUp({ ...input, password: "Password1" })).toBe("easy");
  // The code isn't used up, so they can pick another password with it.
  expect(await service.signIn(input.phone, "iloveyou1", address, "123456")).toBe("easy");
  const db = database.prisma;
  const { id } = await db.user.create({ data: { name: "Moss", email: "moss@example.test" } });
  expect(await service.saveName(id, "Ruken Support", "moss")).toEqual({ status: "ourname" });
  expect(await service.saveName(id, "Moss", "moss")).toEqual({ status: "saved" });
  // Whoever has such a name already can still change their address.
  await db.makerPage.update({ where: { userId: id }, data: { name: "Ruken" } });
  expect(await service.saveName(id, "Ruken", "moss.two")).toEqual({ status: "saved" });
});

it("requires the same browser and a code, accepts eight characters and narrows the kept session", async () => {
  const db = database.prisma;
  expect(await service.beginSignUp(input)).toBe("sent");
  await Promise.all(tasks);
  const code = texter.last(input.phone)?.code;
  if (!code) throw new Error("No code");
  expect(await service.finishSignUp(input.phone, newBrowserValue(), code, address)).toBeNull();
  const cookies = await service.finishSignUp(input.phone, input.browser, code, address);
  expect(cookies?.join(" ")).toContain("rk_session=");
  await Promise.all(tasks);
  expect(texter.last(input.phone)).toBeNull();
  expect(await db.pendingSignUp.count()).toBe(0);
  const user = await db.user.findUniqueOrThrow({ where: { phoneNumber: input.phone } });
  expect(user.email).toMatch(/^[a-f0-9-]{36}@preview\.ruken\.invalid$/);
  expect(user.adultOn).toEqual(new Date("2018-03-04"));
  expect(await service.saveName(user.id, "Person", "test.person")).toEqual({ status: "saved" });
  expect(await service.available(user.id, "test.person")).toEqual([]);
  expect(await service.available("existing", "test.person")).toEqual(["test.person1", "test.person2", "test.person3"]);
  expect(await service.saveName("existing", "Second", "test.person")).toEqual({
    status: "taken",
    suggestions: ["test.person1", "test.person2", "test.person3"],
  });
  expect(await service.savePlace(user.id, "GB", null)).toBe("failed");
  expect(await service.savePlace(user.id, "US", "IL")).toBe("saved");
  const login = await signIn(input.phone, input.password);
  expect(login.status).toBe(200);
  const headers = new Headers({
    cookie: login.headers
      .getSetCookie()
      .map(line => line.split(";")[0])
      .join("; "),
  });
  const viewer = (await service.session(headers))?.identity;
  expect(viewer).toMatchObject({ userId: user.id, name: "Person", handle: "test.person", ageBand: "adult" });
  if (!viewer) throw new Error("No viewer");
  const { sessionId, userId } = viewer;
  const deletion = await service.requestDeletion(userId, sessionId);
  expect((await service.session(headers))?.identity).toEqual({
    sessionId,
    userId,
    language: null,
    ...(deletion as { purgeAfter: Date }),
  });
  expect(await db.session.count({ where: { userId } })).toBe(1);
  clock.advance(14 * 86400000);
  expect((await service.session(headers))?.identity).toBeNull();
  expect(await service.restoreOnSignIn(userId)).toBe(false);
});

it("checks the code and saves the password in work that outlives a closed sheet", async () => {
  const db = database.prisma,
    phone = "+13125550137",
    browser = newBrowserValue();
  expect(await service.beginSignUp({ ...input, phone, browser, address: "192.0.2.37" })).toBe("sent");
  await Promise.all(tasks);
  const code = texter.last(phone)!.code!;
  // The Worker keeps this work going with waitUntil. Nothing of the account may happen outside it.
  const { promise, resolve } = Promise.withResolvers<() => Promise<void>>();
  const slow = { ...root, runInBackground: resolve } as typeof root;
  void accountsOf(slow, db, clock).checkSignUp(phone, browser, code, "192.0.2.37");
  const work = await promise;
  expect(await db.user.count({ where: { phoneNumber: phone } })).toBe(0);
  slow.runInBackground = root.runInBackground;
  await work();
  expect(await db.account.count({ where: { providerId: "credential", user: { phoneNumber: phone } } })).toBe(1);
  expect(await service.signIn(phone, input.password, "192.0.2.37")).toBeArray();
});

it("accepts only the initiating adult's attempt, rejects replay and requires ID after a borderline estimate", async () => {
  const db = database.prisma;
  const user = await db.user.create({
    data: { name: "Adult", email: "one@example.test", adultOn: new Date("2010-03-15") },
  });
  for (const outcome of ["failed", "banned_face", "borderline"] as const) {
    const { sessionId } = (await service.startAgeCheck(user.id, origin))!;
    expect(await service.fakeResult({ sessionId, outcome: "passed", tier: "face" }, "existing")).toBe(false);
    await service.fakeResult({ sessionId, outcome, tier: "face" }, user.id);
    await service.fakeResult({ sessionId, outcome: "passed", tier: "face" }, user.id);
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).ageVerifiedAt).toBeNull();
    expect((await db.ageCheckAttempt.findUniqueOrThrow({ where: { providerSessionId: sessionId } })).status).toBe(
      outcome,
    );
    if (outcome === "borderline") await service.fakeResult({ sessionId, outcome: "passed", tier: "id" }, user.id);
  }
  expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).ageCheckTier).toBe("id");
  // Didit isn't set up here, so it can't begin one, and that uses up none of the day's.
  const live = accountsOf({ ...root, auth: { ...root.auth, production: true } }, db, clock);
  await expect(live.startAgeCheck(user.id, origin)).rejects.toThrow();
  // Each costs money, so five a day is all.
  for (const begins of [true, true, false]) expect(!!(await service.startAgeCheck(user.id, origin))).toBe(begins);
});

it("binds phone changes to a password and session, and resets by code without losing this session", async () => {
  const db = database.prisma;
  const id = "settings-test",
    password = "eight123",
    phoneNumber = "+13125550192";
  const phone = "+13125550193",
    country = "US";
  const expiresAt = new Date(clock.epochMs() + 3600000);
  await db.user.create({
    data: {
      id,
      name: "Dana",
      email: id + "@test.ruken.invalid",
      phoneNumber,
      phoneNumberVerified: true,
      accounts: {
        create: {
          providerId: "credential",
          accountId: id,
          password: await (await service.auth().$context).password.hash(password),
        },
      },
      sessions: {
        create: [
          { id, token: id, expiresAt },
          { id: "another", token: "another", expiresAt },
        ],
      },
    },
  });
  // Both wait for Ruken to open in a country. Only the number this person leaves behind is forgotten.
  const elsewhere = "+13125550194";
  await db.countryWaitlist.createMany({
    data: [phoneNumber, elsewhere].map(phoneNumber => ({ countryCode: "GB", phoneNumber })),
  });
  const waiting = () =>
    db.countryWaitlist.findMany({
      where: { phoneNumber: { in: [phoneNumber, elsewhere] } },
      select: { phoneNumber: true },
      orderBy: { phoneNumber: "asc" },
    });
  const viewer = {
    userId: id,
    sessionId: id,
    name: "Dana",
    handle: null,
    ageBand: "adult",
    ageVerified: false,
    isMember: false,
    isStaff: false,
  } as const;
  const run = (step: string, input: Record<string, string>, sessionId = id) =>
    service.credentials({ ...viewer, sessionId }, address, step, key => input[key] ?? "");
  expect((await run("current", { password: "wrong" })).outcome).toBe("wrongpw");
  const check = await run("current", { password });
  if (!("proof" in check)) throw new Error("No password proof");
  const proof = check.proof;
  expect((await run("phone", { proof, country, phone }, "another")).outcome).toBe("expired");
  expect((await run("phone", { proof, country: "GB", phone })).outcome).toBe("shutph");
  expect((await run("phone", { proof, country, phone: phoneNumber })).outcome).toBe("usedph");
  expect((await run("phone", { proof, country, phone })).outcome).toBe("sent");
  await Promise.all(tasks);
  const code = texter.last(phone)?.code;
  if (!code) throw new Error("No phone code");
  expect((await run("confirm", { proof, country, phone, code: code === "000000" ? "111111" : "000000" })).outcome).toBe(
    "wrong",
  );
  expect(await waiting()).toHaveLength(2);
  expect((await run("confirm", { proof, country, phone, code })).outcome).toBe("saved");
  expect(await waiting()).toEqual([{ phoneNumber: elsewhere }]);
  await Promise.all(tasks);
  expect(texter.last(phoneNumber)?.body).toContain("phone number changed");
  expect((await run("phone", { proof, country, phone: phoneNumber })).outcome).toBe("expired");
  expect((await run("forgot", {})).outcome).toBe("sent");
  await Promise.all(tasks);
  const reset = texter.last(phone)?.code;
  if (!reset) throw new Error("No reset code");
  const verified = await run("check", { code: reset });
  if (!("proof" in verified)) throw new Error("No reset proof");
  await db.computerKey.create({ data: { userId: id, keyHash: "a".repeat(64), name: "Desk" } });
  await db.helperKey.create({
    data: { userId: id, makerId: id, keyHash: "b".repeat(64), name: "Script", role: "numbers", createdAt: new Date() },
  });
  const fresh = "newpass1";
  expect((await run("reset", { proof: verified.proof, fresh })).outcome).toBe("saved");
  expect((await run("reset", { proof: verified.proof, fresh })).outcome).toBe("expired");
  expect(await db.session.findMany({ where: { userId: id }, select: { id: true } })).toEqual([{ id }]);
  expect([
    await db.computerKey.count({ where: { userId: id } }),
    await db.helperKey.count({ where: { userId: id } }),
  ]).toEqual([0, 0]);
  expect(await service.signIn(phone, fresh, address)).toBeArray();
});
