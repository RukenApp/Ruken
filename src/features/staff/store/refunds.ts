import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { finishRefund, refundsStarted, startRefund, type Refunds } from "../../membership/membership.ts";
import { appendRecord, lastDone, recordLines } from "../../record/record.ts";
import { may } from "../jobs.ts";
import { refundStep, type RefundStep } from "../refunds.ts";
import { aloneWith } from "./alone.ts";
import { pressOnce } from "./team.ts";
import { type Presser } from "./access.ts";

// Giving a membership payment back, and asking Money to (staff spec, section 8).

type Tx = Prisma.TransactionClient;
const askAbout = (id: string) => ({ kind: "refund", subjectKind: "account", subjectId: id });

/**
 * What a refund of one payment would take now. The member's last refund is read from the record. One that was started is not in
 * it yet, so another payment's counts here. This payment's own was allowed when it started, and only has to be finished.
 */
async function stepNow(db: Tx, by: Presser, about: string, payment: string | undefined, now: Date) {
  const refundedAt = await lastDone(db, "refund.done", { kind: "account", id: about }),
    started = await refundsStarted(db, about),
    waits = started.length > 0;
  const mayRefund = may(by.job, by.ticks, "refund", { own: by.userId === about, job: null });
  if (mayRefund && payment && started.includes(payment)) return { step: "refund" as const, refundedAt, waits };
  const step = refundStep(
    {
      mayRefund,
      payments: 1 + started.length,
      refundedAt,
      mayAnswer: may(by.job, by.ticks, "refund_yes"),
      // Nobody answers their own ask or one about themselves, so neither of them is somebody else.
      alone: await aloneWith(["refund_yes"], { writer: about, reporters: [by.userId] }, db),
    },
    now,
  );
  return { step, refundedAt, waits };
}

/**
 * Where one member's refunds stand for this person, with the last ask while it waits or was answered no, and a last try that the
 * provider refused, whoever was there to hear it. `payment` is the newest that has not gone back.
 */
export async function refundsNow(by: Presser, about: string, payment: { id: string; paidAt: Date } | undefined) {
  const db = prisma(),
    { step, refundedAt, waits } = await stepNow(db, by, about, payment?.id, new Date(systemClock.epochMs()));
  const last = await db.staffAsk.findFirst({
    where: askAbout(about),
    orderBy: { askedAt: "desc" },
    select: { answer: true, answeredById: true, answeredAt: true },
  });
  if (last?.answer === null) return { step, refundedAt, ask: { state: "waiting" as const, by: null, why: null } };
  // Only while nothing came after it: another try, a refund that went, a no, or a new payment.
  const refusedAt = waits ? null : await lastDone(db, "refund.refused", { kind: "account", id: about });
  if (
    refusedAt &&
    ![refundedAt, last?.answer === "no" ? last.answeredAt : null, payment?.paidAt].some(at => at && at >= refusedAt)
  )
    return { step, refundedAt, ask: { state: "refused" as const, by: null, why: null } };
  if (last?.answer !== "no" || (refundedAt && last.answeredAt && refundedAt > last.answeredAt))
    return { step, refundedAt, ask: null };
  const who =
    last.answeredById &&
    (await db.user.findUnique({
      where: { id: last.answeredById, status: { not: "deleted" } },
      select: { name: true },
    }));
  // What was said with a no is only in the record.
  const said = (await recordLines({
    see: "every",
    about: { kind: "account", id: about },
    any: { actions: ["ask.refuse"] },
  }))!.lines.find(({ at }) => at === last.answeredAt?.toISOString());
  return { step, refundedAt, ask: { state: "no" as const, by: who ? who.name : null, why: said?.why ?? null } };
}

export type RefundRefusal = "missing" | "asked" | "already" | "changed" | "refused";
/** `step` is what the screen said would happen. `code` is the reason that was picked, and `why` is how it reads. */
export type RefundOrder = {
  about: string;
  step: RefundStep;
  paid: { id: string; cents: number } | undefined;
  code: string;
  why: string;
};

/** Whether the member is still here to give anything back to. */
export const memberThere = async (tx: Tx, id: string) =>
  !!(await tx.user.count({ where: { id, status: { not: "deleted" } } }));

/**
 * Refunds one payment, or asks Money to. Two presses on one member take turns, so the second one sees the first. The refund is
 * started with the press's receipt, and the provider is asked after that, with nothing locked. The same press sent again finds
 * its receipt and finishes a refund whose answer was lost.
 */
export async function refundPayment(
  receipt: Parameters<typeof pressOnce>[0],
  by: Presser,
  order: RefundOrder,
  refunds: Refunds,
  refuse: (no: RefundRefusal) => 404,
) {
  const answer = await startOrAsk(receipt, by, order, refuse),
    { paid, step } = order;
  if (
    typeof answer === "object" &&
    "result" in answer &&
    paid &&
    step !== "ask" &&
    (await finishRefund(refunds, paid.id)) === "refused"
  )
    return refuse("refused");
  return answer;
}
const startOrAsk = (
  receipt: Parameters<typeof pressOnce>[0],
  by: Presser,
  { about, step, paid, code, why }: RefundOrder,
  refuse: (no: RefundRefusal) => 404,
) =>
  pressOnce(receipt, by, about, refuse, async (tx, at): Promise<RefundRefusal | null> => {
    if (!(await memberThere(tx, about))) return "missing";
    if (await tx.staffAsk.count({ where: { ...askAbout(about), answer: null } })) return "asked";
    if (!paid) return "already";
    if ((await stepNow(tx, by, about, paid.id, at)).step !== step) return "changed";
    const line = (action: string, doneAlone: boolean) => ({
      actor: "person" as const,
      actorId: by.userId,
      job: by.job,
      at,
      action,
      room: "find",
      subjectKind: "account",
      subjectId: about,
      why,
      doneAlone,
      detail: { cents: paid.cents, why: code },
    });
    if (step === "ask") {
      await tx.staffAsk.create({
        data: {
          ...askAbout(about),
          why,
          payload: { payment: paid.id, cents: paid.cents, reason: code },
          askedById: by.userId,
          askedAt: at,
        },
      });
      await appendRecord(tx, line("refund.ask", false));
      return null;
    }
    return startRefund(tx, { userId: about, chargeId: paid.id, line: line("refund.done", step === "alone") });
  });
