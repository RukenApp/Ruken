import { prisma } from "../../../lib/server/db.ts";
import { decided, type Decider, type Whose } from "../../actions/actions.ts";
import { appendRecord, type NewLine } from "../../record/record.ts";

/**
 * Writes that somebody took a report to look at. The line is all there is of it: the queue reads who took what from the
 * record. Answers false, with nothing written, when the case is their own and somebody else could take it.
 */
export const keepTaken = (by: Decider, whose: Whose, line: Pick<NewLine, "at" | "subjectKind" | "subjectId">) => prisma().$transaction(async tx => {
  const press = await decided(tx, by, whose);
  if (!press) return false;
  await appendRecord(tx, { actor: "person", ...press, ...line, action: "report.take", room: "reports" } as NewLine);
  return true;
});
