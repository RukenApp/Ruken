import { twoPayments } from "../../../support/charges.ts";
import type { Drive } from "./drive.ts";

const press = "POST /api/staff/accounts/[id=id]/refund", room = "find";
async function member(db: Parameters<Drive["make"]>[0]) {
  const id = "l" + crypto.randomUUID().replaceAll("-", "").slice(0, 23);
  await db.user.create({ data: { id, name: "Kai", email: id + "@example.test" } });
  await db.membershipCharge.createMany({ data: twoPayments(id) });
  return id;
}
const made = (id: string, step: string, stale: string) => {
  const body = { payment: "pay-2-" + id, reason: "twice", step };
  return { params: { id }, body, stale: { ...body, step: stale }, subject: { kind: "account", id }, why: "Charged twice", detail: { cents: 999, why: "twice" } };
};

export const drives: Drive[] = [
  { press, action: "refund.done", room, later: true, make: async db => made(await member(db), "refund", "ask") },
  { press, action: "refund.ask", room, make: async db => {
    const id = await member(db);
    await db.staffRecord.create({ data: { at: new Date(), actor: "person", actorId: "job-help", job: "help", action: "refund.done", room, subjectKind: "account", subjectId: id } });
    return made(id, "ask", "refund");
  } },
  { press: "PUT /api/staff/asks/[id=id]", action: "refund.done", room, limit: "api:staff:standing:", later: true, make: async db => {
    const about = await member(db), { id } = await db.staffAsk.create({ data: { kind: "refund", subjectKind: "account", subjectId: about, why: "Charged twice",
      payload: { payment: "pay-2-" + about, cents: 999, reason: "twice" }, askedById: "job-help", askedAt: new Date() } });
    return { params: { id }, body: { do: "yes" }, subject: { kind: "account", id: about }, why: "Charged twice", detail: { cents: 999, why: "twice" } };
  } },
];
