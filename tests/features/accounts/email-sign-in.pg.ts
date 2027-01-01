import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { accountsOf, closeForGood, newBrowserValue } from "../../../src/features/accounts/accounts.ts";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { isTaken, undoHold } from "../../../src/features/accounts/repository.ts";
import { bannedPhoneKey } from "../../../src/lib/server/keys.ts";
import { createFakeMailer } from "../../../src/lib/server/mail.ts";
import { spoken } from "../../../src/lib/words/every.ts";
import { addWords } from "../../../src/lib/words/languages.ts";
import { words as messages } from "../../../src/lib/words/messages/en.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

// Joining and signing in with an email address, through the same doors as a phone number and against the real database.
const clock = new TestClock(new Date().toISOString()),
  secret = "test-secret-long-enough-for-better-auth";
let texter = createFakeTexter(),
  mailer = createFakeMailer(),
  moved: Date | null = null;
const tasks: Promise<void>[] = [];
const root = {
  parentAsks: {},
  auth: { baseURL: "http://localhost:5173", secret, production: false },
  get mailer() {
    return mailer;
  },
  get texter() {
    return moved
      ? {
          ...texter,
          changedHands: async (_: string, since: Date) => (since < moved! ? ("yes" as const) : ("no" as const)),
        }
      : texter;
  },
  runInBackground: (task: () => Promise<void>) => tasks.push(task()),
} as unknown as App.Locals["root"];
let database: TestDatabase,
  service: ReturnType<typeof accountsOf>,
  made = 0;
beforeAll(async () => {
  database = await startTestDatabase();
});
beforeEach(async () => {
  await database.prisma.rateLimit.deleteMany();
  texter = createFakeTexter();
  mailer = createFakeMailer();
  moved = null;
  service = accountsOf(root, database.prisma, clock);
});
afterAll(async () => {
  await database?.stop();
});

const address = "192.0.2.8",
  password = "fernmoss";
const form = () => ({
  country: "US",
  region: null,
  phone: "",
  birthDate: { year: 2000, month: 3, day: 4 },
  password,
  browser: newBrowserValue(),
  address,
});
const settled = async () => {
  while (tasks.length) await Promise.all(tasks.splice(0));
};
const codeFor = async (to: string) => {
  await settled();
  const code = (to.includes("@") ? mailer : texter).last(to)?.code;
  if (!code) throw new Error("No code for " + to);
  return code;
};
async function join(email = `player${++made}@example.com`) {
  const input = { ...form(), email };
  expect(await service.beginSignUp(input)).toBe("sent");
  expect(await service.finishSignUp(email, input.browser, await codeFor(email), address)).toBeArray();
  await settled();
  return {
    email,
    ...(await database.prisma.user.findFirstOrThrow({
      where: { email },
      select: { id: true, emailVerified: true, phoneNumber: true, phoneConfirmedAt: true },
    })),
  };
}
async function settingsOf(id: string) {
  const sessionId = "session" + ++made;
  await database.prisma.session.create({
    data: { id: sessionId, userId: id, token: sessionId, expiresAt: new Date(clock.epochMs() + 3600000) },
  });
  const viewer = {
    userId: id,
    sessionId,
    name: "Dana",
    handle: null,
    ageBand: "adult",
    ageVerified: false,
    isMember: false,
    isStaff: false,
  } as const;
  return (step: string, input: Record<string, string>) =>
    service.credentials(viewer, address, step, key => input[key] ?? "");
}
const proofOf = (answer: object) => {
  if (!("proof" in answer)) throw new Error("No proof: " + JSON.stringify(answer));
  return answer.proof as string;
};

it("joins with a code sent by email, keeps no phone, and signs in with any case of the address", async () => {
  const joined = await join("robin.fern@example.com");
  expect(joined).toMatchObject({ emailVerified: true, phoneNumber: null, phoneConfirmedAt: null });
  expect(await service.signIn("robin.fern@example.com", password, address)).toBeArray();
  expect(await service.signIn("robin.fern@example.com", "notright", address)).toBe("wrongpw");
  expect(service.nameOf({ country: "US", phone: "", email: "  Robin.Fern@Example.com " })).toBe(
    "robin.fern@example.com",
  );
  expect(await service.settings(joined.id, { errors: false, analytics: false }, "US")).toMatchObject({
    ending: "",
    email: "ro•••@example.com",
  });
});

