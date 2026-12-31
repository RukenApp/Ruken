import { captureException } from "@sentry/sveltekit";
import { systemClock } from "../../../lib/clock.ts";
import { safetyRows } from "../../childsafety/childsafety.ts";
import { lettersWaiting } from "../../letters/letters.ts";
import { may, ROOMS, type Power, type Room } from "../jobs.ts";
import { cashOutAsks, fixAsks, giveBackAsks, holdAsks, refundAsks, saidAsks, switchAsks, wayAsks } from "./asks.ts";
import { closeRow } from "./close.ts";
import { answers, countsFor } from "./desk.ts";
import { disputesRow } from "./disputes.ts";
import { paydayRow } from "./payday.ts";
import { questionsRow } from "./questions.ts";
import type { Access } from "./shell.ts";
import type { RoomCounts } from "./waiting.browser.ts";

/** What waits in Money for someone who can move money: every yes that is theirs to give, and what the list of money rooms marks for them. */
async function moneyWaits(access: Access): Promise<number> {
  const [asks, disputes, questions, close, payday] = await Promise.all([
    Promise.all([
      refundAsks(access),
      giveBackAsks(access),
      fixAsks(access),
      saidAsks(access),
      cashOutAsks(access),
      wayAsks(access),
    ]),
    disputesRow(access),
    questionsRow(access.pool),
    closeRow(access),
    paydayRow(access),
  ]);
  return (
    answers<{ seat: string }>(asks.flat()).length +
    (disputes?.n ?? 0) +
    (questions ?? 0) +
    Number(close?.state === "yours" || close?.state === "due") +
    Number(payday?.ask === "yours" || payday?.state === "ready")
  );
}

/**
 * How many things wait in each room for this person, for the list of rooms. The Desk's own rows count most of them, so the two never differ. A room with
 * nothing in it is left out. A count that can't be read leaves out its own room alone, as a part of a number would say that less waits than does. It takes many reads, so no page waits for it.
 */
export async function roomCounts(access: Access): Promise<RoomCounts> {
  const now = new Date(systemClock.epochMs()),
    { staff } = access,
    can = (power: Power) => access.open(power) && may(staff.job, staff.ticks, power);
  const none = (cause: unknown) => {
    captureException(cause);
    return [];
  };
  const unread = new Set<Room>();
  const parts: { room: Room; n: number }[] = (
    await Promise.all([
      countsFor(access, now, (room, cause) => {
        unread.add(room);
        captureException(cause);
      })
        .then(rows => rows.map(({ room, row }) => ({ room, n: row.n })))
        .catch(none),
      (async () =>
        can("set_up") ? [{ room: "set_up" as const, n: answers(await switchAsks(access)).length }] : [])().catch(none),
      (async () => (can("money_move") ? [{ room: "money" as const, n: await moneyWaits(access) }] : []))().catch(none),
      (async () =>
        can("money_move") && can(ROOMS.money_held)
          ? [{ room: "money_held" as const, n: answers(await holdAsks(access)).length }]
          : [])().catch(none),
      (async () => (can(ROOMS.letters) ? [{ room: "letters" as const, n: await lettersWaiting() }] : []))().catch(none),
      (async () =>
        can(ROOMS.child_safety)
          ? [{ room: "child_safety" as const, n: (await safetyRows().waiting())?.count ?? 0 }]
          : [])().catch(none),
    ])
  ).flat();
  const counts: RoomCounts = {};
  // Child safety is said at 0 too: the page came with that number, and keeps it when this has none.
  for (const { room, n } of parts)
    if ((n || room === "child_safety") && !unread.has(room)) counts[room] = (counts[room] ?? 0) + n;
  return counts;
}
