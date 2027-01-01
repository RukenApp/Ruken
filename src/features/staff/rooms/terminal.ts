import { createHash } from "node:crypto";
import { error, isHttpError, type RequestEvent } from "@sveltejs/kit";
import { pickGetHelpWords } from "../../../lib/words/gethelp/index.ts";
import { pickHelpDeskWords } from "../../../lib/words/helpdesk/index.ts";
import { pickWords } from "../../../lib/words/index.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { validHandle } from "../../accounts/accounts.ts";
import { slugProblem } from "../../games/games.ts";
import { partTitle, reasonsFor } from "../../checks/checks.ts";
import type { AiView } from "../finding.ts";
import type { Power } from "../jobs.ts";
import { pageDownReasons, pageReasons, postAddress, type PostKind } from "../views.ts";
import { chatRoom, chatsRoom, pressHelpChat } from "./chats.ts";
import { DECIDE_GAME_BYTES, decideGame, queue, review } from "./games.ts";
import {
  decideGameReports,
  decideHelp,
  decidePost,
  decideReportedPage,
  pageCase,
  report,
  reportedAnswer,
  reportedPost,
  reportList,
} from "./reports.ts";
import { staffLoad, staffPress, type Access, type PressRun } from "./shell.ts";

// What somebody on staff reads and decides from their terminal, each time with six numbers of its own (`once` in sign-in.ts). It is what the
// staff pages read and press, told in words. Money, harm to a child and who is on staff are on ruken.io/staff alone, so nothing here names them.

const w = pickStaffWords("en"),
  t = w.terminal,
  desk = pickHelpDeskWords("en"),
  { checks } = pickMakerWords("en"),
  about = pickWords("en").moderation.reasons;

/** A staff read or press that came with a key: the six numbers were right, and `locals.staff` is who typed them. */
export type Typed = Pick<RequestEvent, "locals" | "params" | "request" | "url">;
type Fields = Record<string, unknown>;
/** What a press did, in words, or an answer that changed nothing. */
export type Pressed = { says: string } | Response;

/** A short name for a case as it was read, to send back with a decision. The case is read again then, and one that reads otherwise isn't decided. */
const seenAs = (...version: unknown[]) =>
  createHash("sha256").update(JSON.stringify(version)).digest("hex").slice(0, 12);
const changed = () => error(409, t.changed);
const missing = () => error(404, t.missing);

/** The AI's advice in one line, or null when it said nothing. */
function adviceOf(view: AiView | null, would: "does" | "game", own: Record<string, string>) {
  if (!view || !("verdict" in view)) return null;
  const known: Record<string, string> = { ...w.reasons, ...own },
    saw = Object.hasOwn(known, view.saw) ? known[view.saw] : null;
  return [w.finding[would][view.state === "unsure" ? "unsure" : view.verdict], w.finding[view.state], saw]
    .filter(Boolean)
    .join(" · ");
}

/** Runs a press of the staff pages with other fields, as its page would send them. */
async function pressed(
  { locals, request, url }: Typed,
  power: Power,
  run: PressRun,
  fields: Fields,
  params: Record<string, string>,
  says: (body: Fields) => string,
): Promise<Pressed> {
  const headers = new Headers({ "content-type": "application/json", origin: url.origin }),
    key = request.headers.get("idempotency-key"),
    body = JSON.stringify(fields);
  if (key) headers.set("idempotency-key", key);
  headers.set("content-length", String(new TextEncoder().encode(body).length));
  const answer = await staffPress(
    { locals, params, request: new Request(url, { method: "POST", headers, body }) },
    power,
    run,
    DECIDE_GAME_BYTES,
  );
  return answer.ok ? { says: says(answer.status === 204 ? {} : ((await answer.json()) as Fields)) } : answer;
}

/** A list this person's job opens, or null for one it doesn't. */
async function ifTheirs<T>(event: Typed, power: Power, read: (access: Access) => Promise<T>) {
  try {
    return await staffLoad(event, power, read);
  } catch (cause) {
    if (isHttpError(cause, 404)) return null;
    throw cause;
  }
}

