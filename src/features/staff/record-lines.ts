import { listingReasons, reasonsFor, type Fix } from "../checks/checks.browser.ts";
import { csvCell, csvFile } from "../../lib/csv.ts";
import type { StaffWords } from "../../lib/words/staff/index.ts";
import { pickGetHelpWords } from "../../lib/words/gethelp/index.ts";
import { pickCreatorDeskWords } from "../../lib/words/creatordesk/index.ts";
import { pickMoneyDeskWords } from "../../lib/words/moneydesk/index.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { pickMoneyWords } from "../../lib/words/money/index.ts";
import { dayOf, dollars, monthOf, pageReasons } from "./views.ts";
import type { RecordLine, RecordShow } from "../record/record.browser.ts";
import { SECOND_YES } from "./rooms/asks.browser.ts";

// What a line of the record says. The screen and the saved file are both made here, so the file can hold nothing more.

/** A line as the server hands it out. It has names and codes, and no id but its own. */
export type RoomLine = Pick<
  RecordLine,
  "id" | "at" | "actor" | "actorName" | "job" | "action" | "room" | "why" | "doneAlone"
> & {
  /** `name` is the person or game, the game a post is on, a switch's key, a month as 2026-11, or a payday as 2026-12-15. It is null when that is gone. */
  about: { kind: string; name: string | null } | null;
  /** The photo of whoever pressed. */
  photo: string | null;
  /** The job or the tick a line about the team gave or took, as its code. */
  gave?: string;
  /** What was said about someone's call. False is also the Owner's coming back. */
  agreed?: boolean;
  /** The limit a line about the AI's limit set, or was about, or the money that a hold took. */
  cents?: number;
  /** How many accounts brought held money, or 0 for a whole share. */
  accounts?: number;
  /** Only for a creator's hold. Null when the studio is gone. */
  source?: string | null;
  /** Which end of a hold was asked for. */
  end?: "pay" | "fake";
  /** The codes picked as reasons, each with the part of a game it is about when it was sent back. */
  reasons: { code: string; part?: string }[];
};
export interface RecordView {
  /** Whether this person sees everyone's lines or their own. */
  all: boolean;
  show: RecordShow | null;
  /** The Chicago day it is, as 2026-12-22. */
  today: string;
  lines: RoomLine[];
  next: string | null;
}

/** The most lines one file holds. */
export const MOST_SAVED = 1000;
export const LONGEST_SEARCH = 80;

/**
 * The sentence for each action. The presses still to be built are here when one sentence fits them. The rest join when
 * their unit says what their line holds, and tests/features/staff/record-lines.test.ts fails until they do.
 */
