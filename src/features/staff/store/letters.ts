import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { answerLetter, askWriter, type Outcome } from "../../letters/letters.ts";
import { appendRecord, type Press } from "../../record/record.ts";

/** Closes what someone wrote to Ruken, or asks its writer something and leaves it open, with a line that says what it was about and what was done. Never who wrote it. */
export async function closeLetter(
  tx: Prisma.TransactionClient,
  at: Date,
  by: Press,
  id: string,
  outcome: Outcome | "asked",
  answer: string,
): Promise<"changed" | null> {
  const about =
    outcome === "asked"
      ? await askWriter(tx, at, id, answer)
      : await answerLetter(tx, at, by.actorId, id, outcome, answer);
  if (!about) return "changed";
  await appendRecord(tx, {
    actor: "person",
    ...by,
    at,
    action: "letter.answer",
    room: "letters",
    subjectKind: "letter",
    subjectId: id,
    detail: { about: about.kind, outcome },
  });
  return null;
}
