import { chicagoDayOf, systemClock } from "../../../lib/clock.ts";
import type { RateLimitResult } from "../../../lib/server/rate-limit.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { namesOf, recordLines, type Press, type RecordLine, type RecordShow, type See } from "../../record/record.ts";
import { selvesOf } from "../../accounts/accounts.ts";
import { GameError } from "../../games/games.ts";
import { FIX_ASK, holdsNamed } from "../../money/money.ts";
import { empty, ownOf, type Decider, type Own, type Whose } from "../../actions/actions.ts";
import { forOthers, may, type Power } from "../jobs.ts";
import { howTitle } from "./how.ts";
import { codesFor, fileOf, LONGEST_SEARCH, MOST_SAVED, type RecordView, type RoomLine } from "../record-lines.ts";
import {
  aloneWith,
  atWork,
  called,
  facesInList,
  gamesOf,
  keepSaved,
  searchLimit,
  stillOnStaff,
} from "../repository.ts";
import { noStore, type Access, type PressRun } from "./shell.ts";

/** Taking a game down is one press at two addresses, so whoever holds the power of either could do it. */
export const TAKES_DOWN: readonly Power[] = ["to_check", "reports"];

/** Who pressed, for the line. */
const byline = ({ staff }: Pick<Access, "staff">): Press => ({
  actorId: staff.userId,
  job: staff.job,
  doneAlone: false,
});
/**
 * The same for a decision. The feature that decides marks it done alone when the case was the person's own. `powers` are the
 * ones that let someone else make this press.
 */
export const pressOf = (
  access: Pick<Access, "staff" | "power">,
  powers: readonly Power[] = [access.power],
): Decider => ({
  ...byline(access),
  still: tx => stillOnStaff(tx, access.staff),
  alone: (whose, tx) => aloneWith(powers, whose, tx),
});
/** Why a page has no buttons for this person, or null when they may decide. The press asks again. */
export async function ownFor(
  { staff, power }: Pick<Access, "staff" | "power">,
  whose: Whose,
  powers: readonly Power[] = [power],
): Promise<Own> {
  const own = ownOf(whose, await selvesOf(staff.userId));
  return own && (await aloneWith(powers, whose)) ? null : own;
}

/** The line about `Take it down` for someone who has the other buttons of a game. */
export const restOf = (down: Own) => down && (down === "yours" ? ("down_yours" as const) : ("down_reported" as const));

/** The answer when a limit is reached, or null while there is room. */
export const refusal = (limit: RateLimitResult) =>
  limit.allowed
    ? null
    : Response.json(
        { says: pickStaffWords("en").shell.limited },
        { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } },
      );
/** The answer to one press too many, or null while there is room. For the presses that carry no key, which would count them. */
export const tooMany = async ({ checks, userId }: Pick<Access, "checks" | "userId">) =>
  refusal(await checks.limit(userId));

const w = pickStaffWords("en");
const SHOWS: readonly RecordShow[] = ["presses", "ai", "look_ups", "sign_ins"];
const showOf = (name: unknown) => SHOWS.find(show => show === name);
const seesAll = ({ staff }: Access) => may(staff.job, staff.ticks, "record_all");
/** Whose lines this person may read. */
export const seeing = (access: Access): See =>
  may(access.staff.job, access.staff.ticks, "owner") ? "owner" : seesAll(access) ? "every" : { own: access.userId };

type Ask = { show?: RecordShow; search?: string };
/** Reads a page of the lines this person may see. Whose lines those are is part of the query. */
async function reader(access: Access, { show, search = "" }: Ask) {
  const see = seeing(access);
  // The record keeps codes and ids, so what was typed becomes those first.
  const { people, games } = search ? await called(search) : { people: [], games: [] };
  const any = search
    ? {
        ...codesFor(search, w),
        actors: people,
        subjects: [
          ...people.flatMap(id => [
            { kind: "account", id },
            { kind: "page", id },
          ]),
          ...games.map(id => ({ kind: "game", id })),
        ],
      }
    : undefined;
  return (cursor: string | null) => recordLines({ see, show, cursor, any });
}

