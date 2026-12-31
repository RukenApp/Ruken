import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { chicagoDayOf, systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import { stopWaiting } from "../../accounts/accounts.ts";
import { appendRecord, type Press } from "../../record/record.ts";

// The Owner's invite links, and the wait list of people who joined without one. A line in the record says that one was made or turned off, and never the link: whoever has it can join.

type Tx = Prisma.TransactionClient;
/** How many of the newest the room shows. */
const SHOWN = 50;

export const invites = () => prisma().invite.findMany({ orderBy: [{ madeAt: "desc" }, { token: "asc" }], take: SHOWN });

const line = (tx: Tx, at: Date, by: Press, on: boolean, places: number) =>
  appendRecord(tx, { actor: "person", ...by, at, action: "owner.invite", room: "owner", detail: { on, places } });

export async function makeInvite(tx: Tx, at: Date, by: Press, places: number): Promise<null> {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64url");
  await tx.invite.create({ data: { token, places, madeAt: at } });
  await line(tx, at, by, true, places);
  return null;
}

/** Turns a link off for good. One that is off already stays as it is, with no second line. */
export async function endInvite(tx: Tx, at: Date, by: Press, token: string): Promise<"changed" | null> {
  const { count } = await tx.invite.updateMany({ where: { token, offAt: null }, data: { offAt: at } });
  if (!count) return "changed";
  await line(tx, at, by, false, (await tx.invite.findUniqueOrThrow({ where: { token } })).places);
  return null;
}

/** While Ruken is 18+, someone younger isn't on the list: letting them in would open nothing. */
const waiting = (adultsOnly: boolean) =>
  ({
    status: "active",
    waitingSince: { not: null },
    ...(adultsOnly && { adultOn: { lte: new Date(chicagoDayOf(systemClock.epochMs())) } }),
  }) satisfies Prisma.UserWhereInput;
/** Everyone who waits, and the first of them to have joined. */
export const waitList = async (adultsOnly: boolean) => ({
  n: await waitCount(adultsOnly),
  people: await prisma().user.findMany({
    where: waiting(adultsOnly),
    orderBy: [{ waitingSince: "asc" }, { id: "asc" }],
    take: SHOWN,
    select: { id: true, name: true, waitingSince: true, makerPage: { select: { handle: true } } },
  }),
});
export const waitCount = (adultsOnly: boolean) => prisma().user.count({ where: waiting(adultsOnly) });

/** Lets someone in. Whoever isn't waiting any more, as when an invite let them in, stays as they are. */
export async function letIn(tx: Tx, at: Date, by: Press, id: string): Promise<"changed" | null> {
  if (!(await stopWaiting(tx, id))) return "changed";
  await appendRecord(tx, {
    actor: "person",
    ...by,
    at,
    action: "owner.let_in",
    room: "owner",
    subjectKind: "account",
    subjectId: id,
  });
  return null;
}
