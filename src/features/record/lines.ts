// Builds each row the record writes. Nothing here can be changed or deleted later, so nothing personal may get in.
import type { Detail, NewAiCall, NewLine, NewNotice, NoticeKind } from "./ports.ts";

/** An email address, a phone number, or a date that could be a birth date. A digit inside an id is none of these. */
const PERSONAL = new RegExp([
  String.raw`[\w.+-]{1,64}@[\w-]+(?:\.[\w-]+)+`,
  String.raw`(?<![A-Za-z0-9])\d{4}-\d\d-\d\d(?!\d)`,
  String.raw`(?<![A-Za-z0-9])\d{1,2}[/.-]\d{1,2}[/.-]\d{4}(?!\d)`,
  String.raw`(?<![A-Za-z0-9])\+\d(?:[ ().-]{0,2}\d){6,}`,
  String.raw`(?<![A-Za-z0-9])\d(?:[ ().-]{0,2}\d){8,}(?![A-Za-z0-9])`,
].join("|"), "g");
const PERSONAL_NAME = /phone|mail|birth|adult|address|reporter/i;
const CODE = /^[a-z][a-z0-9_-]{0,63}$/;
const REASON = /^[a-z][a-z_]{1,31}$/;

/** What a person or the AI wrote, with any personal detail blotted out, so a line is always written and never holds one. */
const blot = (text: string | undefined) => text?.replace(PERSONAL, "•••");
const personal = (text: string) => blot(text) !== text;

function opaque(id: string | undefined) {
  if (id !== undefined && (!/^[\w-]{1,128}$/.test(id) || personal(id))) throw new Error("A subject is named by its id only");
  return id;
}

function checked(detail: Detail | undefined) {
  for (const [name, value] of Object.entries(detail ?? {})) {
    const fits = typeof value === "string" ? CODE.test(value) && !personal(value)
      // Ten digits or more could be a phone number.
      : typeof value === "number" ? Number.isFinite(value) && Math.abs(value) < 1e9
      : typeof value === "boolean";
    // The value stays out of the message, which reaches the logs.
    if (!fits || !/^[a-z]\w{0,31}$/i.test(name) || PERSONAL_NAME.test(name) || /\d{7}/.test(name))
      throw new Error("A line's detail holds only codes, ids, counts and yes or no");
  }
  return detail;
}

export function lineRow(line: NewLine) {
  const { at, actor, actorId, job, action, room, subjectKind, subjectId, why, doneAlone, aiCallId, detail } = line;
  return { at, actor, actorId, job, action, room, subjectKind, subjectId: opaque(subjectId), why: blot(why), doneAlone,
    aiCallId, detail: checked(detail) };
}

export function aiCallRow(call: NewAiCall) {
  const { at, port, adapter, purpose, costMicros, subjectKind, subjectId, answer } = call;
  const row = { at, port, adapter, purpose, costMicros, subjectKind, subjectId: opaque(subjectId), answer: blot(answer) };
  return call.port === "writer"
    ? { ...row, askedById: call.askedById, question: blot(call.question) }
    : { ...row, verdict: call.verdict, sure: call.sure };
}

const STUDIO: ReadonlySet<NoticeKind> = new Set<NoticeKind>(["message_report_left_up", "message_report_taken_down"]);

export function noticeRow(notice: NewNotice) {
  const { userId, kind, reason, at } = notice;
  if (reason !== undefined && !REASON.test(reason)) throw new Error("A notice's reason is a code");
  const studio = notice.kind === "appeal_changed" || notice.kind === "appeal_kept" ? notice.aboutGame : STUDIO.has(kind);
  return { userId, kind, reason, at, studio };
}
