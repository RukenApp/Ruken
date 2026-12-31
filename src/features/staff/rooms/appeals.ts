import type { RequestEvent } from "@sveltejs/kit";
import { systemClock } from "../../../lib/clock.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import {
  APPEAL_KINDS,
  APPEAL_LONGEST,
  appealLimit,
  APPEALS_BY_ID,
  empty,
  fieldsOf,
  LOOK_KINDS,
  noStore,
  type LookKind,
} from "../../actions/actions.ts";
import { ownsAs } from "../../accounts/accounts.ts";
import { ownsPaused } from "../../studios/studios.ts";
import { gate } from "../../creators/creators.ts";
import { GameError, keepOff } from "../../games/games.ts";
import { mayLockPosts } from "../../looks/looks.ts";
import { namesOf } from "../../record/record.ts";
import { may } from "../jobs.ts";
import {
  answerAppeal,
  appealState,
  appealsToAnswer,
  appealsWaiting,
  askAbout,
  lookSeat,
  openAppeals,
  takeSecondLook,
} from "../repository.ts";
import { LOOK_WHY_LONGEST, type LookRow, type LooksWaiting, type LookView } from "./appeals.browser.ts";
import { pressOf } from "./record.ts";
import type { Access, PressRun } from "./shell.ts";

const { shell: words } = pickStaffWords("en");
const typed = (value: unknown, longest: number) => {
  const text = typeof value === "string" ? value.trim() : "";
  return text && text.length <= longest && !text.includes("\0") ? text : null;
};

/** `as` says whose page it is about, for what has no id of its own: a studio's, or `me`. */
type Named = { kind?: unknown; id?: unknown; as?: unknown };

/**
 * Who asks and about what, or null for what isn't theirs to ask about. A suspended person asks about that and nothing else: its strike
 * goes with it. Nobody asks about a private message until the day staff can lock one: the same Privacy page says what an ask keeps and who reads it.
 */
function asking({ viewer, held, root }: App.Locals, { kind: named, id }: Named) {
  const kind = APPEAL_KINDS.find(one => one === named),
    userId = held?.userId ?? viewer?.userId;
  if (!userId || !kind || !!held !== (kind === "hold") || (kind === "message" && !mayLockPosts(root.looks)))
    return null;
  if (!APPEALS_BY_ID.includes(kind)) return id == null ? { userId, kind, thing: null } : null;
  if (kind === "fan_clip" && typeof id === "string" && /^[\w-]{1,64}\.[1-9]\d{0,8}$/.test(id))
    return gate(root, "peopleLook") && gate(root, "uploads") ? { userId, kind, thing: id } : null;
  return typeof id === "string" && /^[\w-]{1,64}$/.test(id) ? { userId, kind, thing: id } : null;
}

/** Where an ask stands, and who asks: the person, or a studio they own when the thing is its. Null for what isn't theirs. */
async function standing(locals: App.Locals, named: Named) {
  // A studio Ruken paused can't speak for itself, so its Owners ask for it. The ask is the studio's: one for all of them.
  if (named.kind === "hold" && locals.viewer && typeof named.id === "string") {
    const state = (await ownsPaused(locals.viewer.userId, named.id)) ? await appealState(named.id, "hold", null) : null;
    return state && { userId: named.id, kind: "hold" as const, thing: null, state };
  }
  const ask = asking(locals, named);
  if (!ask) return null;
  const theirs = locals.viewer ? ownsAs(locals.viewer) : [ask.userId],
    as = named.as ?? "me";
  // What has no id of its own is on the page they asked from, whichever studio they work in by now.
  for (const userId of ask.thing !== null ? theirs : as === "me" ? [ask.userId] : theirs.filter(id => id === as)) {
    const state = await appealState(userId, ask.kind, ask.thing);
    if (state) return { ...ask, userId, state };
  }
  return null;
}

/** Whether the person can ask about it, or already did. Anything they can't ask about is a plain 404, whatever the reason. */
export async function readAppeal({ locals, url }: Pick<RequestEvent, "locals" | "url">): Promise<Response> {
  const ask = await standing(locals, {
    kind: url.searchParams.get("kind"),
    id: url.searchParams.get("id"),
    as: url.searchParams.get("as"),
  });
  return ask ? Response.json({ state: ask.state }, { headers: noStore }) : empty(404);
}

/** Where a suspended person's ask about it stands, for the one page they see. */
export const appealOnHold = (userId: string) => appealState(userId, "hold", null);