/** Everything that waits and this person may open. */
export async function typedList(event: Typed) {
  const games = await ifTheirs(event, "to_check", queue),
    reports = await ifTheirs(event, "reports", access => reportList(access, event.locals.root));
  const chats = await ifTheirs(event, "chats", async access => [
    ...(await chatsRoom(access, "mine")).rows,
    ...(await chatsRoom(access, "nobody")).rows,
  ]);
  return {
    games: games && games.waiting.map(({ game, name, maker, kind, since }) => ({ game, name, maker, kind, since })),
    // An extra, an achievement and a version need their pictures or a try, so they are only counted.
    listings: games?.listings.length ?? 0,
    reports:
      reports &&
      reports.rows.map(({ kind, id, title, about, count, since, own }) => ({
        kind: kind === "maker" || kind === "player" ? "message" : kind,
        id,
        what: w.queue.kinds[kind],
        title: typeof title === "string" ? title : w.stars(title.stars),
        about,
        count,
        since,
        own: own && w.own[own],
      })),
    clips: reports?.creators?.length ?? 0,
    chats: chats && chats.map(({ id, name, why, says, since }) => ({ id, name, why: desk.why[why], says, since })),
  };
}

const gameSeen = ({ version }: { version: string }) => seenAs("game", version);
/** One game that waits for a check. */
export async function typedGame(event: Typed) {
  const view = await staffLoad(event, "to_check", access => review(access, event.locals.root));
  const {
    slug,
    name,
    maker,
    admitted,
    rows,
    changes,
    findings = [],
    outside = [],
    updates,
    clips,
    pictures,
    files,
    size,
    sites,
    waiting,
    asked,
    own,
    rest,
    decision,
  } = view;
  return {
    game: slug,
    name,
    maker,
    admitted,
    waiting,
    changes,
    findings,
    outside,
    size,
    sites,
    at: "/staff/games/" + slug,
    answers: rows
      .filter(({ value, before }) => value || before)
      .map(({ title, value, before }) => ({ title, value: value || "–", before })),
    updates: updates.map(({ title, body }) => ({ title, body })),
    clips: clips.length,
    pictures: pictures.length,
    files: files.length,
    asked: asked && asked.words,
    ai: adviceOf(view.ai, "game", Object.fromEntries(reasonsFor("files").map(({ code, staff }) => [code, staff]))),
    why: own
      ? w.own[own]
      : rest && rest !== "down_reported" && rest !== "down_yours"
        ? w.rest[rest]
        : !waiting
          ? decision?.day
            ? t.decided(decision.day)
            : t.nothingWaits
          : null,
    parts: waiting
      ? view.parts.map(part => ({
          part,
          title: part === "name" ? checks.parts.name[0] : partTitle(part, name),
          reasons: reasonsFor(part).map(({ code, staff, asks }) => ({ code, says: staff, asks })),
        }))
      : [],
    seen: gameSeen(view),
  };
}
/** Lets it in or sends it back. Taking one down is for its reports, or its page. */
export async function decideTypedGame(event: Typed, { do: what, seen, parts }: Fields): Promise<Pressed> {
  if (what !== "accept" && what !== "send-back") return error(400, t.unread);
  const view = await staffLoad(event, "to_check", access => review(access, event.locals.root));
  if (seen !== gameSeen(view)) return changed();
  return pressed(
    event,
    "to_check",
    decideGame,
    { do: what, version: view.version, ...(what === "send-back" && { parts }) },
    { slug: view.slug },
    ({ says }) => String(says),
  );
}

const listed = (reasons: Record<string, string>) => Object.entries(reasons).map(([code, says]) => ({ code, says }));
const toldBy = (rows: { reason: string; note: string | null }[], reasons: Record<string, string>) =>
  rows.map(({ reason, note }) => ({ says: reasons[reason] ?? reason, note }));
type Decide = (event: Typed, fields: { down: boolean; reason?: unknown; why?: unknown }) => Promise<Pressed>;
/** One reported thing, as every kind of it is told, and how a decision on it goes. */
interface Case {
  title: string;
  by: string | null;
  words: string[];
  before?: string[];
  pictures: boolean;
  down: boolean;
  ai: string | null;
  /** Why someone else decides, or why someone else takes it down, when this person may still leave it up. */
  own: string | null;
  rest?: string | null;
  reports: { says: string; note: string | null }[];
  /** Why it can be taken down. Empty for a game, whose maker reads what staff write. */
  reasons: { code: string; says: string }[];
  at: string;
  seen: string;
  decide: Decide;
}
const calls = (down: boolean) => (down ? w.removed : w.left);

