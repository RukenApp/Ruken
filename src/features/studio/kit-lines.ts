import type { Closed, MyExtra } from "./extras.ts";
import type { MyAward } from "./awards.ts";

/** What goes in a game's page once, before its own script. */
export const KIT_LINE = '<script src="https://ruken.io/kit.js"></script>';

const EXAMPLES = { earn: "coin-keeper", buy: "frog-island", event: "level-3-done", stat: "best-time" };

/** What a maker has set up for the kit to use. */
export interface KitSetUp {
  /** How many players can earn, or null while no game may have one. */ achievements: number | null;
  /** How many stats and events a game reports, or null while there are none to list. The page then has no row for them. */ signals: number | null;
  extras: number;
  /** Why no player sees the store. */ closed: Closed;
  /** One code of theirs for each call. A call without one shows an example, and says so. */
  codes: { [Call in keyof typeof EXAMPLES]?: string };
}

/** What players have now goes first, then anything else whose code can't change any more. */
const codeOf = <Row extends { state: string; code: string | null; codeFixed: boolean }>(rows: Row[], out: Row["state"]) =>
  (rows.find(({ state }) => state === out) ?? rows.find(({ state, codeFixed }) => codeFixed && state !== "retired"))?.code ?? undefined;

/** `awards` and `signals` are null while there are none to show. */
export function kitSetUp({ awards, extras, signals, closed }: {
  awards: Pick<MyAward, "state" | "code" | "codeFixed">[] | null; extras: Pick<MyExtra, "state" | "code" | "codeFixed">[];
  signals: { kind: "stat" | "event"; code: string; stopped: boolean }[] | null; closed: Closed;
}): KitSetUp {
  const kept = (signals ?? []).filter(({ stopped }) => !stopped), first = (kind: "stat" | "event") => kept.find(one => one.kind === kind)?.code;
  return {
    achievements: awards && awards.filter(({ state }) => state === "live").length, signals: signals && kept.length,
    extras: extras.filter(({ state }) => state === "in_store").length, closed,
    codes: { earn: codeOf(awards ?? [], "live"), buy: codeOf(extras, "in_store"), event: first("event"), stat: first("stat") },
  };
}

/** The lines of code each guide shows. `?.` keeps the game going when the kit didn't load. */
export const guideLines = ({ earn = EXAMPLES.earn, buy = EXAMPLES.buy, event = EXAMPLES.event, stat = EXAMPLES.stat }: KitSetUp["codes"]) => ({
  achievements: [["earn", `window.ruken?.earn("${earn}");`]],
  card: [["buy", `window.ruken?.buy("${buy}");`], ["owns", `window.ruken?.owns("${buy}")`]],
  events: [["event", `window.ruken?.event("${event}");`], ["stat", `window.ruken?.stat("${stat}", 4213);`]],
  pause: [["onpause", "window.ruken?.onpause(paused => { /* stop your game, or let it go on */ });"], ["onmute", "window.ruken?.onmute(muted => { /* turn your sound off, or on again */ });"]],
} as const);
export type Guide = keyof ReturnType<typeof guideLines>;

const USES: Record<Guide, (keyof typeof EXAMPLES)[]> = { achievements: ["earn"], card: ["buy"], events: ["event", "stat"], pause: [] };
/** The codes in a guide that are examples, because the maker has none of their own to show. */
export const examplesIn = (guide: Guide, codes: KitSetUp["codes"]) => USES[guide].filter(call => !codes[call]).map(call => EXAMPLES[call]);
