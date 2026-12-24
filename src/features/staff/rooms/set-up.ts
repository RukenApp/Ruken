import { systemClock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { moneyOn } from "../../money/money.ts";
import { healthOf } from "../../shell/health.ts";
import { storePaymentsOf } from "../../store/store.ts";
import { isOffNow, isSwitch, keepSwitch, makeAsk, stillHere, SWITCHES, switchedOff } from "../repository.ts";
import { SECOND_YES } from "./asks.browser.ts";
import { KINDS, switchAsks } from "./asks.ts";
import { whyIn } from "./people.ts";
import { pressOf, tooMany } from "./record.ts";
import { OFF_CODES, type ServiceState, type SetUpView, type UpView } from "./set-up.browser.ts";
import type { Access, PressRun } from "./shell.ts";

export { switches } from "../repository.ts";

const { shell, secondYes, setUp } = pickStaffWords("en");
type Root = Pick<AppRoot, "askDatabase" | "ai" | "pictures" | "links" | "auth">;
const STATES = { off: "resting", fake: "practice", local: "rules", vendor: "working" } as const satisfies Record<string, ServiceState>;

/** How each part of Ruken is now. Only the database is asked. The rest say which kind of service answers, and never a key. */
export async function upNow({ askDatabase, ai, pictures, links }: Root): Promise<UpView> {
  const { body } = await healthOf(askDatabase), of = ({ name }: { name: keyof typeof STATES }) => STATES[name];
  return { checkedAt: systemClock.epochMs(), services: { site: "working", database: body.ok ? "working" : "down",
    decisions: of(ai.decisions), writer: of(ai.writer), pictures: pictures.name === "off" ? "unchecked" : of(pictures), links: of(links) } };
}

/** Whether a switch is here at all. Where nobody can be paid there are no payouts to turn off. */
const isHere = (name: string, root: Root) => name !== "payouts" || moneyOn(root);

export async function setUpRoom(access: Access, root: Root): Promise<SetUpView> {
  const off = await switchedOff(), asks = await switchAsks(access);
  return { up: await upNow(root), asks, sells: storePaymentsOf(root).name !== "off", solo: access.staff.solo, switches: SWITCHES.filter(name => isHere(name, root)).map(name => {
    const row = off.find(one => one.name === name);
    return { name, off: row ? { at: row.at, by: row.by, why: row.why } : null };
  }) };
}

/**
 * Turns one thing off for everyone, with a reason, or back on. New sign-ups, buying and payouts come back only when a second person says
 * yes, so that press asks, and nothing changes yet. The answer is the room as it is now, and why nothing changed when it didn't.
 */
export const pressSwitch: PressRun = async (access, { off, reason, why: typed, ...rest }, { params, locals }) => {
  const { staff } = access, name = params.name ?? "", code = OFF_CODES.find(one => one === reason), said = whyIn(typed);
  if (!isSwitch(name) || !isHere(name, locals.root)) return empty(404);
  const asks = off === false ? SECOND_YES.find(one => one === name) : undefined, writes = !!asks || off === true && code === "other";
  if (typeof off !== "boolean" || off !== !!code || !off && reason !== undefined || writes !== !!said || !writes && typed !== undefined || Object.keys(rest).length) return empty(400);
  const limited = await tooMany(access), by = { staff, press: pressOf(access) }, why = said ?? (code && setUp.reasons[code]);
  if (limited) return limited;
  const no = !asks ? await keepSwitch(by, name, off, why)
    : await makeAsk({ ...by, press: { ...by.press, why } }, { kind: asks, subject: { kind: "switch", id: name }, why: why!, room: KINDS[asks].room }, async tx => {
      if (!await isOffNow(tx, name)) throw new GameError(shell.fresh, 409);
      return {};
    }).catch((cause: unknown) => {
      if (cause instanceof GameError && cause.status === 409) return "changed" as const;
      throw cause;
    });
  if (no === "missing" || !await stillHere(staff)) return empty(404);
  const now = await setUpRoom(access, locals.root);
  return no ? Response.json({ says: no === "waiting" ? secondYes.already : shell.fresh, now }, { status: 409 }) : Response.json(now);
};