/** Whose money each line about held money is about, how much it is, how many accounts brought it and which end was asked for, by the line's id. */
async function holdsIn(lines: RecordLine[]) {
  const about = lines.filter(({ subjectKind }) => subjectKind === "hold"),
    holds = await holdsNamed([...new Set(about.map(({ subjectId }) => subjectId!))]),
    name = await namesOf(holds.flatMap(({ studioUserId, source }) => [studioUserId, source ?? null]));
  // A line keeps the cents it moved, which are fewer than the hold's when some of it stayed held.
  return new Map(
    about.flatMap(({ id, subjectId, detail }) =>
      holds
        .filter(hold => hold.id === subjectId)
        .map(
          ({ studioUserId, source, cents, accounts, people }) =>
            [
              id,
              {
                name: name(studioUserId),
                people,
                held: {
                  ...(source && { source: name(source) }),
                  cents: Number(detail?.cents ?? cents),
                  accounts,
                  ...((detail?.end === "pay" || detail?.end === "fake") && { end: detail.end }),
                },
              },
            ] as const,
        ),
    ),
  );
}

/** The lines as this person's screen reads them, and a file of them. */
export async function roomLines(lines: RecordLine[], { userId }: Pick<Access, "userId">): Promise<RoomLine[]> {
  const games = await gamesOf(lines),
    holds = await holdsIn(lines),
    faces = await facesInList(
      lines.map(({ actorId }) => actorId),
      userId,
    ),
    can = lines.some(({ action }) => action === "hold.make") ? await atWork() : null;
  // The why of a hold is the note about who is behind it. Someone whose money it is reads that nowhere while somebody else can look, as in Held payouts.
  const isKept = ({ id, action }: RecordLine) =>
    action === "hold.make" && !!can && forOthers(can, userId, holds.get(id)?.people ?? []);
  // A fix of a maker's statement has the maker in its subject, behind `fix-`.
  const makers = new Map(
      lines.flatMap(({ id, subjectKind, subjectId }) =>
        subjectKind === FIX_ASK && subjectId?.startsWith("fix-") ? [[id, subjectId.slice(4)] as const] : [],
      ),
    ),
    nameOf = await namesOf([...makers.values()]);
  return lines
    .map(line => ({ ...line, why: isKept(line) ? null : line.why }))
    .map(
      ({
        id,
        at,
        actor,
        actorId,
        actorName,
        job,
        action,
        room,
        why,
        doneAlone,
        subjectKind,
        subjectId,
        subjectName,
        detail,
      }) =>
        ({
          id,
          at,
          actor,
          actorName,
          photo: faces(actorId),
          job,
          action,
          room,
          why,
          doneAlone,
          about: makers.has(id)
            ? { kind: "maker_fix", name: nameOf(makers.get(id)!) }
            : subjectKind && {
                kind: subjectKind,
                name:
                  subjectKind === "hold"
                    ? (holds.get(id)?.name ?? null)
                    : ["switch", "month", "payday"].includes(subjectKind)
                      ? subjectId
                      : (subjectName ?? games.get(subjectId!) ?? (subjectKind === "how" ? howTitle(subjectId!) : null)),
              },
          ...((action === "staff.look_over" || action === "ai.spot_check") && { agreed: detail?.agreed === true }),
          ...((action === "owner.away" || action === "owner.invite") && { agreed: detail?.on === true }),
          ...(room === "ai" && detail?.cents !== undefined && { cents: Number(detail.cents) }),
          ...holds.get(id)?.held,
          ...(action.startsWith("staff.") && { gave: detail?.tick ?? detail?.job }),
          reasons: reasonsIn(action, detail),
        }) as RoomLine,
    );
}

