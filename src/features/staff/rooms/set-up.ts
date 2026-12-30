import { systemClock } from "../../../lib/clock.ts";
import type { AppRoot } from "../../../lib/server/root.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { gate } from "../../creators/creators.ts";
import { GameError } from "../../games/games.ts";
import { helpChatOpen } from "../../helpchat/helpchat.ts";
import { moneyOn } from "../../money/money.ts";
import { shutOut } from "../../looks/looks.ts";
import { aiStops, LOOK_SWITCHES, looksOn, namesOf } from "../../record/record.ts";
import { healthOf } from "../../shell/health.ts";
import { storePaymentsOf } from "../../store/store.ts";
import { may } from "../jobs.ts";
import {
  firstPeriod,
  isOffNow,
  isSwitch,
  keepLook,
  keepSwitch,
  lookSwitches,
  makeAsk,
  stillHere,
  SWITCHES,
  switchedOff,
} from "../repository.ts";
import { SECOND_YES } from "./asks.browser.ts";
import { KINDS, switchAsks } from "./asks.ts";
import { whyIn } from "./people.ts";
import { pressOf, tooMany } from "./record.ts";
import { OFF_CODES, type LooksView, type ServiceState, type SetUpView, type UpView } from "./set-up.browser.ts";
import type { Access, PressRun } from "./shell.ts";

export { switches } from "../repository.ts";

const { shell, secondYes, setUp } = pickStaffWords("en");
type Root = Pick<AppRoot, "askDatabase" | "ai" | "pictures" | "links">;
type Room = Root & Pick<AppRoot, "looker" | "auth">;
const STATES = { off: "resting", fake: "practice", local: "rules", vendor: "working" } as const satisfies Record<
  string,
  ServiceState
>;

/** What looks at new posts. The free checker goes on alone while the full check rests, stopped itself or has no money left. `down`: the switch is on, and nothing does. */
async function checksUp({ looker }: Room, now: Date): Promise<ServiceState> {
  const { looks, rests } = await looksOn(looker);
  if (!looks) return "unchecked";
  if (await shutOut(looker, now)) return "down";
  return rests || (await aiStops(now)).stopOf("words") ? "free" : STATES[looker.name];
}
/** How each part of Ruken is now. Only the database is asked. The rest say which kind of service answers, and never a key. */
export async function upNow({ askDatabase, ai, pictures, links }: Root, looks: ServiceState): Promise<UpView> {
  const { body } = await healthOf(askDatabase),
    of = ({ name }: { name: keyof typeof STATES }) => STATES[name];
  return {
    checkedAt: systemClock.epochMs(),
    services: {
      site: "working",
      database: body.ok ? "working" : "down",
      decisions: of(ai.decisions),
      writer: of(ai.writer),
      pictures: pictures.name === "off" ? "unchecked" : of(pictures),
      links: of(links),
      looks,
    },
  };
}

/** Whether a switch is here at all. Where nobody can be paid there are no payouts to turn off, and where nobody can ask Ruken there is no helper. */
const isHere = (name: string, root: Room) =>
  name === "live_streams"
    ? gate(root, "streams")
    : name === "ai_help"
      ? helpChatOpen(root)
      : name !== "payouts" || moneyOn(root);

/** The switches for new posts, what each still waits for, and how the time before hiding goes. */
async function looksNow({ staff }: Access, { looker }: Room): Promise<LooksView> {
  const at = new Date(systemClock.epochMs()),
    rows = await lookSwitches(looker, at),
    nameOf = await namesOf(rows.flatMap(({ row }) => row?.byId ?? []));
  return {
    owner: may(staff.job, staff.ticks, "owner"),
    first: await firstPeriod(at),
    rows: rows.map(({ row, ...one }) => ({
      ...one,
      last: row && {
        at: row.at.toISOString(),
        by: row.byId === "system" ? setUp.looks.itself : nameOf(row.byId),
        why: row.why,
      },
    })),
  };
}

export async function setUpRoom(access: Access, root: Room): Promise<SetUpView> {
  const off = await switchedOff(),
    asks = await switchAsks(access);
  return {
    up: await upNow(root, await checksUp(root, new Date(systemClock.epochMs()))),
    asks,
    sells: storePaymentsOf(root).name !== "off",
    solo: access.staff.solo,
    looks: await looksNow(access, root),
    switches: SWITCHES.filter(name => isHere(name, root)).map(name => {
      const row = off.find(one => one.name === name);
      return { name, off: row ? { at: row.at, by: row.by, why: row.why } : null };
    }),
  };
}

/** What a press on a switch asks for, or null when it is none. Off takes a reason, which is typed for "Something else". On takes words only when it `writes`. */
function orderOf(
  { off, reason, why: typed, ...rest }: Record<string, unknown>,
  writes: boolean,
): { off: boolean; why?: string } | null {
  const code = OFF_CODES.find(one => one === reason),
    said = whyIn(typed),
    types = off === true ? code === "other" : writes;
  if (
    typeof off !== "boolean" ||
    off !== !!code ||
    (!off && reason !== undefined) ||
    types !== !!said ||
    (!types && typed !== undefined) ||
    Object.keys(rest).length
  )
    return null;
  return { off, why: said ?? (code && setUp.reasons[code]) };
}
/** The room as it is after a press, and why nothing changed when it didn't. */
async function roomAfter(access: Access, root: Room, no: "missing" | "changed" | "waiting" | null) {
  if (no === "missing" || !(await stillHere(access.staff))) return empty(404);
  const now = await setUpRoom(access, root);
  return no
    ? Response.json({ says: no === "waiting" ? secondYes.already : shell.fresh, now }, { status: 409 })
    : Response.json(now);
}

/**
 * Turns one thing off for everyone, with a reason, or back on. New sign-ups, buying and payouts come back only when a second person says
 * yes, so that press asks, and nothing changes yet.
 */
export const pressSwitch: PressRun = async (access, fields, { params, locals }) => {
  const { staff } = access,
    name = params.name ?? "";
  if (!isSwitch(name) || !isHere(name, locals.root)) return empty(404);
  const asks = fields.off === false ? SECOND_YES.find(one => one === name) : undefined,
    order = orderOf(fields, !!asks);
  if (!order) return empty(400);
  const { off, why } = order,
    limited = await tooMany(access),
    by = { staff, press: pressOf(access) };
  if (limited) return limited;
  const no = !asks
    ? await keepSwitch(by, name, off, why)
    : await makeAsk(
        { ...by, press: { ...by.press, why } },
        { kind: asks, subject: { kind: "switch", id: name }, why: why!, room: KINDS[asks].room },
        async tx => {
          if (!(await isOffNow(tx, name))) throw new GameError(shell.fresh, 409);
          return {};
        },
      ).catch((cause: unknown) => {
        if (cause instanceof GameError && cause.status === 409) return "changed" as const;
        throw cause;
      });
  return roomAfter(access, locals.root, no);
};

/** Turns one of the switches for new posts on or off. One that can't go on yet changes nothing, and the room says what it waits for. */
export const pressLook: PressRun = async (access, fields, { params, locals: { root } }) => {
  const name = LOOK_SWITCHES.find(one => one === params.name);
  if (!name) return empty(404);
  // Hiding can start sooner than planned, and then somebody says why.
  const order = orderOf(fields, name === "ai_look_hide" && fields.why !== undefined);
  if (!order) return empty(400);
  return (
    (await tooMany(access)) ??
    roomAfter(
      access,
      root,
      await keepLook({ staff: access.staff, press: pressOf(access) }, root.looker, name, order.off, order.why),
    )
  );
};
