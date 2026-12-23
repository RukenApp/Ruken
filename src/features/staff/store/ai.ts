import { prisma } from "../../../lib/server/db.ts";
import { appendRecord, recordAiCall, type NewAiCall } from "../../record/record.ts";
import type { OpenCase } from "./reads.ts";

type Finding = Pick<Extract<NewAiCall, { port: "decisions" | "pictures" | "links" }>, "verdict" | "sure" | "costMicros"> & { saw: string };

/** Whether something staff can turn off is on. No row means nobody ever turned it off. */
export const isOn = async (name: "ai_game_check") =>
  !(await prisma().staffSwitch.findUnique({ where: { name }, select: { off: true } }))?.off;

/** Keeps what the AI answered about one case, with its line. What it was asked is not kept. */
export const keepFinding = ({ purpose, kind, id }: Pick<OpenCase, "purpose" | "kind" | "id">, adapter: string, { verdict, sure, saw, costMicros }: Finding, at: Date) =>
  prisma().$transaction(async tx => {
    const about = { subjectKind: kind, subjectId: id };
    const aiCallId = await recordAiCall(tx, { at, port: "decisions", adapter, purpose, ...about, verdict, sure, costMicros, answer: saw || undefined });
    await appendRecord(tx, { actor: "ai", at, action: "ai.decide", room: purpose === "game" ? "games" : "reports", ...about, aiCallId });
  });