/** Asks for a second look: once for each decision, and a few a day. A second ask hears where the first one stands. */
export async function askLookAgain({ locals, request }: Pick<RequestEvent, "locals" | "request">): Promise<Response> {
  if (!locals.viewer && !locals.held) return empty(401);
  const fields = await fieldsOf(request);
  if (fields instanceof Response) return fields;
  const ask = await standing(locals, fields);
  if (!ask) return empty(404);
  const { state } = ask;
  const why = typed(fields.words, APPEAL_LONGEST);
  if (!why) return empty(400);
  if (state !== "open") return Response.json({ state }, { status: 409, headers: noStore });
  const limit = await appealLimit(ask.userId);
  if (!limit.allowed)
    return new Response(null, { status: 429, headers: { ...noStore, "retry-after": String(limit.retryAfterSeconds) } });
  const no = await askAbout(ask.userId, ask.kind, ask.thing, why);
  return no === "missing"
    ? empty(404)
    : Response.json({ state: "asked" }, { status: no ? 409 : 200, headers: noStore });
}

/** The kinds this person could look at again. A suspension and a strike are for those who may lift one. */
function kindsFor({ staff }: Pick<Access, "staff">): readonly LookKind[] {
  const can = (power: "lift" | "reports") => may(staff.job, staff.ticks, power);
  return LOOK_KINDS.filter(kind => can(kind === "hold" || kind === "strike" ? "lift" : "reports"));
}
const reader = ({ staff, userId }: Access) => ({ id: userId, owner: may(staff.job, staff.ticks, "owner") });

/** How many asks wait for this person's job, and how many of those someone else answers, for the rooms that link to the list of them. */
export async function looksWaiting(access: Access): Promise<LooksWaiting> {
  const n = await appealsWaiting(kindsFor(access), reader(access));
  return { n, others: n && n - (await looksToAnswer(access)) };
}

/** How many of them this person can answer now, for their Desk. */
export const looksToAnswer = (access: Access) => appealsToAnswer(kindsFor(access), reader(access));

/** Every ask to look again that this person's job answers, the longest wait first. */
export async function lookAgainRoom(access: Access): Promise<LookView> {
  const asks = await openAppeals(kindsFor(access), reader(access));
  const name = await namesOf(asks.flatMap(({ userId, decision }) => [userId, ...decision.first]));
  const rows = await Promise.all(
    asks.map(async ({ id, kind, userId, words: says, askedAt, decision }): Promise<LookRow[]> => {
      const seat = await lookSeat(access.staff, decision);
      return seat
        ? [
            {
              id,
              kind,
              who: { id: userId, name: name(userId) },
              handle: decision.handle ?? null,
              ...(kind === "fan_clip" &&
                (decision.sentBack ? { sentBack: decision.sentBack } : { clip: decision.subject.subjectId })),
              says,
              at: askedAt.toISOString(),
              reason: decision.reason,
              note: decision.note,
              shown: decision.shown,
              wasOff: decision.wasOff,
              strike: decision.strike,
              first: { names: decision.first.map(name), at: decision.at.toISOString() },
              seat,
            },
          ]
        : [];
    }),
  );
  return { now: systemClock.epochMs(), rows: rows.flat() };
}

/** Changes the first call or keeps it. Whoever made it can't, unless nobody else could. */
export const answerLook: PressRun = async (access, fields, { params, locals }) => {
  if (!kindsFor(access).length) return empty(404);
  const { do: act } = fields,
    why = typed(fields.why, LOOK_WHY_LONGEST);
  if ((act !== "change" && act !== "keep") || !why || Object.keys(fields).length !== 2) return empty(400);
  const limit = await takeSecondLook(access.userId);
  if (!limit.allowed)
    return new Response(null, { status: 429, headers: { ...noStore, "retry-after": String(limit.retryAfterSeconds) } });
  const no = await answerAppeal(
    params.id ?? "",
    { staff: access.staff, press: pressOf(access) },
    { change: act === "change", why, phoneKey: locals.root.bans.phoneKey },
  );
  if (no === "missing") return empty(404);
  if (no) throw new GameError(words.changed, 409);
  // A game that is back can be opened again. The hourly job does it too.
  if (act === "change")
    await keepOff(locals.root.files).catch((error: unknown) =>
      console.error("game:off", error instanceof Error ? error.name : typeof error),
    );
  return Response.json({ changed: act === "change" });
};
