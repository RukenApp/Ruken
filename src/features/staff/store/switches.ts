import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { appendRecord, blot, type Press } from "../../record/record.ts";
import { stillOnStaff, type Presser } from "./access.ts";
import { namesOf } from "./asks.ts";

// What staff can turn off for everyone (staff spec, section 7.4). No row means that nobody ever did.

type Tx = Prisma.TransactionClient;
/** Every switch, in the order Set up shows them. */
export const SWITCHES = ["sign_ups", "new_games", "ai_game_check", "ai_send_back", "ai_auto_hide"] as const;
export type SwitchName = (typeof SWITCHES)[number];
export const isSwitch = (name: string): name is SwitchName => (SWITCHES as readonly string[]).includes(name);

/** Whether each of them is on. */
export async function switches(db: Tx = prisma()): Promise<Record<SwitchName, boolean>> {
  const off = await db.staffSwitch.findMany({ where: { off: true }, select: { name: true } });
  return Object.fromEntries(SWITCHES.map(name => [name, !off.some(row => row.name === name)])) as Record<SwitchName, boolean>;
}
/** Those that are off, with who turned each off, when and why. */
export async function switchedOff() {
  const rows = await prisma().staffSwitch.findMany({ where: { off: true } }), nameOf = await namesOf(rows.map(({ byId }) => byId));
  return rows.map(({ name, at, why, byId }) => ({ name, at: at.toISOString(), why, by: nameOf(byId) }));
}

/** Two presses on one switch take turns, so the second sees what the first did. Answers whether it is off. */
export async function isOffNow(tx: Tx, name: SwitchName): Promise<boolean> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"staff:switch:" + name}, 0))`;
  return !!(await tx.staffSwitch.findUnique({ where: { name }, select: { off: true } }))?.off;
}
/** Turns one off or on, or answers false when it is so already. */
export async function turn(tx: Tx, name: SwitchName, byId: string, { off, why, at }: { off: boolean; why: string; at: Date }): Promise<boolean> {
  if (await isOffNow(tx, name) === off) return false;
  const row = { off, why: blot(why, at), byId, at };
  await tx.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
  return true;
}
/** One press on a switch, with its line. */
export const keepSwitch = (by: { staff: Presser; press: Press }, name: SwitchName, off: boolean, why?: string) => prisma().$transaction(async tx => {
  if (!await stillOnStaff(tx, by.staff)) return "missing" as const;
  const at = new Date(systemClock.epochMs());
  if (!await turn(tx, name, by.staff.userId, { off, why: why ?? "", at })) return "changed" as const;
  await appendRecord(tx, { actor: "person", actorId: by.staff.userId, job: by.staff.job, doneAlone: by.press.doneAlone, at,
    action: off ? "switch.off" : "switch.on", room: "set_up", subjectKind: "switch", subjectId: name, why });
  return null;
});
