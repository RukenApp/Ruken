// Builds each row the record writes. Nothing here can be changed or deleted later, so each row is checked first.
import type { Detail, NewAiCall, NewLine, NewNotice, NoticeKind } from "./ports.ts";

// What sits between the parts of a date or a phone number. \s has the non-breaking spaces, and \p{Pd} every dash.
const BETWEEN = String.raw`(?:\s?[\p{Pd}−./]\s?|\s)`;
const GAP = String.raw`[\s\p{Pd}−./()]{1,4}`;
const MONTH = "(?:0?[1-9]|1[0-2])",
  DAY = "(?:0?[1-9]|[12]\\d|3[01])",
  YEAR = "(?:19|20)\\d\\d";
const NAMED =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const NTH = "(?:st|nd|rd|th)?",
  COMMA = String.raw`[\s\p{Pd}−.,/]{1,3}`;
// Digits inside an id, an amount or a time of day start nothing.
const START = String.raw`(?<![\p{L}\d]|\d[.,:])`;

const EMAIL = String.raw`[\p{L}\d_.+-]{1,64}@[\p{L}\d-]+(?:\.[\p{L}\d-]+)+`;
const FULL_DATES = [
  String.raw`\b${NAMED}${COMMA}${DAY}${NTH}${COMMA}${YEAR}`,
  String.raw`(?<!\d)${DAY}${NTH}${COMMA}(?:of\s)?${NAMED}${COMMA}${YEAR}`,
  String.raw`(?<!\d)${YEAR}${COMMA}${NAMED}${COMMA}${DAY}`,
  String.raw`(?<!\d)${YEAR}${BETWEEN}${MONTH}${BETWEEN}${DAY}`,
  String.raw`(?<!\d)(?:${MONTH}${BETWEEN}${DAY}|${DAY}${BETWEEN}${MONTH})${BETWEEN}${YEAR}`,
  String.raw`${START}${YEAR}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])`,
];
// A dotted one needs two digits in each part: 10.2.15 is a version.
const SHORT_DATES = [
  String.raw`(?<!\d|\d[\p{Pd}−./])\d{1,2}\s?[\p{Pd}−/]\s?\d{1,2}\s?[\p{Pd}−/]\s?\d\d(?![\p{Pd}−./]?\d)`,
  String.raw`(?<!\d|\d[\p{Pd}−./])\d\d\.\d\d\.\d\d(?![\p{Pd}−./]?\d)`,
];
// Separate numbers are a phone number only when they are grouped like one, so most lists of counts or prices are left
// alone. A list of three-digit numbers could be either, so it is hidden.
const PHONES = [
  String.raw`\+(?:[\s(]{0,2}\d)(?:(?:${GAP})?\d){6,14}`,
  // One run, 312 555 0101, 612 345 678, or 98765 43210.
  String.raw`${START}(?:\d{9,}|\d{3}(?:${GAP})?\d{3}(?:${GAP})?\d{3,4}|\d{5}${GAP}\d{5})`,
  // A number that starts with 0, in any groups: 020 7946 0958, 06 12 34 56 78.
  String.raw`${START}0\d(?:(?:${GAP})?\d){7,12}`,
  // An area code in brackets, and a country's code with no plus: (11) 91234-5678, 44 20 7946 0958.
  String.raw`\(\d{2,4}\)(?:${GAP})?\d{3,5}(?:${GAP})?\d{4}`,
  String.raw`${START}[1-9]\d{0,2}${GAP}\d{1,4}${GAP}\d{3,4}(?:${GAP})?\d{4}`,
];
const PERSONAL = new RegExp(
  `${EMAIL}|(?<full>(?:${FULL_DATES.join("|")})(?!\\d))|(?<short>${SHORT_DATES.join("|")})|(?:${PHONES.join("|")})(?!\\d)`,
  "giu",
);

