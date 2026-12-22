import { expect, it } from "bun:test";
import { aiCallRow, lineRow, noticeRow } from "../../../src/features/record/lines.ts";
import type { Detail, NewLine, NewNotice, NoticeKind, Press } from "../../../src/features/record/ports.ts";

const at = new Date("2026-12-22T12:00:00Z");
const press: Press = { actorId: "tz4a98xxat96iws9zmbrgj3a", job: "checker", why: "A copied page", doneAlone: true };
const id = "ck12345678901234567890ab";
const line: NewLine = { actor: "person", ...press, at, action: "report.page.take_down", room: "reports", subjectKind: "page", subjectId: id };

/** What a line never holds (section 3.1). */
const personal = {
  "a phone number": ["+13125550101", "+1 (312) 555-0101", "312-555-0101", "3125550101", "+44 20 7946 0958"],
  "an email": ["mia@example.test", "mia.lee+1@mail.example.test"],
  "a birth date": ["2010-05-05", "2010-05-05T00:00:00.000Z", "05/05/2010", "5.5.2010"],
};
const shapes = Object.entries(personal).flatMap(([what, values]) => values.map(value => [what, value] as const));

it("builds a press with who, the job held, the subject and why", () => {
  expect(lineRow({ ...line, detail: { step: 2, days: 7, reason: "copied", first: false, holdId: id } })).toEqual({
    at, actor: "person", actorId: press.actorId, job: "checker", action: "report.page.take_down", room: "reports",
    subjectKind: "page", subjectId: id, why: "A copied page", doneAlone: true, aiCallId: undefined,
    detail: { step: 2, days: 7, reason: "copied", first: false, holdId: id },
  });
});

it("builds a sign-in with no job yet, an AI line and a system line", () => {
  expect(lineRow({ actor: "person", actorId: id, job: null, at, action: "sign_in.wrong_code", room: "sign_in" }))
    .toMatchObject({ actor: "person", actorId: id, job: null });
  expect(lineRow({ actor: "ai", at, action: "post.hide", room: "held", aiCallId: id }))
    .toMatchObject({ actor: "ai", actorId: undefined, aiCallId: id });
  expect(lineRow({ actor: "system", at, action: "switch.off", room: "set_up", subjectKind: "switch", subjectId: "ai_auto_hide" }))
    .toMatchObject({ actor: "system", subjectId: "ai_auto_hide" });
});

it.each(shapes)("refuses %s in detail and as a subject: %s", (_what, value) => {
  expect(() => lineRow({ ...line, detail: { value } })).toThrow("only codes");
  expect(() => lineRow({ ...line, detail: { value: "is-" + value } })).toThrow("only codes");
  expect(() => lineRow({ ...line, subjectKind: "page", subjectId: value })).toThrow("id only");
  expect(() => aiCallRow({ at, port: "links", adapter: "local", purpose: "link", costMicros: 0, verdict: "no", sure: 90,
    subjectKind: "link", subjectId: value })).toThrow("id only");
});

it.each(shapes)("blots %s out of what was written, and keeps the rest: %s", (_what, value) => {
  const written = `They said ${value}, twice.`;
  const kept = expect.stringMatching(/^They said •••.*, twice\.$/);
  for (const text of [
    lineRow({ ...line, why: written }).why,
    ...Object.values(aiCallRow({ at, port: "writer", adapter: "fake", purpose: "ask", costMicros: 0, question: written, answer: written }))
      .filter(field => typeof field === "string" && field.startsWith("They")) as string[],
  ]) {
    expect(text).toEqual(kept);
    expect(text).not.toContain(value);
  }
});

it.each([
  ["an address", { place: "12 Elm Street" }], ["the words of a post", { words: "this game is great" }],
  ["a picture", { key: "photos/abc.jpg" }], ["a phone number as a number", { n: 13125550101 }],
  ["a reporter's id", { reporterId: id }], ["a reporter", { reporter: id }], ["a named detail", { phoneNumber: "on" }],
  ["a birth year", { birthYear: 2010 }], ["the age day", { adultOn: true }], ["a phone number as a name", { a13125550101: true }],
  ["a list", { ids: [id] }], ["an object", { more: { email: "mia@example.test" } }], ["nothing", { gone: null }],
  ["no number", { n: NaN }],
] as [string, unknown][])("refuses %s in detail", (_what, detail) => {
  expect(() => lineRow({ ...line, detail: detail as Detail })).toThrow("only codes");
});

it("does not put a refused value in its message", () => {
  try {
    lineRow({ ...line, detail: { value: "+13125550101" } });
    expect.unreachable();
  } catch (error) {
    expect(String(error)).not.toContain("312");
  }
});

it("leaves ordinary words, small numbers and ids with digits alone", () => {
  for (const why of ["Seen 3 times, 12 reports, 1,200 plays", "Same as " + id, "Strike 2 of 3 (7 days)"])
    expect(lineRow({ ...line, why }).why).toBe(why);
  for (const subjectId of [id, "sign_ups", "2026-12", "seed-mod-reported"])
    expect(lineRow({ ...line, subjectKind: "any", subjectId }).subjectId).toBe(subjectId);
});

it("keeps a checker's verdict and never what it was shown", () => {
  const shownTo = { at, port: "decisions", adapter: "fake", purpose: "post", costMicros: 0, verdict: "no", sure: 97,
    answer: "Looks like a scam", question: "the words of a post", text: "the words of a post" } as const;
  const row = aiCallRow(shownTo);
  expect(row).toMatchObject({ verdict: "no", sure: 97, answer: "Looks like a scam" });
  expect(JSON.stringify(row)).not.toContain("words of a post");
});

const studio: Record<Exclude<NoticeKind, "appeal_changed" | "appeal_kept">, boolean> = {
  page_report_left_up: false, page_report_taken_down: false, page_taken_down: false, page_back: false,
  picture_refused: false, picture_back: false, link_refused: false, link_back: false, post_hidden: false, post_back: false,
  message_taken_down: false, strike: false, hold: false, hold_lifted: false,
  message_report_left_up: true, message_report_taken_down: true,
};

it("sends each of the eighteen kinds to the inbox section 4.4 names", () => {
  expect(Object.keys(studio)).toHaveLength(16);
  for (const [kind, expected] of Object.entries(studio))
    expect(noticeRow({ userId: "u", kind, at } as NewNotice).studio, kind).toBe(expected);
  for (const kind of ["appeal_changed", "appeal_kept"] as const) for (const aboutGame of [true, false])
    expect(noticeRow({ userId: "u", kind, at, aboutGame }).studio, kind).toBe(aboutGame);
  // The kind decides, whatever else a caller hands over.
  expect(noticeRow({ userId: "u", kind: "strike", at, aboutGame: true, studio: true } as NewNotice).studio).toBe(false);
});

it("carries a reason code and nothing about a reporter or what was reported", () => {
  const row = noticeRow({ userId: "u", kind: "page_report_taken_down", at, reason: "child_safety",
    reporterId: "reporter", pageUserId: "reported" } as NewNotice);
  expect(row).toEqual({ userId: "u", kind: "page_report_taken_down", at, reason: "child_safety", studio: false });
  for (const reason of [id, "Mia told us", "mia@example.test", "+13125550101", ""])
    expect(() => noticeRow({ userId: "u", kind: "strike", at, reason })).toThrow("a code");
});
