import { afterAll, beforeAll, expect, it } from "bun:test";
import { accountsOf } from "../../../src/features/accounts/accounts.ts";
import { countWrongCode } from "../../../src/features/accounts/auth-limits-plugin.ts";
import { createSinkMailer } from "../../../src/lib/server/mail.ts";
import { createRateLimiter } from "../../../src/lib/server/rate-limit.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

// "Is it you?", before how someone is paid is changed (slice 10, section 6.3): a proof for one session, one person and one purpose.

const texter = createFakeTexter(),
  tasks: Promise<void>[] = [],
  password = "eight123",
  address = "192.0.2.1",
  MINUTE = 60_000;
const root = {
  auth: { baseURL: "http://localhost:5173", secret: "test-secret-long-enough-for-better-auth", production: false },
  mailer: createSinkMailer(),
  texter,
  runInBackground: (task: () => Promise<void>) => tasks.push(task()),
} as unknown as App.Locals["root"];
let database: TestDatabase,
  made = 0;
beforeAll(async () => {
  database = await startTestDatabase();
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

/** Someone with a password, a phone and two sessions, and what they can do at their own time. */
async function person(ports: Partial<typeof root> = {}, paperEmail: string | null = null) {
  const clock = new TestClock(new Date().toISOString()),
    service = accountsOf({ ...root, ...ports }, database.prisma, clock);
  const userId = "payee" + ++made,
    phoneNumber = "+131255501" + String(made).padStart(2, "0"),
    expiresAt = new Date(clock.epochMs() + 86_400_000);
  await database.prisma.user.create({
    data: {
      id: userId,
      name: "Dana",
      email: userId + "@test.ruken.invalid",
      paperEmail,
      phoneNumber,
      phoneNumberVerified: true,
      accounts: {
        create: {
          providerId: "credential",
          accountId: userId,
          password: await (await service.auth().$context).password.hash(password),
        },
      },
      sessions: { create: [userId, userId + "-other"].map(id => ({ id, token: id, expiresAt })) },
    },
  });
  const viewer = {
    userId,
    sessionId: userId,
    name: "Dana",
    handle: null,
    ageBand: "adult",
    ageVerified: false,
    isMember: false,
    isStaff: false,
  } as const;
  const { pay } = service.credentials;
  return {
    clock,
    phoneNumber,
    viewer,
    pay,
    service,
    forgot: service.forgot,
    other: { ...viewer, sessionId: userId + "-other" },
    step: (step: string, fields: Record<string, string>) =>
      service.credentials(viewer, address, step, key => fields[key] ?? ""),
  };
}
function proofIn(answer: { outcome: string } | { outcome: string; proof: string }) {
  if (!("proof" in answer)) throw new Error("No proof: " + answer.outcome);
  return answer.proof;
}

it("answers the right password with a proof that lasts ten minutes, and a wrong one with none", async () => {
  const { clock, viewer, pay } = await person();
  expect(await pay.sure(viewer, address, { password: "wrong" })).toEqual({ outcome: "wrongpw" });
  expect(await pay.sure(viewer, address, { password: "" })).toEqual({ outcome: "wrongpw" });
  const proof = proofIn(await pay.sure(viewer, address, { password }));
  clock.advance(10 * MINUTE - 1);
  expect(await pay.checkProof(viewer, "pay", proof)).toBe("ok");
  clock.advance(1);
  expect(await pay.checkProof(viewer, "pay", proof)).toBe("expired");
});

it("takes a proof only from the session, the person and the purpose it was made for", async () => {
  const one = await person(),
    two = await person();
  const proof = proofIn(await one.pay.sure(one.viewer, address, { password })),
    [until = "", signature = ""] = proof.split(".");
  expect(await one.pay.checkProof(one.viewer, "pay", proof)).toBe("ok");
  expect(await one.pay.checkProof(one.other, "pay", proof)).toBe("expired");
  expect(await two.pay.checkProof(two.viewer, "pay", proof)).toBe("expired");
  expect(await one.pay.checkProof(one.viewer, "bank", proof)).toBe("expired");
  for (const bad of [
    "",
    ".",
    "no",
    signature,
    until + ".",
    `${Number(until) + 1}.${signature}`,
    `${until}.${"0".repeat(64)}`,
  ])
    expect(await one.pay.checkProof(one.viewer, "pay", bad), bad).toBe("expired");
  // Nor does the proof for a new phone, a new password or one bank form pass for this one, or this one for those.
  const phone = proofIn(await one.step("current", { password }));
  expect(await one.pay.checkProof(one.viewer, "pay", phone)).toBe("expired");
  expect(await one.step("phone", { proof, country: "US", phone: "+13125550190" })).toEqual({ outcome: "expired" });
  expect(await one.step("reset", { proof, fresh: "newpass1" })).toEqual({ outcome: "expired" });
});

it("gives the proof for a bank form only for a proof of its own, and it lasts an hour", async () => {
  const { clock, viewer, other, pay } = await person();
  const proof = proofIn(await pay.sure(viewer, address, { password })),
    form = await pay.forBank(viewer, proof);
  if (!form) throw new Error("No proof for the form");
  expect([await pay.forBank(other, proof), await pay.forBank(viewer, form), await pay.forBank(viewer, "")]).toEqual([
    null,
    null,
    null,
  ]);
  expect([
    await pay.checkProof(viewer, "bank", form),
    await pay.checkProof(viewer, "pay", form),
    await pay.checkProof(other, "bank", form),
  ]).toEqual(["ok", "expired", "expired"]);
  clock.advance(60 * MINUTE - 1);
  expect(await pay.checkProof(viewer, "bank", form)).toBe("ok");
  clock.advance(1);
  expect(await pay.checkProof(viewer, "bank", form)).toBe("expired");
});

it("takes the 6 numbers it texted once, in place of the password", async () => {
  const { phoneNumber, viewer, pay } = await person();
  expect(await pay.sure(viewer, address, { text: true })).toEqual({ outcome: "sent", end: phoneNumber.slice(-4) });
  await Promise.all(tasks);
  const code = texter.last(phoneNumber)?.code;
  if (!code) throw new Error("No code");
  expect(await pay.sure(viewer, address, { code: code === "000000" ? "111111" : "000000" })).toEqual({
    outcome: "wrong",
  });
  expect(await pay.checkProof(viewer, "pay", proofIn(await pay.sure(viewer, address, { code })))).toBe("ok");
  expect(await pay.sure(viewer, address, { code })).not.toHaveProperty("proof");
});

it("takes a code three tries at most, and only once when it is typed twice at the same moment", async () => {
  const { clock, phoneNumber, viewer, pay } = await person(),
    address = "192.0.2.3",
    ask = async () => {
      expect(await pay.sure(viewer, address, { text: true })).toMatchObject({ outcome: "sent" });
      await Promise.all(tasks);
      return texter.last(phoneNumber)!.code!;
    },
    not = (code: string) => (code === "000000" ? "111111" : "000000");
  let code = await ask();
  for (let i = 0; i < 3; i++)
    expect(await pay.sure(viewer, address, { code: not(code) })).toEqual({ outcome: "wrong" });
  expect(await pay.sure(viewer, address, { code })).toEqual({ outcome: "many" });
  expect(await pay.sure(viewer, address, { code })).toEqual({ outcome: "old" });

  clock.advance(MINUTE);
  code = await ask();
  const both = await Promise.all([1, 2, 3].map(() => pay.sure(viewer, address, { code })));
  expect(both.filter(answer => "proof" in answer)).toHaveLength(1);

  // One that has run out.
  clock.advance(MINUTE);
  code = await ask();
  await database.prisma.verification.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
  expect(await pay.sure(viewer, address, { code })).toEqual({ outcome: "old" });
});

it("says which way a code went, only to the one who is signed in", async () => {
  const mailed: { to: string; text: string }[] = [],
    mailer = {
      send: async (mail: { to: string; text: string }) => {
        mailed.push(mail);
        return true;
      },
    };
  // The number has a new owner, so nothing is texted to it.
  const moved = { texter: { ...texter, changedHands: async () => "yes" as const }, mailer };
  const paid = await person(moved, "pay@example.test"),
    unpaid = await person(moved);
  expect(await paid.pay.sure(paid.viewer, "198.51.100.9", { text: true })).toEqual({ outcome: "emailed" });
  expect(await unpaid.pay.sure(unpaid.viewer, "198.51.100.9", { text: true })).toEqual({ outcome: "unsent" });
  expect([texter.last(paid.phoneNumber), texter.last(unpaid.phoneNumber)]).toEqual([null, null]);
  const code = /\b\d{6}\b/.exec(mailed[0]?.text ?? "")?.[0] ?? "";
  expect(mailed).toEqual([
    expect.objectContaining({
      to: "pay@example.test",
      subject: "Your Ruken code",
      text: `Your Ruken code is ${code}. It shows us it's you, and it works for 10 minutes. Don't give it to anyone. If you didn't ask for it, you don't have to do anything.`,
    }),
  ] as never);
  expect(await paid.pay.sure(paid.viewer, address, { code })).toHaveProperty("proof");
  // Picking a new password says the same for everyone, as it always did, signed out or in Settings.
  for (const { clock, phoneNumber, forgot, step } of [paid, unpaid]) {
    expect(await forgot(phoneNumber, "198.51.100.7")).toBe("sent");
    clock.advance(MINUTE);
    expect(await step("forgot", {})).toEqual({ outcome: "sent" });
  }
  await Promise.all(tasks);
});

it("says so when no code could be sent", async () => {
  const mute = {
      texter: {
        ...texter,
        sendCode: async () => {
          throw new Error("The text service is down");
        },
      },
    },
    refusing = { texter: { ...texter, sendCode: async () => ({ sent: false as const, why: "allowlist" as const }) } };
  for (const ports of [mute, refusing]) {
    const { viewer, pay } = await person(ports);
    expect(await pay.sure(viewer, address, { text: true })).toEqual({ outcome: "failed" });
  }
  await Promise.all(tasks);
});

it("tells nobody at forgot-password that someone here asked for a code", async () => {
  const { clock, phoneNumber, viewer, pay, step, forgot } = await person(),
    own = "198.51.100.8",
    stranger = "198.51.100.7";
  expect(await pay.sure(viewer, own, { text: true })).toMatchObject({ outcome: "sent" });
  // A number with an account and one without answer the same, also straight after its owner asked.
  for (const number of [phoneNumber, "+13125550198"]) expect(await forgot(number, stranger)).toBe("sent");
  // Their own next one still has to wait, and Settings counts it too.
  expect(await pay.sure(viewer, own, { text: true })).toMatchObject({ outcome: "many" });
  expect(await step("forgot", {})).toEqual({ outcome: "many" });
  clock.advance(MINUTE);
  expect(await step("forgot", {})).toEqual({ outcome: "sent" });
  await Promise.all(tasks);
});

it("forgets a proof when the password changes", async () => {
  const { viewer, pay, step } = await person();
  const proof = proofIn(await pay.sure(viewer, address, { password }));
  expect(await step("password", { password, fresh: "newpass1" })).toEqual({ outcome: "saved" });
  expect(await pay.checkProof(viewer, "pay", proof)).toBe("expired");
});

it("can't be reached by a step the settings address is sent", async () => {
  const { phoneNumber, step } = await person();
  for (const name of ["pay", "sure", "checkProof", "forBank", "bank"])
    expect(await step(name, { password, text: "true", code: "123456" }), name).toEqual({ outcome: "expired" });
  await Promise.all(tasks);
  expect(texter.last(phoneNumber)).toBeNull();
});

it("takes five passwords a minute, and not even the right one after that", async () => {
  const { clock, viewer, pay, step } = await person();
  for (let i = 0; i < 5; i++)
    expect(await pay.sure(viewer, address, { password: "wrong" })).toEqual({ outcome: "wrongpw" });
  expect(await pay.sure(viewer, address, { password })).toEqual({ outcome: "many" });
  // Settings asks for the same password, so it has the same five.
  expect(await step("current", { password })).toEqual({ outcome: "many" });
  clock.advance(MINUTE);
  expect(await pay.sure(viewer, address, { password })).toHaveProperty("proof");
});

it("counts its wrong codes with those of a new password, and pauses both after ten", async () => {
  const { clock, phoneNumber, viewer, pay, step } = await person();
  expect(await pay.sure(viewer, address, { text: true })).toEqual({ outcome: "sent", end: phoneNumber.slice(-4) });
  await Promise.all(tasks);
  const code = texter.last(phoneNumber)?.code;
  if (!code) throw new Error("No code");
  // Nine at the forgot-password page.
  for (let i = 0; i < 9; i++)
    await countWrongCode({ limiter: createRateLimiter(database.prisma, clock), secret: root.auth.secret }, phoneNumber);
  expect(await pay.sure(viewer, address, { code: code === "000000" ? "111111" : "000000" })).toEqual({
    outcome: "wrong",
  });
  expect(await pay.sure(viewer, address, { code })).toEqual({ outcome: "many" });
  expect(await step("check", { code })).toEqual({ outcome: "many" });
  clock.advance(MINUTE);
  expect(await pay.sure(viewer, address, { text: true })).toEqual({ outcome: "many" });
});

it("says an account that is leaving is gone, and texts it nothing", async () => {
  const { phoneNumber, viewer, pay, step } = await person(),
    proof = proofIn(await pay.sure(viewer, address, { password }));
  await database.prisma.user.update({ where: { id: viewer.userId }, data: { status: "pending_deletion" } });
  expect([
    await pay.sure(viewer, address, { password }),
    await pay.sure(viewer, address, { text: true }),
    await pay.sure(viewer, address, { code: "123456" }),
  ]).toEqual([{ outcome: "gone" }, { outcome: "gone" }, { outcome: "gone" }]);
  expect([await pay.checkProof(viewer, "pay", proof), await pay.forBank(viewer, proof)]).toEqual(["gone", null]);
  // Settings gives such an account no proof either, and says so with the word it has for it.
  expect(await step("current", { password })).toEqual({ outcome: "failed" });
  await Promise.all(tasks);
  expect(texter.last(phoneNumber)).toBeNull();
});

it("keeps a number off every account until its code is typed, so whoever joins with it gets an account of their own", async () => {
  const stranger = await person(),
    number = "+13125550199",
    typed = { country: "US", phone: "3125550199" },
    held = () => database.prisma.user.findMany({ where: { phoneNumber: number } });
  // Someone asks for a code to a number that isn't theirs, in Settings and to join, and guesses.
  const proof = proofIn(await stranger.step("current", { password }));
  expect(await stranger.step("phone", { ...typed, proof })).toEqual({ outcome: "sent" });
  await Promise.all(tasks);
  const guess = texter.last(number)?.code === "000000" ? "111111" : "000000";
  expect(await stranger.step("confirm", { ...typed, proof, code: guess })).toEqual({ outcome: "wrong" });
  stranger.clock.advance(MINUTE);
  const join = (browser: string) =>
    stranger.service.beginSignUp({
      ...typed,
      region: "IL",
      birthDate: { year: 1990, month: 1, day: 1 },
      password,
      browser,
      address: "192.0.2.77",
    });
  expect(await join("stranger")).toBe("sent");
  expect(await held()).toEqual([]);

  // The person whose number it is joins.
  stranger.clock.advance(MINUTE);
  expect(await join("theirs")).toBe("sent");
  await Promise.all(tasks);
  const joined = await stranger.service.checkSignUp(number, "theirs", texter.last(number)!.code!, "192.0.2.77");
  expect(joined).toMatchObject({ adult: true });
  const [theirs, ...others] = await held();
  expect(others).toEqual([]);
  expect(theirs).toMatchObject({ phoneNumberVerified: true });
  expect(theirs!.id).not.toBe(stranger.viewer.userId);
});
