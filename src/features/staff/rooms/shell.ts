import { error, type RequestEvent } from "@sveltejs/kit";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { empty, fieldsOf } from "../../actions/actions.ts";
import { createChecks } from "../../checks/checks.ts";
import { facesOf } from "../../accounts/accounts.ts";
import { safetyRows } from "../../childsafety/childsafety.ts";
import { systemClock } from "../../../lib/clock.ts";
import { GameError, slugProblem } from "../../games/games.ts";
import { gate } from "../../creators/creators.ts";
import { helpChatOpen } from "../../helpchat/helpchat.ts";
import { moneyOn } from "../../money/money.ts";
import { isMoney, may, roomAddress, ROOMS, roomsOf, type Power, type Room, type Subject } from "../jobs.ts";
import type { Shell } from "./shell.browser.ts";
import { isStaffAccount, STAFF_HEADERS } from "./sign-in.ts";

const words = pickMakerWords("en").checks;
export const noStore = { "cache-control": STAFF_HEADERS["cache-control"] };
const missing = () => new GameError(words.missing, 404);

type Event = Pick<RequestEvent, "locals" | "params">;
type PressEvent = Event & Pick<RequestEvent, "request">;
/** What a staff read or press is handed once its power is checked. */
export type Access = ReturnType<typeof access>;

function access({ locals, params }: Event, power: Power) {
  const { staff, viewer } = locals;
  if (!staff || !viewer || !may(staff.job, staff.ticks, power)) throw missing();
  // Nobody pays on Ruken yet where this is, or can ask it anything, so there is no such address.
  const open = (power: Power) =>
    power === "chats" ? helpChatOpen(locals.root) : !isMoney(power) || moneyOn(locals.root);
  if (!open(power)) throw missing();
  const { slug } = params;
  if (slug !== undefined && slugProblem(slug)) throw missing();
  return {
    staff,
    viewer,
    power,
    open,
    pool: isMoney(power) && gate(locals.root, "pool"),
    userId: staff.userId,
    slug: slug ?? "",
    checks: createChecks(locals.root),
    ai: locals.root.ai,
    pictures: locals.root.pictures,
    translator: locals.root.translator,
    looker: locals.root.looker,
    looks: locals.root.looks,
    inviteOnly: locals.root.inviteOnly,
    adultsOnly: locals.root.adultsOnly,
    /** Stops here unless this person also has `power`, over the account the press is about when it has one. */
    needs(power: Power, on?: Subject) {
      if (!open(power) || !may(staff.job, staff.ticks, power, on)) throw missing();
    },
  };
}

/** Reads for a staff page, for someone whose job or tick has the power. Anyone else gets what a missing address gives. */
export async function staffLoad<T>(event: Event, power: Power, read: (access: Access) => T | Promise<T>): Promise<T> {
  try {
    return await read(access(event, power));
  } catch (cause) {
    if (cause instanceof GameError) error(cause.status, cause.message);
    throw cause;
  }
}

export type PressRun = (access: Access, fields: Record<string, unknown>, event: PressEvent) => Promise<Response>;

/**
 * Runs a staff press: a live staff session, then the power, then a JSON body of at most 8,192 bytes, or `maxBytes` for a
 * form that can hold more. The handler checks the Origin before it calls this. `run` holds the version, the limit and the
 * one transaction.
 */
export async function staffPress(event: PressEvent, power: Power, run: PressRun, maxBytes?: number): Promise<Response> {
  const { staff, viewer } = event.locals;
  const answer = async () => {
    if (!staff) return empty(viewer && (await isStaffAccount(viewer.userId)) ? 401 : 404);
    try {
      const here = access(event, power);
      const fields = await fieldsOf(event.request, maxBytes);
      return fields instanceof Response ? fields : await run(here, fields, event);
    } catch (cause) {
      if (!(cause instanceof GameError)) throw cause;
      return cause.status === 404 ? empty(404) : Response.json({ says: cause.message }, { status: cause.status });
    }
  };
  const response = await answer();
  response.headers.set("cache-control", noStore["cache-control"]);
  return response;
}

/** The frame round every staff page. `pages` are the staff addresses there are, so a room shows once it has a page. */
export const shellOf =
  (pages: readonly string[]) =>
  async ({ staff, viewer, open }: Access): Promise<Shell> => {
    const waiting = may(staff.job, staff.ticks, ROOMS.child_safety) ? await safetyRows().waiting() : null;
    const first = (id: Room) => Number(!!waiting && id === "child_safety");
    return {
      name: viewer.name,
      photo: (await facesOf([staff.userId]))(staff.userId),
      job: staff.job,
      firstWeek: staff.firstWeek,
      ticked: !!staff.ticks.length,
      unreported: waiting && { ...waiting, now: systemClock.epochMs() },
      // A first week is over once they work alone. Its addresses still open, for a page that was kept.
      rooms: roomsOf(staff.job, staff.ticks)
        .filter(id => staff.firstWeek || (id !== "first_week" && id !== "practice"))
        .map(id => ({ id, href: roomAddress(id) }))
        .filter(({ id, href }) => pages.includes(href) && open(ROOMS[id]))
        .sort((a, b) => first(b.id) - first(a.id)),
    };
  };
