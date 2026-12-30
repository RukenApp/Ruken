import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { keepAnswer, questionToAnswer } from "../../money/money.ts";
import { appendRecord } from "../../record/record.ts";
import { aloneWith } from "./alone.ts";
import { stillOnStaff, type Presser } from "./access.ts";

/**
 * Answers a question about money, once, with its line in the record. The line has neither the question nor the answer in it, which go with the
 * account that asked. Nobody answers one about their own money while somebody else can.
 */
export const answerOnce = (
  staff: Presser,
  id: string,
  answer: string,
  pool = false,
): Promise<"done" | "missing" | "already" | "own"> =>
  prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, staff))) return "missing";
    const question = await questionToAnswer(tx, id, pool),
      at = new Date(systemClock.epochMs());
    if (!question) return "missing";
    if (question.answered) return "already";
    const own = question.whose.includes(staff.userId);
    if (own && (question.creator || !(await aloneWith(["money_move"], { writer: "", reporters: question.whose }, tx))))
      return "own";
    await keepAnswer(tx, id, answer, staff.userId, at, question.creator);
    await appendRecord(tx, {
      actor: "person",
      actorId: staff.userId,
      job: staff.job,
      doneAlone: own,
      at,
      action: "question.answer",
      room: "money",
      subjectKind: "account",
      subjectId: question.userId,
    });
    return "done";
  });