async function gameCase(event: Typed, slug: string): Promise<Case> {
  if (slugProblem(slug)) return missing();
  const at = { ...event, params: { slug } },
    view = await staffLoad(at, "reports", access => report(access, event.locals.root));
  return {
    title: view.name,
    by: view.maker,
    words: [view.oneLine, view.about].filter(line => line !== null),
    pictures: !!(view.clips.length || view.pictures.length),
    down: view.state === "taken_down",
    own: view.own && w.own[view.own],
    rest: view.rest && w.rest[view.rest],
    ai: adviceOf(view.ai, "does", about),
    reports: toldBy(view.reports, about),
    reasons: [],
    at: "/staff/reports/" + slug,
    seen: seenAs("report", view.version),
    decide: (event, { down, why }) =>
      pressed(
        event,
        "reports",
        decideGameReports,
        { version: view.version, do: down ? "take-down" : "leave-up", ...(down && { reason: why }) },
        { slug },
        ({ says }) => String(says),
      ),
  };
}
async function onPage(event: Typed, handle: string): Promise<Case> {
  if (!validHandle(handle)) return missing();
  const view = await staffLoad(event, "reports", access => pageCase(access, handle)),
    reasons = pageReasons("en");
  return {
    title: `${view.name} (@${view.handle})`,
    by: null,
    words: [view.oneLine, ...view.links.map(({ title, url }) => title + " · " + url)].filter(Boolean),
    pictures: !!(view.photo || view.banner),
    down: view.takenDown,
    own: view.own && w.own[view.own],
    ai: adviceOf(view.ai, "does", reasons),
    reports: toldBy(view.reports, reasons),
    reasons: listed(pageDownReasons("en")),
    at: "/staff/reports/page/" + handle,
    seen: seenAs("page", view.version),
    decide: (event, { down, reason, why }) =>
      pressed(
        event,
        "reports",
        decideReportedPage,
        {
          version: view.version,
          do: down ? "take-down" : "leave-up",
          ...(down && { reason }),
          ...(why !== undefined && { why }),
        },
        { handle },
        () => calls(down),
      ),
  };
}
async function onPost(event: Typed, kind: PostKind, id: string): Promise<Case> {
  const view = await staffLoad(event, "reports", access => reportedPost(access, kind, id));
  if ("gone" in view) return error(404, t.gone);
  const words = [view.title, view.stars ? w.stars(view.stars) : null, view.words].filter(
    line => typeof line === "string",
  );
  return {
    title: view.game.name,
    by: view.writer,
    words,
    pictures: false,
    down: !!view.down,
    own: view.own && w.own[view.own],
    ai: adviceOf(view.ai ?? view.went, "does", {}),
    reports: toldBy(view.reports, w.reasons),
    reasons: listed(w.reasons),
    at: postAddress({ kind, id }),
    seen: seenAs(kind, id, view.version, view.reports),
    decide: (event, { down, reason }) =>
      pressed(
        event,
        "reports",
        decidePost,
        { action: down ? "take-down" : "leave-up", version: view.version, ...(down && { reason }) },
        { kind, id },
        () => calls(down),
      ),
  };
}
async function onMessage(event: Typed, id: string): Promise<Case> {
  const view = await staffLoad(event, "reports", access => reportedAnswer(access, id)),
    { reasons } = pickGetHelpWords("en").report;
  const told = Object.entries(view.reasons).filter(([, count]) => count);
  return {
    title: view.game.name,
    by: view.by,
    words: [view.message.words],
    before: view.before.flatMap(({ words }) => (words === null ? [] : [words])),
    pictures: false,
    down: false,
    own: view.own && w.own[view.own],
    ai: adviceOf(view.ai, "does", reasons),
    reports: [
      ...told.map(([reason, count]) => ({
        says: `${reasons[reason as keyof typeof reasons]} · ${w.count(count)}`,
        note: null,
      })),
      ...view.notes.map(note => ({ says: w.notes, note })),
    ],
    reasons: listed(reasons),
    at: postAddress({ kind: "message", id }),
    seen: seenAs("message", id, told, view.notes),
    decide: (event, { down, reason }) =>
      pressed(
        event,
        "reports",
        decideHelp,
        down ? { decision: "take_down", reason } : { decision: "leave" },
        { message: id },
        () => calls(down),
      ),
  };
}
/** The case a kind and an id name. A game goes by its address, and a page by its name. */
function caseOf(event: Typed): Promise<Case> {
  const { kind = "", thing = "" } = event.params;
  if (kind === "game") return gameCase(event, thing);
  if (kind === "page") return onPage(event, thing);
  if (!/^[a-z][a-z0-9]{23}$/.test(thing)) return missing();
  return kind === "message"
    ? onMessage(event, thing)
    : kind === "review" || kind === "answer" || kind === "talk" || kind === "reply"
      ? onPost(event, kind, thing)
      : missing();
}

