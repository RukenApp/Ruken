import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { Looker } from "../../../lib/server/looker.ts";
import {
  aiBudget,
  appendRecord,
  blot,
  gatesOf,
  LOOK_SWITCHES,
  namesOf,
  type LookGate,
  type LookSwitch,
  type Press,
} from "../../record/record.ts";
import { stillOnStaff, type Presser } from "./access.ts";

// What staff can turn off for everyone (staff spec, section 7.4). No row means that nobody ever did.

type Tx = Prisma.TransactionClient;
type By = { staff: Presser; press: Press };
type Turn = { off: boolean; why?: string; at: Date };
/** Every switch, in the order Set up shows them. */
export const SWITCHES = [
  "sign_ups",
  "buying",
  "payouts",
  "new_games",
  "ai_game_check",
  "ai_send_back",
  "ai_auto_hide",
  "ai_help",
  "live_streams",
] as const;
export type SwitchName = (typeof SWITCHES)[number];
export const isSwitch = (name: string): name is SwitchName => (SWITCHES as readonly string[]).includes(name);

/** Whether each of them is on. */
export async function switches(db: Tx = prisma()): Promise<Record<SwitchName, boolean>> {
  const off = await db.staffSwitch.findMany({ where: { off: true }, select: { name: true } });
  return Object.fromEntries(SWITCHES.map(name => [name, !off.some(row => row.name === name)])) as Record<
    SwitchName,
    boolean
  >;
}
/** Those that are off, with who turned each off, when and why. */
export async function switchedOff() {
  const rows = await prisma().staffSwitch.findMany({ where: { off: true } }),
    nameOf = await namesOf(rows.map(({ byId }) => byId));
  return rows.map(({ name, at, why, byId }) => ({ name, at: at.toISOString(), why, by: nameOf(byId) }));
}

/** Two presses on one switch take turns, so the second sees what the first did. */
const takeTurn = (tx: Tx, name: string) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"staff:switch:" + name}, 0))`;
async function save(tx: Tx, name: string, byId: string, { off, why = "", at }: Turn) {
  const row = { off, why: blot(why, at), byId, at };
  await tx.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
}
const addLine = (tx: Tx, { staff, press }: By, name: string, { off, why, at }: Turn) =>
  appendRecord(tx, {
    actor: "person",
    actorId: staff.userId,
    job: staff.job,
    doneAlone: press.doneAlone,
    at,
    action: off ? "switch.off" : "switch.on",
    room: "set_up",
    subjectKind: "switch",
    subjectId: name,
    why,
  });

/** Whether it is off, once it is this press's turn. */
export async function isOffNow(tx: Tx, name: SwitchName): Promise<boolean> {
  await takeTurn(tx, name);
  return !!(await tx.staffSwitch.findUnique({ where: { name }, select: { off: true } }))?.off;
}
/** Turns one off or on, or answers false when it is so already. */
export async function turn(tx: Tx, name: SwitchName, byId: string, change: Turn): Promise<boolean> {
  if ((await isOffNow(tx, name)) === change.off) return false;
  await save(tx, name, byId, change);
  return true;
}
/** One press on a switch, with its line. */
export const keepSwitch = (by: By, name: SwitchName, off: boolean, why?: string) =>
  prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, by.staff))) return "missing" as const;
    const change = { off, why, at: new Date(systemClock.epochMs()) };
    if (!(await turn(tx, name, by.staff.userId, change))) return "changed" as const;
    await addLine(tx, by, name, change);
    return null;
  });

// Those for new posts (AI moderation spec, section 11). They are the Owner's alone, and here no row means off.

/** At first the AI only lists: for this many days, and until staff agreed with this many of the newest it would have hidden. */
const FIRST_DAYS = 28,
  NEWEST = 50,
  ENOUGH = 48,
  DAY_MS = 86_400_000;
const AGREED = ["taken_down", "kept_hidden"],
  DISAGREED = ["left_up", "put_back"];
/** How that goes: the full days since new posts are checked, and what staff said of the newest cards. */
export async function firstPeriod(at: Date, db: Tx = prisma()) {
  const looks = await db.staffSwitch.findUnique({ where: { name: LOOK_SWITCHES[0] }, select: { off: true, at: true } });
  const cards = await db.aiFlag.findMany({
    where: { wouldHide: true, decision: { in: [...AGREED, ...DISAGREED] } },
    orderBy: [{ decidedAt: "desc" }, { id: "desc" }],
    take: NEWEST,
    select: { decision: true },
  });
  const days = looks && !looks.off ? Math.floor((at.getTime() - looks.at.getTime()) / DAY_MS) : 0,
    agreed = cards.filter(({ decision }) => AGREED.includes(decision!)).length;
  return { days, agreed, of: cards.length, ready: days >= FIRST_DAYS && cards.length === NEWEST && agreed >= ENOUGH };
}

/** Why one can't go on yet. `first`: checking new posts goes on before it. */
export type LookWait = LookGate | "checker" | "limit" | "first";
/** Each of them as it is now: who pressed it last, and what it waits for while it is off. */
export async function lookSwitches({ name: checker }: Pick<Looker, "name">, at: Date, db: Tx = prisma()) {
  const rows = await db.staffSwitch.findMany({ where: { name: { in: [...LOOK_SWITCHES] } } }),
    { limitMicros } = await aiBudget(at, db);
  const isOn = (name: LookSwitch) => !gatesOf(name, checker).length && rows.some(row => row.name === name && !row.off),
    [first] = LOOK_SWITCHES;
  return LOOK_SWITCHES.map(name => {
    const waits: LookWait[] = [];
    if (name !== first && !isOn(first)) waits.push("first");
    if (name === first && checker === "off") waits.push("checker");
    if (name === first && !limitMicros) waits.push("limit");
    waits.push(...gatesOf(name, checker));
    return { name, on: isOn(name), row: rows.find(row => row.name === name) ?? null, waits };
  });
}

/**
 * One press on one of them. It goes on only when it waits for nothing, and hiding sooner than the first period ends takes a
 * reason. When new posts aren't checked any more, those that need it go off with it, each with its own line.
 */
export const keepLook = (by: By, looker: Pick<Looker, "name">, name: LookSwitch, off: boolean, why?: string) =>
  prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, by.staff))) return "missing" as const;
    // One turn for them all, as they depend on each other.
    await takeTurn(tx, LOOK_SWITCHES[0]);
    const change = { off, why, at: new Date(systemClock.epochMs()) },
      all = await lookSwitches(looker, change.at, tx),
      one = all.find(row => row.name === name)!;
    if (one.on !== off || (!off && one.waits.length)) return "changed" as const;
    if (!off && name === "ai_look_hide" && !why && !(await firstPeriod(change.at, tx)).ready) return "changed" as const;
    for (const { name: each } of off && name === LOOK_SWITCHES[0] ? all.filter(({ on }) => on) : [one]) {
      await save(tx, each, by.staff.userId, change);
      await addLine(tx, by, each, change);
    }
    return null;
  });