/** The codes picked as reasons. A game that went back has one for each part. */
function reasonsIn(action: string, detail: RecordLine["detail"]): RoomLine["reasons"] {
  if (action === "game.send_back")
    return Object.entries(detail ?? {}).map(([part, code]) => ({ part, code: String(code) }));
  if (action === "listing.send_back") return Object.keys(detail ?? {}).map(code => ({ code }));
  return typeof detail?.reason === "string" ? [{ code: detail.reason }] : [];
}

/** The room as it opens. `?show=` picks a filter, so another room can link to one. */
export async function recordRoom(access: Access, show: string | null): Promise<RecordView> {
  const ask = { show: showOf(show) },
    page = (await (await reader(access, ask))(null))!;
  return {
    all: seesAll(access),
    show: ask.show ?? null,
    today: chicagoDayOf(systemClock.epochMs()),
    lines: await roomLines(page.lines, access),
    next: page.next,
  };
}

/**
 * More lines, or the first ones for another filter or search. What was typed can be a person's name, so it comes in a
 * header: an address is kept in a browser's history and goes out with an error report.
 */
export async function recordMore(access: Access, { url, request }: { url: URL; request: Request }): Promise<Response> {
  let search: string;
  try {
    search = decodeURIComponent(request.headers.get("staff-search") ?? "").trim();
  } catch {
    return empty(400);
  }
  if (search.length > LONGEST_SEARCH || search.includes("\0")) return empty(400);
  if (search) {
    const limit = await searchLimit(access.userId);
    if (!limit.allowed)
      return new Response(null, {
        status: 429,
        headers: { ...noStore, "retry-after": String(limit.retryAfterSeconds) },
      });
  }
  const read = await reader(access, { show: showOf(url.searchParams.get("show")), search });
  const page = await read(url.searchParams.get("cursor"));
  return page
    ? Response.json({ lines: await roomLines(page.lines, access), next: page.next }, { headers: noStore })
    : empty(400);
}

const PAGES = MOST_SAVED / 50 + 5;
/**
 * Saves the lines on this person's screen: `count` of them, from the one called `first` to the one called `last`. They are read
 * again here, so a file can hold nothing the person may not see. Lines written since the screen was read are left out, and when
 * the lines between are no longer those the person sees, nothing is saved.
 */
export const saveRecord: PressRun = async (access, { show, search = "", first, last, count }) => {
  if (
    typeof first !== "string" ||
    typeof last !== "string" ||
    typeof search !== "string" ||
    search.length > LONGEST_SEARCH ||
    search.includes("\0") ||
    typeof count !== "number" ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > MOST_SAVED
  )
    return empty(400);
  const ask = { show: showOf(show), search: search.trim() };
  const limited = (await tooMany(access)) ?? (ask.search ? refusal(await searchLimit(access.userId)) : null);
  if (limited) return limited;
  const read = await reader(access, ask);
  const lines: RecordLine[] = [];
  for (let n = 0, cursor: string | null = null; n < PAGES && lines.length < count; n++) {
    const page: Awaited<ReturnType<typeof read>> = await read(cursor);
    const from = lines.length ? 0 : page!.lines.findIndex(({ id }) => id === first);
    if (from >= 0) lines.push(...page!.lines.slice(from));
    cursor = page!.next;
    if (!cursor) break;
  }
  if (lines[count - 1]?.id !== last) throw new GameError(w.record.moved, 409);
  const file = fileOf(await roomLines(lines.slice(0, count), access), w),
    at = new Date(systemClock.epochMs());
  // What was searched for can be a name, so the line says only that there was a search.
  const kept = await keepSaved(access.staff, {
    actor: "person",
    ...byline(access),
    at,
    action: "record.save",
    room: "record",
    detail: { lines: count, searched: !!ask.search, ...(ask.show && { show: ask.show }) },
  });
  if (!kept) return empty(404);
  return new Response(file, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${w.record.file(chicagoDayOf(at.getTime()))}"`,
    },
  });
};
