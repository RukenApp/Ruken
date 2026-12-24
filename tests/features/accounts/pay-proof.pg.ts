import { afterAll, beforeAll, expect, it } from "bun:test";
import { accountsOf } from "../../../src/features/accounts/accounts.ts";
import { createSinkMailer } from "../../../src/lib/server/mail.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

// "Is it you?", before how someone is paid is changed (slice 10, section 6.3): a proof for one session, one person and one purpose.

const texter = createFakeTexter(), tasks: Promise<void>[] = [], password = "eight123", address = "192.0.2.1", MINUTE = 60_000;
const root = {
  auth: { baseURL: "http://localhost:5173", secret: "test-secret-long-enough-for-better-auth", production: false },
  mailer: createSinkMailer(), texter, runInBackground: (task: () => Promise<void>) => tasks.push(task()),
} as unknown as App.Locals["root"];
let database: TestDatabase, made = 0;
beforeAll(async () => { database = await startTestDatabase(); }, 60_000);
afterAll(async () => { await database?.stop(); });

/** Someone with a password, a phone and two sessions, and what they can do at their own time. */
async function person() {
  const clock = new TestClock(new Date().toISOString()), service = accountsOf(root, database.prisma, clock);
  const userId = "payee" + ++made, phoneNumber = "+131255501" + String(made).padStart(2, "0"), expiresAt = new Date(clock.epochMs() + 86_400_000);
  await database.prisma.user.create({ data: {
    id: userId, name: "Dana", email: userId + "@test.ruken.invalid", phoneNumber, phoneNumberVerified: true,
    accounts: { create: { providerId: "credential", accountId: userId, password: await (await service.auth().$context).password.hash(password) } },
    sessions: { create: [userId, userId + "-other"].map(id => ({ id, token: id, expiresAt })) },
  } });
  const viewer = { userId, sessionId: userId, name: "Dana", handle: null, ageBand: "adult", ageVerified: false, isMember: false, isStaff: false } as const;
  const { pay } = service.credentials;
  return {
    clock, phoneNumber, viewer, pay, other: { ...viewer, sessionId: userId + "-other" },
    step: (step: string, fields: Record<string, string>) => service.credentials(viewer, address, step, key => fields[key] ?? ""),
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
  expect(await pay.proved(viewer, "pay", proof)).toBe(true);
  clock.advance(1);
  expect(await pay.proved(viewer, "pay", proof)).toBe(false);
});

it("takes a proof only from the session, the person and the purpose it was made for", async () => {
  const one = await person(), two = await person();
  const proof = proofIn(await one.pay.sure(one.viewer, address, { password })), [until = "", signature = ""] = proof.split(".");
  expect(await one.pay.proved(one.viewer, "pay", proof)).toBe(true);
  expect(await one.pay.proved(one.other, "pay", proof)).toBe(false);
  expect(await two.pay.proved(two.viewer, "pay", proof)).toBe(false);
  expect(await one.pay.proved(one.viewer, "bank", proof)).toBe(false);
  for (const bad of ["", ".", "no", signature, until + ".", `${Number(until) + 1}.${signature}`, `${until}.${"0".repeat(64)}`]) expect(await one.pay.proved(one.viewer, "pay", bad), bad).toBe(false);
  // Nor does the proof for a new phone, a new password or one bank form pass for this one, or this one for those.
  const phone = proofIn(await one.step("current", { password }));
  expect(await one.pay.proved(one.viewer, "pay", phone)).toBe(false);
  expect(await one.step("phone", { proof, country: "US", phone: "+13125550190" })).toEqual({ outcome: "expired" });
  expect(await one.step("reset", { proof, fresh: "newpass1" })).toEqual({ outcome: "expired" });
});

it("gives the proof for a bank form only for a proof of its own, and it lasts an hour", async () => {
  const { clock, viewer, other, pay } = await person();
  const proof = proofIn(await pay.sure(viewer, address, { password })), form = await pay.forBank(viewer, proof);
  if (!form) throw new Error("No proof for the form");
  expect([await pay.forBank(other, proof), await pay.forBank(viewer, form), await pay.forBank(viewer, "")]).toEqual([null, null, null]);
  expect([await pay.proved(viewer, "bank", form), await pay.proved(viewer, "pay", form), await pay.proved(other, "bank", form)]).toEqual([true, false, false]);
  clock.advance(60 * MINUTE - 1);
  expect(await pay.proved(viewer, "bank", form)).toBe(true);
  clock.advance(1);
  expect(await pay.proved(viewer, "bank", form)).toBe(false);
});

it("takes the 6 numbers it texted once, in place of the password", async () => {
  const { phoneNumber, viewer, pay } = await person();
  expect(await pay.sure(viewer, address, { text: true })).toEqual({ outcome: "sent" });
  await Promise.all(tasks);
  const code = texter.last(phoneNumber)?.code;
  if (!code) throw new Error("No code");
  expect(await pay.sure(viewer, address, { code: code === "000000" ? "111111" : "000000" })).toEqual({ outcome: "wrong" });
  expect(await pay.proved(viewer, "pay", proofIn(await pay.sure(viewer, address, { code })))).toBe(true);
  expect(await pay.sure(viewer, address, { code })).not.toHaveProperty("proof");
});

it("forgets a proof when the password changes", async () => {
  const { viewer, pay, step } = await person();
  const proof = proofIn(await pay.sure(viewer, address, { password }));
  expect(await step("password", { password, fresh: "newpass1" })).toEqual({ outcome: "saved" });
  expect(await pay.proved(viewer, "pay", proof)).toBe(false);
});

it("can't be reached by a step the settings address is sent", async () => {
  const { phoneNumber, step } = await person();
  for (const name of ["pay", "sure", "proved", "forBank", "bank"]) expect(await step(name, { password, text: "true", code: "123456" }), name).toEqual({ outcome: "expired" });
  await Promise.all(tasks);
  expect(texter.last(phoneNumber)).toBeNull();
});
