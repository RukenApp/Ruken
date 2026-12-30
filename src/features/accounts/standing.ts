// Strikes and suspensions as rules, with no database: which step comes next, how long a suspension runs and when a
// strike fades. "A warning, 7 days off, 30 days off, then gone for good; they fade after 12 months" (owner, 2026-12-12).

/** The database's `StrikeReason`. */
export const STRIKE_REASONS = [
  "hateful",
  "sexual",
  "scam",
  "copied",
  "harassment",
  "child_safety",
  "fraud",
  "threats",
  "other",
] as const;
export type StrikeReason = (typeof STRIKE_REASONS)[number];
/** These skip the steps and go straight to gone for good, which takes a second person. No strike is given for one. */
const STRAIGHT: readonly StrikeReason[] = ["child_safety", "fraud", "threats"];
export const STEP_REASONS = STRIKE_REASONS.filter(reason => !STRAIGHT.includes(reason));

/** The reason a person is told. For harming a child they read what "something else" says, and nothing that shows it wasn't. */
export type SaidReason = Exclude<StrikeReason, "child_safety">;
export const saidReason = (reason: StrikeReason): SaidReason => (reason === "child_safety" ? "other" : reason);

export const STEPS = ["warning", "seven", "thirty", "forGood"] as const;
export type Step = (typeof STEPS)[number];
/** The days each step stops an account for. The last step has none: it takes a second person. */
export const DAYS_OFF = { warning: 0, seven: 7, thirty: 30 } as const satisfies Record<
  Exclude<Step, "forGood">,
  number
>;
/** How long staff can suspend someone for without a strike. */
export const SUSPEND_DAYS = [1, 7, 30] as const;

const DAY_MS = 86_400_000;
export const daysAfter = (at: Date, days: number) => new Date(at.getTime() + days * DAY_MS);
export function fadesAfter(givenAt: Date) {
  const fades = new Date(givenAt);
  fades.setUTCFullYear(fades.getUTCFullYear() + 1);
  return fades;
}

type StrikeDates = { fadesAt: Date; liftedAt: Date | null };
export const strikeState = ({ fadesAt, liftedAt }: StrikeDates, now: Date) =>
  liftedAt ? ("lifted" as const) : fadesAt <= now ? ("faded" as const) : ("counts" as const);

/** What the next strike does. Only the strikes that still count move it on. */
export function nextStep(strikes: readonly StrikeDates[], now: Date): Step {
  const counted = strikes.filter(strike => strikeState(strike, now) === "counts").length;
  return STEPS[Math.min(counted, STEPS.length - 1)]!;
}
