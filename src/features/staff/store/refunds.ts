import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Refunds } from "../../membership/membership.ts";
import { appendRecord, lastDone, recordLines } from "../../record/record.ts";
import { may } from "../jobs.ts";
import { refundStep, type RefundStep } from "../refunds.ts";
import { aloneWith, pressOnce, type Presser } from "../repository.ts";

// Giving a membership payment back, and asking Money to (staff spec, section 8).

type Tx = Prisma.TransactionClient;
const askAbout = (id: string) => ({ kind: "refund", subjectKind: "account", subjectId: id });

/** What a refund of one payment would take now. The member's last refund is read from the record. */
async function stepNow(db: Tx, by: Presser, about: string, now: Date) {
  const refundedAt = await lastDone(db, "refund.done", { kind: "account", id: about });
  const step = refundStep({
    mayRefund: may(by.job, by.ticks, "refund", { own: by.userId === about, job: null }), payments: 1, refundedAt,
    mayAnswer: may(by.job, by.ticks, "refund_yes"),
    // Nobody answers their own ask or one about themselves, so neither of them is somebody else.
    alone: await aloneWith(["refund_yes"], { writer: about, reporters: [by.userId] }, db),
  }, now);
  return { step, refundedAt };
}

/** Where one member's refunds stand for this person, with the last ask while it waits or was answered no. */
export async function refundsNow(by: Presser, about: string) {
  const db = prisma(), { step, refundedAt } = await stepNow(db, by, about, new Date(systemClock.epochMs()));
  const last = await db.staffAsk.findFirst({ where: askAbout(about), orderBy: { askedAt: "desc" }, select: { answer: true, answeredById: true, answeredAt: true } });
  if (last?.answer === null) return { step, refundedAt, ask: { state: "waiting" as const, by: null, why: null } };
  if (last?.answer !== "no" || refundedAt && last.answeredAt && refundedAt > last.answeredAt) return { step, refundedAt, ask: null };
  const who = last.answeredById && await db.user.findUnique({ where: { id: last.answeredById, status: { not: "deleted" } }, select: { name: true } });
  // What was said with a no is only in the record.
  const said = (await recordLines({ see: "every", about: { kind: "account", id: about }, any: { actions: ["ask.refuse"] } }))!.lines.find(({ at }) => at === last.answeredAt?.toISOString());
  return { step, refundedAt, ask: { state: "no" as const, by: who ? who.name : null, why: said?.why ?? null } };
}

export type RefundRefusal = "missing" | "asked" | "already" | "changed" | "refused";
/** `step` is what the screen said would happen. `code` is the reason that was picked, and `why` is how it reads. */
export type RefundOrder = { about: string; step: RefundStep; paid: { id: string; cents: number } | undefined; code: string; why: string };

/** Whether the member is still here to give anything back to. */
export const memberThere = async (tx: Tx, id: string) => !!await tx.user.count({ where: { id, status: { not: "deleted" } } });

/** Refunds one payment, or asks Money to. Two presses on one member take turns, so the second one sees the first. */
export const refundPayment = (receipt: Parameters<typeof pressOnce>[0], by: Presser, order: RefundOrder, refunds: Refunds,
  refuse: (no: RefundRefusal) => 404) => pressOnce(receipt, by, order.about, refuse, async (tx, at): Promise<RefundRefusal | null> => {
  const { about, step, paid, code, why } = order;
  if (!await memberThere(tx, about)) return "missing";
  if (await tx.staffAsk.count({ where: { ...askAbout(about), answer: null } })) return "asked";
  if (!paid) return "already";
  if ((await stepNow(tx, by, about, at)).step !== step) return "changed";
  const line = (action: string, doneAlone: boolean) => appendRecord(tx, { actor: "person", actorId: by.userId, job: by.job, at, action, room: "find",
    subjectKind: "account", subjectId: about, why, doneAlone, detail: { cents: paid.cents, why: code } });
  if (step === "ask") {
    await tx.staffAsk.create({ data: { ...askAbout(about), why, payload: { payment: paid.id, cents: paid.cents, reason: code }, askedById: by.userId, askedAt: at } });
    await line("refund.ask", false);
    return null;
  }
  await line("refund.done", step === "alone");
  // Last, so a line that can't be kept stops the refund. Slice 9 splits this in two, since a real provider can answer late.
  const gone = await refunds.refund(paid.id, receipt.id);
  return gone === "refunded" ? null : gone;
});
