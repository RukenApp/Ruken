import type { Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Finding } from "../../../lib/server/picture-check.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { appendRecord, recordAiCall } from "../../record/record.ts";
import type { OpenCase } from "./reads.ts";

/** Whether something staff can turn off is on. No row means nobody ever turned it off. */
export const isOn = async (name: "ai_game_check") =>
  !(await prisma().staffSwitch.findUnique({ where: { name }, select: { off: true } }))?.off;

const TURN = "api:staff-ai";
/**
 * Does the staff AI's work, unless a run is at it already: then null. A run that broke off is forgotten after 15 minutes. It is
 * a row, as Hyperdrive takes the connection back between transactions and a lock in Postgres would go with it.
 */
export async function inTurn<T>(clock: Clock, work: () => Promise<T>): Promise<T | null> {
  if (!(await createRateLimiter(prisma(), clock).hit(TURN, { max: 1, windowMs: 15 * 60_000 })).allowed) return null;
  try {
    return await work();
  } finally {
    await prisma().rateLimit.deleteMany({ where: { key: TURN } });
  }
}

/** Keeps that the AI was asked about one case and gave no answer we could use. */
export const keepNoAnswer = ({ purpose, kind, id }: Pick<OpenCase, "purpose" | "kind" | "id">, adapter: string, at: Date) =>
  prisma().$transaction(tx => recordAiCall(tx, { at, port: "decisions", adapter, purpose, subjectKind: kind, subjectId: id, costMicros: 0 }));

/** Keeps what the AI answered about one case, with its line. What it was asked is not kept. */
export const keepFinding = ({ purpose, kind, id }: Pick<OpenCase, "purpose" | "kind" | "id">, adapter: string, { verdict, sure, saw, costMicros }: Finding, at: Date) =>
  prisma().$transaction(async tx => {
    const about = { subjectKind: kind, subjectId: id };
    const aiCallId = await recordAiCall(tx, { at, port: "decisions", adapter, purpose, ...about, verdict, sure, costMicros, answer: saw || undefined });
    await appendRecord(tx, { actor: "ai", at, action: "ai.decide", room: purpose === "game" ? "games" : "reports", ...about, aiCallId });
  });