it("checks the address, the birthday and the country before it sends or keeps anything", async () => {
  const before = await database.prisma.verification.count();
  for (const email of ["robin", "robin@", "robin@somewhere.test", "robin@preview.ruken.invalid"])
    expect(await service.beginSignUp({ ...form(), email })).toBe("bad-phone");
  expect(
    await service.beginSignUp({
      ...form(),
      email: "young@example.com",
      birthDate: { year: new Date(clock.epochMs()).getUTCFullYear() - 9, month: 2, day: 2 },
    }),
  ).toBe("too-young");
  expect(await service.beginSignUp({ ...form(), email: "far@example.com", country: "GB" })).toBe("closed");
  await settled();
  expect([
    mailer.last("young@example.com"),
    mailer.last("far@example.com"),
    await database.prisma.verification.count(),
  ]).toEqual([null, null, before]);
});

it("keeps Australia, New Zealand and Japan from the code on, and nothing for a place that still needs a state", async () => {
  for (const [country, kept] of [
    ["AU", "AU"],
    ["NZ", "NZ"],
    ["JP", "JP"],
    ["US", null],
  ] as const) {
    const email = `lives-${country.toLowerCase()}@example.com`,
      input = { ...form(), country, email };
    expect(await service.beginSignUp(input), country).toBe("sent");
    expect(
      await service.checkSignUp(email, input.browser, await codeFor(email), address, country),
      country,
    ).toMatchObject({ adult: true });
    expect(
      await database.prisma.user.findFirstOrThrow({
        where: { email },
        select: { countryCode: true, regionCode: true },
      }),
      country,
    ).toEqual({ countryCode: kept, regionCode: null });
  }
});

it("never keeps Australia for someone under 18 who changes the country beside the code", async () => {
  const email = "bay.teen@example.com",
    input = {
      ...form(),
      email,
      birthDate: { year: new Date(clock.epochMs()).getUTCFullYear() - 16, month: 1, day: 1 },
    };
  expect(await service.beginSignUp(input)).toBe("sent");
  expect(await service.checkSignUp(email, input.browser, await codeFor(email), address, "AU")).toMatchObject({
    adult: false,
  });
  expect(await database.prisma.user.findFirstOrThrow({ where: { email }, select: { countryCode: true } })).toEqual({
    countryCode: null,
  });
});

it("says when an address is taken, and tells its inbox instead of sending a code", async () => {
  const { email } = await join();
  clock.advance(31_000);
  expect(await service.beginSignUp({ ...form(), email })).toBe("taken");
  await settled();
  expect(mailer.last(email)).toEqual({
    subject: "You already have a Ruken account",
    body: "You already have a Ruken account. Sign in, or reset your password: http://localhost:5173/sign-in",
  });
});

it("never signs anyone in with a stand-in address", async () => {
  const { phoneNumber } = await database.prisma.user.create({
    data: { name: "Dana", email: "stand-in@example.com", phoneNumber: "+13125550101" },
  });
  expect(phoneNumber).not.toBeNull();
  expect(await service.signIn("stand-in@example.com", password, address)).toBeString();
  expect(await isTaken(database.prisma, "stand-in@example.com", bannedPhoneKey(secret))).toBe(false);
});

it("gives one place ten email sign-ups in twelve hours", async () => {
  for (let i = 0; i < 10; i++) {
    expect(await service.beginSignUp({ ...form(), email: `many${i}@example.com` })).toBe("sent");
    // better-auth's own limit is five an hour from one place, by the real time. This one is what's left after it.
    await database.prisma.rateLimit.deleteMany({ where: { key: { not: { startsWith: "api:signup-email:" } } } });
  }
  expect(await service.beginSignUp({ ...form(), email: "many10@example.com" })).toBe("too-many");
  expect(await service.beginSignUp({ ...form(), phone: "+13125550104" })).toBe("sent");
  clock.advance(12 * 60 * 60_000);
  expect(await service.beginSignUp({ ...form(), email: "many10@example.com" })).toBe("sent");
});