export const DID = {
  "game.look": "played",
  "game.let_in": "gameIn",
  "game.send_back": "gameBack",
  "game.take_down": "tookDown",
  "game.store_off": "storeOff",
  "game.store_on": "storeOn",
  "game.move": "gameMoved",
  "listing.look": "played",
  "listing.accept": "gameIn",
  "listing.send_back": "gameBack",
  "report.game.leave_up": "leftUp",
  "report.game.take_down": "tookDown",
  "report.post.leave_up": "leftUp",
  "report.post.take_down": "tookDown",
  "report.post.open": "openedDown",
  "report.message.leave_up": "leftUp",
  "report.message.take_down": "tookDown",
  "report.page.leave_up": "leftUp",
  "report.page.take_down": "tookDown",
  "report.leave_up": "leftUp",
  "report.take_down": "tookDown",
  "report.put_back": "letShow",
  "streams.on": "letShow",
  "report.take": "took",
  "record.save": "file",
  sign_in: "signedIn",
  "sign_in.terminal": "typedCommand",
  "sign_in.sign_out": "signedOut",
  "sign_in.wrong_code": "wrongCode",
  "sign_in.locked": "locked",
  "sign_in.lost_phone": "lostPhone",
  "sign_in.set_up": "setUp",
  "sign_in.reset": "ownerReset",
  "account.open": "opened",
  "account.miss": "missed",
  "account.details": "looked",
  "account.whose": "askedWho",
  "account.note": "note",
  "account.strike": "strike",
  "account.hold": "suspended",
  "account.lift": "lifted",
  "account.ban": "gone",
  "ask.make": "asked",
  "ask.refuse": "saidNo",
  "ask.take_back": "tookBack",
  "appeal.change": "changedCall",
  "appeal.keep": "keptCall",
  "held.show": "letShow",
  "held.keep_out": "keptOut",
  "child_safety.lock": "lockedHarm",
  "child_safety.open": "caseOpened",
  "child_safety.show": "caseShown",
  "child_safety.report": "caseReported",
  "child_safety.not_harm": "caseWrong",
  "child_safety.clear": "caseCleared",
  "child_safety.look_change": "changedCall",
  "child_safety.look_keep": "keptCall",
  "ai.decide": "aiLooked",
  "post.hide": "aiHid",
  "held.keep_hidden": "keptHidden",
  "held.put_back": "putBack",
  "held.seen": "sawFlood",
  "held.care_write": "wroteCare",
  "held.care_leave": "leftCare",
  "ai.ask": "asksAi",
  "ai.spot_check": "agreedAi",
  "ai.limit": "limit",
  "ai.again": "startedAi",
  "ai.over": "aiOver",
  "ai.refused": "aiRefused",
  "ai.stopped": "aiStopped",
  "switch.off": "switchedOff",
  "switch.on": "switchedOn",
  "staff.add": "added",
  "staff.job": "job",
  "staff.reset": "reset",
  "staff.pause": "paused",
  "staff.let_back": "letIn",
  "staff.alone": "alone",
  "staff.end": "tookOff",
  "staff.tick": "ticked",
  "staff.untick": "unticked",
  "staff.put_back": "returned",
  "staff.look_over": "agreed",
  "practice.call": "practised",
  "how.edit": "page",
  "how.take": "tookChange",
  "how.leave": "leftChange",
  "refund.done": "refund",
  "refund.also": "refundToo",
  "refund.refused": "refundNo",
  "refund.ask": "asked",
  "owner.away": "away",
  "letter.answer": "answeredLetter",
  "owner.invite": "invited",
  "owner.let_in": "letAccountIn",
  "month.check": "monthChecked",
  "month.file": "savedBooks",
  "month.final": "monthClosed",
  "dispute.fight": "disputeFought",
  "dispute.give_back": "disputeGiven",
  "money.fix": "moneyFixed",
  "money.confirm": "walletAsked",
  "payday.approve": "paydayYes",
  "payday.stop": "paydayStopped",
  "payout.look": "payoutAsked",
  "payout.said": "payoutSaid",
  "hold.make": "moneyHeld",
  "hold.pay": "moneyLetGo",
  "hold.fake": "moneyFake",
  "question.answer": "moneyAnswered",
  "chat.take": "chatTaken",
  "chat.answer": "chatAnswered",
  "chat.hand": "chatHanded",
  "chat.close": "chatClosed",
  "chat.open_again": "chatOpened",
  "cash_out.approve": "cashedOut",
  "cash_out.stop": "cashOutStopped",
  "cash_out.way": "rukenWay",
  "cash_out.keep": "rukenKept",
} as const satisfies Record<string, keyof StaffWords["record"]["did"]>;
/** The other sentence of an action that can be a yes or a no. */
const DISAGREED: Partial<Record<string, keyof StaffWords["record"]["did"]>> = {
  "ai.spot_check": "disagreedAi",
  "staff.look_over": "disagreed",
  "owner.away": "home",
  "owner.invite": "inviteOff",
};
/** The sentence of an action that says something else when it was done in the money room. */
const IN_MONEY: Partial<Record<string, keyof StaffWords["record"]["did"]>> = { "account.whose": "askedPayer" };

type Asked = keyof StaffWords["record"]["asks"];
/**
 * The kind of ask a line in each room is about, as `KINDS` says. An ask in Set up is about a switch, whose name is its kind. A room for money has
 * more than one kind, so what it is about tells which. A fix has the same words in every line. Held money has two, and the line itself says which. `money_hold` is for one that doesn't.
 */