export async function typedReport(event: Typed) {
  // How it is decided is a function, which JSON leaves out.
  return { kind: event.params.kind, id: event.params.thing, ...(await caseOf(event)) };
}
/** Leaves it up or takes it down. */
export async function decideTypedReport(event: Typed, { do: what, seen, reason, why }: Fields): Promise<Pressed> {
  if (what !== "leave-up" && what !== "take-down") return error(400, t.unread);
  const view = await caseOf(event),
    down = what === "take-down";
  if (seen !== view.seen) return changed();
  const no = view.own ?? (down ? view.rest : null);
  if (no) return error(403, no);
  if (down && view.reasons.length && !view.reasons.some(({ code }) => code === reason)) return error(400, t.reason);
  return view.decide(event, { down, reason, why });
}

/** Chats about somebody in danger or too young for Ruken, about the law and about money are answered on their page, which says what to do first. */
const THERE = ["danger", "young", "legal", "money"];
const { reasons: reportReasons } = pickGetHelpWords("en").report;
const thereFor = (why: string) =>
  [Object.entries(desk.careful).find(([about]) => about === why)?.[1], t.there].filter(Boolean).join(" ");
const chatOf = (event: Typed) =>
  staffLoad(event, "chats", access => chatRoom(access, event.params.chat ?? "", event.locals.root));
/** Of every message, and of what somebody reported in one since. */
const chatSeen = ({ id, messages }: Awaited<ReturnType<typeof chatOf>>) =>
  seenAs(
    "chat",
    id,
    messages.map(({ id, reported }) => [id, reported]),
  );
/** One question to Ruken that a person has to answer. */
export async function typedChat(event: Typed) {
  const view = await chatOf(event),
    { id, name, why, state, taker, gist, draft, messages, own } = view;
  return {
    id,
    name,
    why: desk.why[why],
    over: state === "fixed" || state === "closed" ? desk[state] : null,
    taker: taker && taker !== "you" ? desk.other(taker.name) : null,
    gist,
    draft,
    at: "/staff/help/" + id,
    own: own ? desk.own[own] : THERE.includes(why) ? thereFor(why) : null,
    messages: messages.map(({ from, name, words, reported }) => ({
      from: from === "member" ? desk.person(name) : from === "helper" ? desk.helper : desk.staff(name),
      words,
      reported: reported && desk.reported(reportReasons[reported.reason]) + (reported.note ? ": " + reported.note : ""),
    })),
    seen: chatSeen(view),
  };
}
/** Answers it, or closes it without an answer. */
export async function pressTypedChat(event: Typed, { do: what, seen, words }: Fields): Promise<Pressed> {
  if (what !== "answer" && what !== "close") return error(400, t.unread);
  const view = await chatOf(event);
  if (!view.own && THERE.includes(view.why)) return error(403, thereFor(view.why));
  if (seen !== chatSeen(view)) return changed();
  return pressed(
    event,
    "chats",
    pressHelpChat,
    { do: what, seen: view.messages.at(-1)?.id ?? "", ...(what === "answer" && { words }) },
    { chat: view.id },
    () => (what === "answer" ? t.answered : t.closed),
  );
}
