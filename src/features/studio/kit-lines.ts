import type { Closed, MyExtra } from "./extras.ts";
import type { MyAward } from "./awards.ts";

/** What goes in a game's page once, before its own script. */
export const KIT_LINE = '<script src="https://ruken.io/kit.js"></script>';

/** What a maker has set up for the kit to use. */
export interface KitSetUp {
  /** Null while no game may have an achievement, a stat or an event. */
  reports: { achievements: number; signals: number } | null;
  extras: number;
  /** Why no player sees the store. */ closed: Closed;
  /** One code of theirs for each call. A call without one shows an example. */
  codes: { [Call in "earn" | "buy" | "event" | "stat"]?: string };
}

/** What players have now goes first, then anything else that has a code. */
const codeOf = <Row extends { state: string; code: string | null }>(rows: Row[], out: Row["state"]) =>
  (rows.find(({ state }) => state === out) ?? rows.find(({ state, code }) => code && state !== "retired"))?.code ?? undefined;

/** `awards` and `signals` are null while no game may have them. */
export function kitSetUp({ awards, extras, signals, closed }: {
  awards: Pick<MyAward, "state" | "code">[] | null; extras: Pick<MyExtra, "state" | "code">[];
  signals: { kind: "stat" | "event"; code: string; stopped: boolean }[] | null; closed: Closed;
}): KitSetUp {
  const kept = (signals ?? []).filter(({ stopped }) => !stopped), first = (kind: "stat" | "event") => kept.find(one => one.kind === kind)?.code;
  return {
    reports: awards && { achievements: awards.filter(({ state }) => state === "live").length, signals: kept.length },
    extras: extras.filter(({ state }) => state === "in_store").length, closed,
    codes: { earn: codeOf(awards ?? [], "live"), buy: codeOf(extras, "in_store"), event: first("event"), stat: first("stat") },
  };
}

/** The lines of code each guide shows. `?.` keeps the game going when the kit didn't load. */
export const guideLines = ({ earn = "coin-keeper", buy = "frog-island", event = "level-3-done", stat = "best-time" }: KitSetUp["codes"]) => ({
  achievements: [["earn", `window.ruken?.earn("${earn}");`]],
  card: [["buy", `window.ruken?.buy("${buy}");`], ["owns", `window.ruken?.owns("${buy}")`]],
  events: [["event", `window.ruken?.event("${event}");`], ["stat", `window.ruken?.stat("${stat}", 4213);`]],
  pause: [["onpause", "window.ruken?.onpause(paused => {});"], ["onmute", "window.ruken?.onmute(muted => {});"]],
} as const);
export type Guide = keyof ReturnType<typeof guideLines>;