export const ASKED_IN: Readonly<Record<string, Asked>> = { safety: "ban", find: "refund", ai: "ai_limit" },
  ASKED_ABOUT: Readonly<Record<string, Asked>> = {
    month: "money_final",
    dispute: "money_give_back",
    payday: "money_payday",
    payout: "money_said",
    hold: "money_hold",
    cash_out: "money_cash_out",
    ruken_way: "money_way",
  };
const HOLD_ENDS = { pay: "money_hold_paid", fake: "money_hold_fake" } as const satisfies Record<string, Asked>;
const ASKS: readonly string[] = ["ask.make", "ask.refuse", "ask.take_back", "refund.ask"];
/** What a line about an ask says was asked for, or undefined for any other line. `about` is the person, or the amount of a limit. */
export function askedFor(
  {
    action,
    room,
    about: thing,
    end,
    source,
  }: Pick<RoomLine, "action" | "room" | "end" | "source"> & Partial<Pick<RoomLine, "about">>,
  about: string,
  w: StaffWords,
) {
  const kind = ASKS.includes(action)
    ? ((end && HOLD_ENDS[end]) ??
      own(ASKED_ABOUT, thing?.kind ?? "") ??
      own(ASKED_IN, room) ??
      SECOND_YES.find(name => thing?.kind === "switch" && thing.name === name))
    : undefined;
  if (kind === "money_hold_fake" && source !== undefined) return pickMoneyDeskWords(w.locale).hold.markFake(about);
  const asked = kind && w.record.asks[kind];
  return typeof asked === "function" ? asked(about) : asked;
}

const own = <T>(rows: Record<string, T>, key: string): T | undefined =>
  Object.hasOwn(rows, key) ? rows[key] : undefined;

/** Other words follow a reason, so it goes without its own full stop. */
const bare = (reason: string) => reason.replace(/[\s.,;:]+$/, "");

function reasonOf({ code, part }: RoomLine["reasons"][number], w: StaffWords, kind?: string) {
  const r = w.record;
  if (part) {
    const said = reasonsFor(part as Fix["part"]).find(reason => reason.code === code)?.staff,
      named = own(pickMakerWords(w.locale).checks.parts, part)?.[0];
    return said && named && r.onPart(bare(said), named);
  }
  if (kind === "extra" || kind === "achievement" || kind === "language" || kind === "edition")
    return listingReasons(kind).find(reason => reason.code === code)?.staff;
  // A page has the reasons members pick from, and a strike a list of its own. The same code can say something else about another thing.
  const first =
    kind === "page"
      ? pageReasons(w.locale)
      : kind === "account"
        ? w.standing.reasons
        : kind === "hold"
          ? pickMoneyWords(w.locale).held.reasons
          : {};
  return (
    own<string>(first, code) ??
    own(w.reasons, code) ??
    own(w.held.reasons, code) ??
    own(pickGetHelpWords(w.locale).report.reasons, code)
  );
}

/** What a line is about, by its name. A switch is named by its key, and a month by its number. */
function nameOf(about: RoomLine["about"], w: StaffWords): string | null {
  const name = about?.name ?? null;
  if (about?.kind === "switch") {
    const switches = {
      ...w.setUp.switches,
      ...w.setUp.looks.switches,
      live_streams: pickCreatorDeskWords(w.locale).switches.live_streams,
      payouts: pickMoneyDeskWords(w.locale).payouts,
    };
    return own<{ title: string }>(switches, name ?? "")?.title ?? null;
  }
  if (name && about?.kind === "month") return monthOf(name + "-15", w.locale);
  return name && about?.kind === "payday" ? dayOf(name, w.locale) : name;
}

