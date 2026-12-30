import type { PostReportReason } from "../../lib/server/generated/prisma/client.ts";
import { appendRecord, closeFlag, tell } from "../record/record.ts";
import { decided, type Decider, type Whose } from "./own-case.ts";
import type { Refusal } from "./ports.ts";
import { reportedSince, type Tx } from "./repository.ts";

type Decision = { version: string } & (
  { action: "leave" | "leave-up"; reason: null } | { action: "take-down"; reason: PostReportReason }
);

/** A post as it is locked, and how its own tables hide it and close its reports. */
interface Reported {
  by: Decider;
  decision: Decision;
  at: Date;
  post: { kind: "review" | "answer" | "talk" | "reply"; thingId: string; userId: string; changedAt: Date };
  /** Who the case was about when the accounts were held, and who it is about now. */
  held: Whose | undefined;
  whose: Whose;
  /** How many reports from people still here it has. */
  reports: () => Promise<number>;
  hide: (data: { hiddenAt: Date; hiddenById: string; hiddenReason: PostReportReason }) => Promise<unknown>;
  /** Closes its reports, and answers how many. */
  close: (down: boolean) => Promise<number>;
}

/**
 * A person's decision on a post someone reported, or that our AI asks about: it is taken down or left up, its writer and those
 * who reported it are told, and the record says who did it. The caller has locked the post.
 */
export async function decideReported(
  tx: Tx,
  { by, decision, at, post, held, whose, reports, hide, close }: Reported,
): Promise<Refusal | { result: { hidden: boolean } }> {
  const press = await decided(tx, by, whose);
  if (!press) return 404;
  if (post.changedAt.toISOString() !== decision.version || reportedSince(held, whose)) return 409;
  const { kind, thingId, userId, changedAt } = post,
    down = decision.action === "take-down",
    reported = await reports(),
    flagged = await closeFlag(tx, { kind, thingId, changedAt }, down ? "taken_down" : "left_up", by.actorId, at);
  // Our AI can ask about a post that nobody reported.
  if (!flagged && !reported) return 404;
  if (down) {
    await hide({ hiddenAt: at, hiddenById: by.actorId, hiddenReason: decision.reason });
    await tell(tx, { userId, kind: "message_taken_down", reason: decision.reason, at });
  }
  const count = await close(down);
  await appendRecord(tx, {
    actor: "person",
    ...press,
    at,
    action: down ? "report.post.take_down" : "report.post.leave_up",
    room: reported ? "reports" : "held",
    subjectKind: kind,
    subjectId: thingId,
    detail: { reports: count, ...(decision.reason && { reason: decision.reason }) },
  });
  return { result: { hidden: down } };
}