it("counts a home's whole IPv6 network as one place", async () => {
  const answers = [];
  for (let i = 0; i < 11; i++)
    answers.push(
      await service
        .beginSignUp({ ...form(), email: `home${i}@example.com`, address: "2001:db8:1:2::" + (i + 1) })
        .finally(() =>
          database.prisma.rateLimit.deleteMany({ where: { key: { not: { startsWith: "api:signup-email:" } } } }),
        ),
    );
  expect(answers).toEqual([...Array(10).fill("sent"), "too-many"]);
});

it("doesn't let one place use up the codes of an inbox by spelling it many ways", async () => {
  const { email } = await join("vic@example.com"),
    asked = [];
  for (let i = 0; i < 10; i++) {
    clock.advance(31_000);
    asked.push(await service.forgot(`vic+${i}@example.com`, "198.51.100.7"));
  }
  expect(asked.filter(answer => answer === "sent")).toHaveLength(3);
  clock.advance(31_000);
  expect(await service.forgot(email, address)).toBe("sent");
});

it("emails a code for a forgotten password, lifts the pause, and tells the inbox", async () => {
  const { email } = await join();
  for (let i = 0; i < 5; i++) expect(await service.signIn(email, "notright", address)).toBe("wrongpw");
  expect(await service.signIn(email, password, address)).toBe("many");
  expect(await service.forgot(email, address)).toBe("sent");
  expect(await service.signIn(email, "newpassword", address, await codeFor(email))).toBeArray();
  await settled();
  expect(mailer.last(email)?.subject).toBe("Your Ruken password changed");
  expect(await service.signIn(email, "newpassword", address)).toBeArray();
});

it("emails about a sign-in on a kind of device, or in a country, where they weren't signed in", async () => {
  const { id, email } = await join(),
    { prisma } = database;
  const signIn = async (agent: string, country: string, regionCode: string | null = null) => {
    mailer = createFakeMailer();
    await prisma.rateLimit.deleteMany();
    const request = new Request("http://localhost:5173/", { headers: { "user-agent": agent } }),
      from = Object.assign(Object.create(root), { placeOf: () => ({ country, regionCode, city: null }) });
    expect(await accountsOf(from, prisma, clock, request).signIn(email, password, address)).toBeArray();
    await settled();
    return mailer.last(email);
  };
  const iphone = "Mozilla/5.0 (iPhone) Mobile",
    mac = "Mozilla/5.0 (Macintosh)";
  // Whoever just joined is told nothing.
  expect(await signIn(iphone, "US", "TX")).toBeNull();
  const before = new Date(Date.now() - 86400000);
  await prisma.user.update({
    where: { id },
    data: { createdAt: before, accounts: { updateMany: { where: {}, data: { updatedAt: before } } } },
  });
  expect(await signIn(iphone, "US", "TX")).toBeNull();
  // A trip inside the country is still the same.
  expect(await signIn(iphone, "US", "CA")).toBeNull();
  expect(await signIn(mac, "US", "TX")).toEqual({
    subject: "New sign-in to your Ruken",
    body: "New sign-in to your account (Computer, TX, US). Not you? Choose a new password: http://localhost:5173/forgot-password",
  });
  expect(await signIn(mac, "US", "TX")).toBeNull();
  expect((await signIn(iphone, "FR"))?.body).toContain("(Phone, FR)");
});

it("answers a forgotten password the same for an email no account uses, and mails nobody", async () => {
  expect(await service.forgot("nobody@example.com", address)).toBe("sent");
  await settled();
  expect(mailer.last("nobody@example.com")).toBeNull();
});