/** What a line is about, as its sentence says it. A line with an amount is about the money. */
function subjectOf({ about, room, action, source, accounts }: RoomLine, amount: string | null, w: StaffWords) {
  const r = w.record,
    name = nameOf(about, w),
    creator = pickCreatorDeskWords(w.locale).record.about;
  if (about?.kind === "fan_clip") return creator.clip(name);
  if (about?.kind === "stream") return creator.stream(name);
  if (amount !== null && about?.kind === "hold") {
    const from = source ?? w.shell.left,
      heldFor =
        source === undefined ? name : `${name ?? w.shell.left} · ${pickMoneyDeskWords(w.locale).hold.source(from)}`;
    return r.heldOf(amount, heldFor ?? r.about.account(null), accounts ?? 0);
  }
  if (amount !== null) return action === "ai.limit" ? amount : r.limitOf(amount);
  if (!about) return room === "money" ? r.about.money(null) : "";
  return (own(r.about, about.kind) ?? r.about.other)(name);
}

/** The line's sentence. An action with none yet shows its own name, so no line is ever left out. */
function sentenceOf(line: RoomLine, who: string, subject: string, amount: string | null, w: StaffWords): string {
  const { action, room, about, agreed, source } = line,
    creator = pickCreatorDeskWords(w.locale).record;
  if (action === "streams.on") return creator.streamsOn(who, creator.about.streams(null));
  if (action === "hold.fake" && source !== undefined) return pickMoneyDeskWords(w.locale).hold.markedFake(who, subject);
  const did =
      (agreed === false && DISAGREED[action]) || (room === "money" && own(IN_MONEY, action)) || own(DID, action),
    sentence = did && w.record.did[did];
  if (!sentence) return who + " · " + action;
  if (typeof sentence === "string") return sentence;
  return sentence(who, askedFor(line, about ? subject : (amount ?? subject), w) ?? subject);
}

/** Everything one line says, in words. */
export function told(line: RoomLine, w: StaffWords) {
  const who = line.actor === "person" ? (line.actorName ?? w.shell.left) : w.shell[line.actor],
    amount = line.cents === undefined ? null : dollars(line.cents, w.locale),
    about = subjectOf(line, amount, w),
    said = sentenceOf(line, who, about, amount, w);
  const gave =
    line.gave && (own<{ name: string }>(w.ticks, line.gave) ?? own<{ name: string }>(w.jobs, line.gave))?.name;
  return {
    who,
    about,
    said: gave ? w.record.gave(said, gave) : said,
    job: line.job ? w.jobs[line.job].name : "",
    room: own(w.rooms, line.room) ?? line.room,
    why: [line.why ?? "", ...line.reasons.map(reason => reasonOf(reason, w, line.about?.kind) ?? reason.code)]
      .map(bare)
      .filter(Boolean)
      .join(", "),
    alone: line.doneAlone ? w.shell.alone : "",
  };
}

/** Text as a search compares it: small letters and single spaces, with one in front, so a match starts where a word does. */
const plain = (text: string) =>
  " " +
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** The kinds of action and the kinds of thing that typed words name, as a code (`take down`) or as a line says it (`took down`). */
export function codesFor(typed: string, w: StaffWords) {
  const { did, about } = w.record,
    words = plain(typed);
  // An @address is one member, and signs alone are no words.
  if (words === " " || typed.startsWith("@")) return { actions: [], kinds: [] };
  const says = (...texts: string[]) => texts.some(text => plain(text).includes(words));
  return {
    actions: Object.entries(DID)
      .filter(([code, key]) =>
        says(
          code,
          ...[key, DISAGREED[code], IN_MONEY[code]].flatMap(one => {
            const said = one && did[one];
            return !said ? [] : typeof said === "string" ? said : said("", "");
          }),
        ),
      )
      .map(([code]) => code),
    // Every person is an `account`, and only one who left is called so.
    kinds: Object.entries(about)
      .filter(([kind, name]) => kind !== "other" && says(kind, kind === "account" ? "" : name(null)))
      .map(([kind]) => kind),
  };
}

/** The lines as a file for a spreadsheet, with the words the screen has. */
export function fileOf(lines: RoomLine[], w: StaffWords) {
  const { columns } = w.record,
    names = Object.keys(columns) as (keyof typeof columns)[];
  const rows = lines.map(line => {
    const { said, ...rest } = told(line, w),
      row = { ...rest, at: line.at, action: said };
    return names.map(name => row[name]);
  });
  return csvFile([names.map(name => columns[name]), ...rows].map(row => row.map(csvCell)));
}