/** A date this near the line's own is about the case. An older one could be a birth date. */
const NEAR_YEARS = 2;
function isNear(full: string | undefined, short: string | undefined, at: Date) {
  const near = (year: number) => Math.abs(year - at.getUTCFullYear()) <= NEAR_YEARS;
  if (full) return near(Number(full.match(/\d{4}/)![0]));
  if (!short) return false;
  const [first, second, last] = short.match(/\d+/g)!.map(Number) as [number, number, number];
  // 05/06/26 could be 2005, so a short date is kept only when no way to read it is an old one.
  return near(2000 + last) && (near(2000 + first) || second > 12);
}

const PERSONAL_NAME = /phone|mail|birth|adult|address|reporter/i;
/** An id by its whole shape, with its version and variant in place. Its digits can look like a phone number or a date by chance. */
const UUID = /^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
const CODE = /^[a-z][a-z0-9_-]{0,63}$/;
const REASON = /^[a-z][a-z_]{1,31}$/;

/**
 * What a person or the AI wrote, with the common shapes of an email address, a phone number and a birth date blotted out.
 * What could be either is hidden. It knows shapes, not meaning: a name, a street or an unusual shape stays.
 */
export function blot(text: string, at: Date): string;
export function blot(text: string | undefined, at: Date): string | undefined;
export function blot(text: string | undefined, at: Date) {
  return text?.replace(PERSONAL, (found, ...rest) => {
    const { full, short } = rest.at(-1) as { full?: string; short?: string };
    return isNear(full, short, at) ? found : "•••";
  });
}
const personal = (text: string, at: Date) => blot(text, at) !== text;

function opaque(id: string | undefined, at: Date, kind?: string) {
  // The post's cuid2 and the number of the submitted upload, never a file name or a caption.
  if (kind === "fan_clip" && id && /^[a-z][a-z0-9]{23}\.[1-9]\d{0,8}$/.test(id)) return id;
  if (id !== undefined && !UUID.test(id) && (!/^[\w-]{1,128}$/.test(id) || personal(id, at)))
    throw new Error("A subject is named by its id only");
  return id;
}

function checked(detail: Detail | undefined, at: Date) {
  for (const [name, value] of Object.entries(detail ?? {})) {
    const fits =
      typeof value === "string"
        ? UUID.test(value) || (CODE.test(value) && !personal(value, at))
        : // Ten digits or more could be a phone number. Money is in cents, so an amount never needs them.
          typeof value === "number"
          ? Number.isFinite(value) && Math.abs(value) < 1e9
          : typeof value === "boolean";
    // The value stays out of the message, which reaches the logs.
    if (!fits || !/^[a-z]\w{0,31}$/i.test(name) || PERSONAL_NAME.test(name) || /\d{7}/.test(name))
      throw new Error("A line's detail holds only codes, ids, counts and yes or no");
  }
  return detail;
}

export function lineRow(line: NewLine) {
  const { at, actor, actorId, job, action, room, subjectKind, subjectId, why, doneAlone, aiCallId, detail } = line;
  return {
    at,
    actor,
    actorId,
    job,
    action,
    room,
    subjectKind,
    subjectId: opaque(subjectId, at, subjectKind),
    why: blot(why, at),
    doneAlone,
    aiCallId,
    detail: checked(detail, at),
  };
}

export function aiCallRow(call: NewAiCall) {
  const { at, port, adapter, purpose, costMicros, subjectKind, subjectId, answer } = call;
  const row = {
    at,
    port,
    adapter,
    purpose,
    costMicros,
    subjectKind,
    subjectId: opaque(subjectId, at, subjectKind),
    answer: blot(answer, at),
  };
  return call.port === "writer"
    ? { ...row, askedById: call.askedById, question: blot(call.question, at) }
    : { ...row, verdict: call.verdict, sure: call.sure };
}

const STUDIO: ReadonlySet<NoticeKind> = new Set<NoticeKind>(["message_report_left_up", "message_report_taken_down"]);

export function noticeRow(notice: NewNotice) {
  const { userId, kind, reason, at } = notice;
  if (reason !== undefined && !REASON.test(reason)) throw new Error("A notice's reason is a code");
  const studio =
    notice.kind === "appeal_changed" || notice.kind === "appeal_kept" ? notice.aboutGame : STUDIO.has(kind);
  return { userId, kind, reason, at, studio };
}