it("adds an email to a phone account and a phone to an email account, and tells both", async () => {
  const { id, email } = await join(),
    phone = "+13125550102",
    next = "second@example.com";
  const run = await settingsOf(id);
  let proof = proofOf(await run("current", { password }));
  expect((await run("phone", { proof, email: "nope" })).outcome).toBe("shortph");
  expect((await run("phone", { proof, email })).outcome).toBe("usedph");
  for (const [country, abroad] of [
    ["AU", "0412 345 678"],
    ["NZ", "021 234 5678"],
    ["JP", "090 1234 5678"],
  ] as const)
    expect((await run("phone", { proof, country, phone: abroad })).outcome).toBe("shutph");
  expect((await run("phone", { proof, country: "US", phone })).outcome).toBe("sent");
  expect((await run("confirm", { proof, country: "US", phone, code: await codeFor(phone) })).outcome).toBe("saved");
  await settled();
  expect(mailer.last(email)?.subject).toBe("Your Ruken phone number changed");
  for (const name of [email, phone]) expect(await service.signIn(name, password, address)).toBeArray();

  // What proved it before the change proves nothing after it.
  expect((await run("phone", { proof, email: next })).outcome).toBe("expired");
  proof = proofOf(await run("current", { password }));
  expect((await run("phone", { proof, email: next })).outcome).toBe("sent");
  expect((await run("confirm", { proof, email: next, code: await codeFor(next) })).outcome).toBe("saved");
  await settled();
  expect([mailer.last(email)?.subject, texter.last(phone)?.body]).toEqual([
    "Your Ruken email changed",
    expect.stringMatching(/email changed\. If this wasn't you, visit \S+\/contact for help/),
  ]);
  expect(await service.signIn(email, password, address)).toBeString();
  for (const name of [next, phone]) expect(await service.signIn(name, password, address)).toBeArray();
  expect(
    await database.prisma.user.findUniqueOrThrow({
      where: { id },
      select: { email: true, emailVerified: true, phoneNumber: true },
    }),
  ).toEqual({ email: next, emailVerified: true, phoneNumber: phone });

  // A number that changed hands gets no code, however lately they signed in with their email. The email does.
  moved = new Date(clock.epochMs() + 86400000);
  clock.advance(2 * 86400000);
  texter = createFakeTexter();
  mailer = createFakeMailer();
  service = accountsOf(root, database.prisma, clock);
  expect(await service.signIn(next, password, address)).toBeArray();
  // better-auth dates a session by the real time.
  expect(
    (
      await database.prisma.session.updateMany({
        where: { userId: id },
        data: { createdAt: new Date(clock.epochMs()) },
      })
    ).count,
  ).toBeGreaterThan(0);
  expect(await service.forgot(phone, address)).toBe("sent");
  await settled();
  expect(mailer.last(next)?.code).toMatch(/^\d{6}$/);
  expect(texter.last(phone)).toBeNull();
});

it("says every code and note in the language the person picked, whoever's page asked", async () => {
  const w = messages,
    put =
      (of: string) =>
      (...about: string[]) =>
        ["zz", of, ...about].join(" ");
  const zz = Object.fromEntries(Object.keys(w).map(key => [key, { subject: "zz " + key, body: put(key) }]));
  spoken.push("zz");
  addWords({
    "./messages/zz.ts": {
      ...w,
      ...zz,
      texts: w.texts,
      locale: "zz",
      parent: { subject: (name: string) => "zz parent " + name, body: put("parent") },
    },
  });
  const said: string[] = [],
    codes: (string | undefined)[] = [],
    { send } = mailer,
    { sendCode, send: text } = texter;
  mailer = {
    ...mailer,
    send: message => {
      said.push(message.subject);
      return send(message);
    },
  };
  // A made-up text starts with its own name, as the emails' subjects do.
  texter = {
    ...texter,
    send: message => {
      said.push(message.body.split(" ").slice(0, 2).join(" "));
      return text(message);
    },
    sendCode: (number, code, language) => {
      codes.push(language);
      return sendCode(number, code, language);
    },
  };
  try {
    const { id, email } = await join(),
      phone = "+13125550105",
      next = `next${++made}@example.com`;
    const heard = async () => {
      await settled();
      return said.splice(0);
    };
    expect(await heard()).toEqual(["Your Ruken code"]);
    await database.prisma.user.update({ where: { id }, data: { language: "zz" } });
    clock.advance(31_000);
    expect(await service.beginSignUp({ ...form(), email })).toBe("taken");
    expect(await heard()).toEqual(["zz already"]);
    const run = await settingsOf(id);
    let proof = proofOf(await run("current", { password }));
    expect((await run("phone", { proof, country: "US", phone })).outcome).toBe("sent");
    expect((await run("confirm", { proof, country: "US", phone, code: await codeFor(phone) })).outcome).toBe("saved");
    expect(await heard()).toEqual(["zz phoneChanged"]);
    proof = proofOf(await run("current", { password }));
    expect((await run("phone", { proof, email: next })).outcome).toBe("sent");
    expect((await run("confirm", { proof, email: next, code: await codeFor(next) })).outcome).toBe("saved");
    expect(await heard()).toContain("zz emailChanged");
    for (let i = 0; i < 10; i++) await service.signIn(next, "notright", "198.51.100." + i);
    expect(await heard()).toEqual(["zz signInPaused"]);
    clock.advance(31_000);
    expect(await service.forgot(next, address)).toBe("sent");
    expect(await heard()).toEqual(["zz code"]);
    expect(await service.signIn(next, "newpassword", address, await codeFor(next))).toBeArray();
    // By text and by email.
    expect(await heard()).toEqual(["zz passwordChanged", "zz passwordChanged"]);
    clock.advance(31_000);
    expect(await service.forgot(phone, address)).toBe("sent");
    await settled();
    expect(codes.at(-1)).toBe("zz");
    // Whoever asked to delete it, its owner hears of it in time to keep it.
    expect(await service.requestDeletion(id, null)).toHaveProperty("purgeAfter");
    expect(await heard()).toEqual(["zz deleting", "zz deleting"]);
  } finally {
    spoken.splice(1);
  }
});

it("tells a member whether an address is taken only so many times, wherever they ask from", async () => {
  const { email } = await join(),
    run = await settingsOf((await join()).id),
    proof = proofOf(await run("current", { password }));
  const asked = [];
  for (let i = 0; i < 7; i++) {
    asked.push((await run("phone", { proof, email })).outcome);
    await database.prisma.rateLimit.deleteMany({ where: { key: "api:change-phone:" + address } });
  }
  expect(asked).toEqual([...Array(5).fill("usedph"), "many", "many"]);
  // Typing a code says nothing about it: a taken address and a free one with no code get the same answer.
  for (const typed of [email, "free@example.com"])
    expect((await run("confirm", { proof, email: typed, code: "123456" })).outcome).toBe("old");
});

it("sends one inbox ten codes an hour, however it is spelled", async () => {
  const answers = [];
  for (let i = 0; i < 12; i++) {
    clock.advance(31_000);
    answers.push(
      await service.beginSignUp({ ...form(), email: `victim+${i}@example.com`, address: "198.51.100." + i }),
    );
  }
  expect(answers).toEqual([...Array(10).fill("sent"), "too-many", "too-many"]);
});

it("bans the inbox and the number with the account, in any spelling, and lets them back when it is undone", async () => {
  const { id, email } = await join("bad.apple@example.com"),
    key = bannedPhoneKey(secret),
    db = database.prisma,
    at = new Date(clock.epochMs());
  await db.user.update({ where: { id }, data: { phoneNumber: "+13125550103", phoneNumberVerified: true } });
  await db.$transaction(tx => closeForGood(tx, id, { reason: "scam", calledById: id, at, phoneKey: key } as never));
  const names = [email, "bad.apple+again@example.com", "+13125550103"],
    taken = () => Promise.all(names.map(name => isTaken(db, name, key)));
  await db.user.update({ where: { id }, data: { emailVerified: false, phoneNumber: null } });
  expect(await taken()).toEqual([true, true, true]);
  expect(await isTaken(db, "good.apple@example.com", key)).toBe(false);
  await db.user.update({ where: { id }, data: { emailVerified: true, phoneNumber: "+13125550103" } });
  const hold = await db.accountHold.findFirstOrThrow({ where: { userId: id } });
  expect(
    await db.$transaction(tx => undoHold(tx, hold.id, { by: id, at: new Date(clock.epochMs() + 1000), phoneKey: key })),
  ).toBe(true);
  expect([await db.bannedPhone.count(), await taken()]).toEqual([0, [true, false, true]]);
});

it("keeps an inbox banned while another account of the same inbox is closed for good", async () => {
  const phoneKey = bannedPhoneKey(secret),
    db = database.prisma,
    at = new Date(clock.epochMs()),
    ids = [];
  for (const email of ["twin+a@example.com", "twin+b@example.com"]) {
    const { id } = await join(email);
    ids.push(id);
    clock.advance(31_000);
  }
  for (const id of ids)
    await db.$transaction(tx => closeForGood(tx, id, { reason: "scam", calledById: id, at, phoneKey } as never));
  for (const [i, userId] of ids.entries()) {
    const { id } = await db.accountHold.findFirstOrThrow({ where: { userId } });
    await db.$transaction(tx => undoHold(tx, id, { by: userId, at: new Date(clock.epochMs() + 1000), phoneKey }));
    expect(await isTaken(db, "twin+c@example.com", phoneKey)).toBe(i === 0);
  }
});

it("keeps an address that waits for a country once, and forgets it", async () => {
  const waiting = () =>
    database.prisma.countryWaitlist.findMany({ select: { email: true, phoneNumber: true, countryCode: true } });
  for (let i = 0; i < 2; i++) expect(await service.waitlist("GB", "", address, "Waits@example.com")).toBe(200);
  expect(await service.waitlist("GB", "", address, "waits@real.test")).toBe(400);
  expect(await waiting()).toEqual([{ email: "waits@example.com", phoneNumber: null, countryCode: "GB" }]);
  for (const data of [
    { countryCode: "GB" },
    { countryCode: "GB", email: "both@example.com", phoneNumber: "+447700900001" },
  ])
    expect(
      await database.prisma.countryWaitlist.create({ data }).then(
        () => "kept",
        () => "refused",
      ),
    ).toBe("refused");
});

it("knows a teen's own inbox in another spelling, and keeps a parent's address only as a hash", async () => {
  const { id, email } = await join("teen@example.com"),
    db = database.prisma;
  await db.user.update({ where: { id }, data: { name: "Sam", adultOn: new Date(clock.epochMs() + 500 * 86400000) } });
  const ask = (to: string) =>
    service.parents().ask(id, { name: "Sam", country: "US", phone: "", email: to }, "https://ruken.test");
  for (const own of [email, "teen+mum@example.com"]) expect(await ask(own)).toBe("own");
  expect(await ask("mum")).toBe("bad-number");
  expect(await ask("mum@example.com")).toBe("texted");
  expect(mailer.last("mum@example.com")).toEqual({
    subject: "Sam asked you about Ruken",
    body: expect.stringMatching(/^Your teen Sam asked .*https:\/\/ruken\.test\/parent\/\S+$/),
  });
  expect(JSON.stringify(await db.parentAsk.findMany({ where: { teenUserId: id } }))).not.toContain("mum");
});

it("forgets the address and everything kept by it when the account is gone", async () => {
  const { id, email } = await join("leaves@example.com"),
    db = database.prisma;
  expect(await service.signIn(email, "notright", address)).toBe("wrongpw");
  expect(await service.forgot(email, "192.0.2.9")).toBe("sent");
  await settled();
  await requestDeletion({ prisma: db, clock }, id);
  clock.advance(15 * 86400000);
  await purgeDueAccounts({ prisma: db, clock, files: new MemoryFileStore(), secret, money: leavers(false, clock, db) });
  expect(await db.user.findUnique({ where: { id }, select: { email: true, emailVerified: true } })).not.toMatchObject({
    email,
  });
  expect(await db.verification.count({ where: { identifier: { endsWith: email } } })).toBe(0);
  expect(await isTaken(db, email, bannedPhoneKey(secret))).toBe(false);
});
