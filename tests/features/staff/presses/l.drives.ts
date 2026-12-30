import { twoPayments } from "../../../support/charges.ts";
import type { Drive } from "./drive.ts";

const press = "POST /api/staff/accounts/[id=id]/refund",
  room = "find";
async function member(db: Parameters<Drive["make"]>[0], provider = "fake") {
  const id = "l" + crypto.randomUUID().replaceAll("-", "").slice(0, 23);
  await db.user.create({ data: { id, name: "Kai", email: id + "@example.test" } });
  await db.membershipCharge.createMany({ data: twoPayments(id).map(payment => ({ ...payment, provider })) });
  return id;
}
const made = (id: string, step: string, stale: string) => {
  const body = { payment: "pay-2-" + id, reason: "twice", step };
  return {
    params: { id },
    body,
    stale: { ...body, step: stale },
    subject: { kind: "account", id },
    why: "Charged twice",
    detail: { cents: 999, why: "twice" },
  };
};

/** A yes to an ask for this member's last payment. */
const yes = async (db: Parameters<Drive["make"]>[0], about: string) => {
  const { id } = await db.staffAsk.create({
    data: {
      kind: "refund",
      subjectKind: "account",
      subjectId: about,
      why: "Charged twice",
      payload: { payment: "pay-2-" + about, cents: 999, reason: "twice" },
      askedById: "jobhelp",
      askedAt: new Date(),
    },
  });
  return {
    params: { id },
    body: { do: "yes" },
    subject: { kind: "account", id: about },
    why: "Charged twice",
    detail: { cents: 999, why: "twice" },
  };
};
const answers = { press: "PUT /api/staff/asks/[id=id]", room, limit: "api:staff:standing:", later: true } as const;

export const drives: Drive[] = [
  { press, action: "refund.done", room, later: true, make: async db => made(await member(db), "refund", "ask") },
  {
    press,
    action: "refund.ask",
    room,
    make: async db => {
      const id = await member(db);
      await db.staffRecord.create({
        data: {
          at: new Date(),
          actor: "person",
          actorId: "jobhelp",
          job: "help",
          action: "refund.done",
          room,
          subjectKind: "account",
          subjectId: id,
        },
      });
      return made(id, "ask", "refund");
    },
  },
  { ...answers, action: "refund.done", make: async db => yes(db, await member(db)) },
  // The fake says no to a payment it doesn't know.
  { ...answers, action: "refund.refused", status: 409, make: async db => yes(db, await member(db, "coinflow")) },
];
