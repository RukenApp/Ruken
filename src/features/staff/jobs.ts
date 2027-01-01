import type { StaffJob } from "../record/record.browser.ts";

export type { StaffJob };

// Who may do what on staff (staff spec, section 2.4). The server asks `may` before every read and every press, and the
// room list is made from the same answer, so a room is never only hidden.

const everyone: readonly StaffJob[] = ["owner", "lead", "checker", "help", "money", "read_only"];
const leads: readonly StaffJob[] = ["owner", "lead"];
const checkers: readonly StaffJob[] = ["owner", "lead", "checker"];

/** Each power and the jobs that have it. */
export const POWERS = {
  /** The Desk, How we do it, a first week, practice, and one's own lines in the Record. */
  every_job: everyone,
  look_up: ["owner", "lead", "checker", "help", "money"],
  to_check: checkers,
  /** Reports, Held and Safety: decide, give a strike, suspend. */
  reports: checkers,
  lift: leads,
  ban_ask: checkers,
  ban_yes: leads,
  /** What people write to Ruken from /contact: legal notices, private pictures, and questions about someone's details. */
  letters: leads,
  /** The chats people have with Ruken, once a person has to answer. */
  chats: ["owner", "lead", "help", "money"],
  /** One membership payment, alone. A second one is an ask, which `refund_yes` answers. */
  refund: ["owner", "lead", "help", "money"],
  refund_yes: ["owner", "lead", "money"],
  /** The money rooms: what came in, what is owed and what was paid. */
  money_see: ["owner", "lead", "money", "read_only"],
  /** Money that is held back: what is held and why, and holding more. */
  money_hold: ["owner", "lead", "checker", "money"],
  /** Every press that can let money leave, and the second yes to one. */
  money_move: ["owner", "lead", "money"],
  /** Everyone's lines in the Record. */
  record_all: ["owner", "lead", "read_only"],
  set_up: leads,
  /** Our AI: checking its calls. The rest of that room takes `set_up`. */
  spot_checks: checkers,
  staff_room: leads,
  /** Changing a page of How we do it. */
  handbook: leads,
  owner: ["owner"],
} as const satisfies Record<string, readonly StaffJob[]>;
export type Power = keyof typeof POWERS;

/** Each room and the power that opens it, in the room list's order. `/staff/<room>` is its address, with dashes. */
export const ROOMS = {
  desk: "every_job",
  find: "look_up",
  owner: "owner",
  numbers: "owner",
  child_safety: "owner",
  games: "to_check",
  letters: "letters",
  help: "chats",
  money: "money_see",
  money_held: "money_hold",
  reports: "reports",
  held: "reports",
  safety: "reports",
  set_up: "set_up",
  ai: "spot_checks",
  people: "staff_room",
  first_week: "every_job",
  practice: "every_job",
  how: "every_job",
  record: "every_job",
} as const satisfies Record<string, Power>;
export type Room = keyof typeof ROOMS;
export const roomsOf = (job: StaffJob, ticks: readonly Tick[]) =>
  (Object.keys(ROOMS) as Room[]).filter(room => may(job, ticks, ROOMS[room]));
/** The powers over Ruken's and the makers' money. Whoever has one still finds none of its rooms or presses while there is no provider. */
export const isMoney = (power: Power) => power.startsWith("money_");
export const roomAddress = (room: Room) => "/staff/" + room.replaceAll("_", "-");

/** What each tick adds. None gives the Owner room or the Staff room. */
const TICKS = {
  to_check: ["to_check"],
  /** A strike is given on the account it is for, so this opens accounts too. */
  safety: ["reports", "look_up"],
  help: ["look_up", "refund", "chats"],
  money: ["refund_yes", "money_see", "money_move"],
  record: ["record_all"],
  set_up: ["set_up"],
} as const satisfies Record<string, readonly Power[]>;
export type Tick = keyof typeof TICKS;
export const TICK_ROOMS = Object.keys(TICKS) as Tick[];
/** Whether a job already has everything a tick adds, so there is nothing to tick. */
export const inJob = (job: StaffJob, tick: Tick) => TICKS[tick].every(power => may(job, [], power));

/** The account a press is about: whether it is the presser's own, and its job when it is on staff. */
export type Subject = { own: boolean; job: StaffJob | null };

/** The powers that change nothing about the account they are used on, so a person may use them on their own. */
const ON_ONESELF: readonly Power[] = ["every_job", "look_up", "record_all"];

export function may(job: StaffJob, ticks: readonly Tick[], power: Power, on?: Subject): boolean {
  const jobs: readonly StaffJob[] = POWERS[power];
  if (!jobs.includes(job) && !ticks.some(tick => (TICKS[tick] as readonly Power[]).includes(power))) return false;
  if (on?.own) return ON_ONESELF.includes(power);
  // Nobody touches the Owner, and a Lead is the Owner's: `on` is also the job someone is about to be given.
  return power !== "staff_room" || (on?.job !== "owner" && (on?.job !== "lead" || job === "owner"));
}

/** The powers of whoever may look at held money. */
const LOOKS: readonly Power[] = ["money_hold", "money_move"];
/**
 * Whether some of this money is their own while someone else at work could look at it. Then they read nothing of who is behind it, and hold none of it. `can` is what
 * `atWork()` answered. Someone truly alone does both, and the record says that their hold was done alone.
 */
export const forOthers = (can: (power: Power) => string[], userId: string, people: readonly string[]) =>
  people.includes(userId) && LOOKS.some(power => can(power).some(one => !people.includes(one)));

/** The roles the features below staff read, as rows of `StaffAssignment`. A tick adds the one its room needs there. */
export function rolesOf(job: StaffJob, ticks: readonly Tick[] = []) {
  const roles = {
    owner: ["owner"],
    lead: ["head_curator", "moderator"],
    checker: ["curator"],
    help: ["support"],
    money: ["finance"],
    read_only: ["support"],
  } as const satisfies Record<StaffJob, readonly string[]>;
  const added = { to_check: "curator", safety: "moderator", help: "support", money: "finance" } as const;
  return [
    ...new Set([...roles[job], ...ticks.flatMap(tick => (tick in added ? [added[tick as keyof typeof added]] : []))]),
  ];
}
