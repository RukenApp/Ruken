import { expect, it } from "bun:test";
import { aiCallRow, lineRow, noticeRow } from "../../../src/features/record/lines.ts";
import type { Detail, NewLine, NewNotice, NoticeKind, Press } from "../../../src/features/record/ports.ts";

const at = new Date("2026-12-22T12:00:00Z");
const press: Press = { actorId: "tz4a98xxat96iws9zmbrgj3a", job: "checker", why: "A copied page", doneAlone: true };
const id = "ck12345678901234567890ab";
const line: NewLine = {
  actor: "person",
  ...press,
  at,
  action: "report.page.take_down",
  room: "reports",
  subjectKind: "page",
  subjectId: id,
};

it("allows a post id and upload number together only for a fan clip", () => {
  const subjectId = "tz4a98xxat96iws9zmbrgj3a.2",
    subjectKind = "fan_clip";
  expect(lineRow({ ...line, subjectKind, subjectId }).subjectId).toBe(subjectId);
  expect(
    aiCallRow({ at, port: "decisions", adapter: "fake", purpose: "look", costMicros: 0, subjectKind, subjectId })
      .subjectId,
  ).toBe(subjectId);
  expect(() => lineRow({ ...line, subjectId })).toThrow("id only");
  for (const bad of [subjectId + ".mp4", subjectId + "x", "name.2", "3125550101.1"])
    expect(() => lineRow({ ...line, subjectKind, subjectId: bad })).toThrow("id only");
});

/** What a line never holds (section 3.1). */
const personal = {
  "a phone number": [
    "+13125550101",
    "+1 (312) 555-0101",
    "312-555-0101",
    "3125550101",
    "+44 20 7946 0958",
    "312 - 555 - 0101",
    "312–555–0101",
    "312 – 555 – 0101",
    "312/555/0101",
    "312\u00a0555\u00a00101",
    "312.555.0101",
    "1-312-555-0101",
    "3125550101x12",
    "44 20 7946 0958",
    "020 7946 0958",
    "06 12 34 56 78",
    "06.12.34.56.78",
    "612 345 678",
    "98765 43210",
  ],
  "an email": ["mia@example.test", "mia.lee+1@mail.example.test"],
  "a birth date": [
    "2010-05-05",
    "2010-05-05T00:00:00.000Z",
    "05/05/2010",
    "5.5.2010",
    "May 5, 2010",
    "may 5th 2010",
    "5 May 2010",
    "5th of May 2010",
    "05-Sep-2010",
    "2010 May 5",
    "2010/05/05",
    "2010–05–05",
    "05 / 05 / 2010",
    "05/05/10",
    "5-5-10",
    "05.05.10",
    "26/05/10",
    "10/05/26",
    "20100505",
    "31.12.1999",
    "05 05 2010",
    "5 5 2010",
    "2010 05 05",
  ],
};
const shapes = Object.entries(personal).flatMap(([what, values]) => values.map(value => [what, value] as const));

it("builds a press with who, the job held, the subject and why", () => {
  expect(lineRow({ ...line, detail: { step: 2, days: 7, reason: "copied", first: false, holdId: id } })).toEqual({
    at,
    actor: "person",
    actorId: press.actorId,
    job: "checker",
    action: "report.page.take_down",
    room: "reports",
    subjectKind: "page",
    subjectId: id,
    why: "A copied page",
    doneAlone: true,
    aiCallId: undefined,
    detail: { step: 2, days: 7, reason: "copied", first: false, holdId: id },
  });
});

it("builds a sign-in with no job yet, an AI line and a system line", () => {
  expect(
    lineRow({ actor: "person", actorId: id, job: null, at, action: "sign_in.wrong_code", room: "sign_in" }),
  ).toMatchObject({ actor: "person", actorId: id, job: null });
  expect(lineRow({ actor: "ai", at, action: "post.hide", room: "held", aiCallId: id })).toMatchObject({
    actor: "ai",
    actorId: undefined,
    aiCallId: id,
  });
  expect(
    lineRow({
      actor: "system",
      at,
      action: "switch.off",
      room: "set_up",
      subjectKind: "switch",
      subjectId: "ai_auto_hide",
    }),
  ).toMatchObject({ actor: "system", subjectId: "ai_auto_hide" });
});

it.each(shapes)("refuses %s in detail and as a subject: %s", (_what, value) => {
  expect(() => lineRow({ ...line, detail: { value } })).toThrow("only codes");
  expect(() => lineRow({ ...line, detail: { value: "is-" + value } })).toThrow("only codes");
  expect(() => lineRow({ ...line, subjectKind: "page", subjectId: value })).toThrow("id only");
  expect(() =>
    aiCallRow({
      at,
      port: "links",
      adapter: "local",
      purpose: "link",
      costMicros: 0,
      verdict: "no",
      sure: 90,
      subjectKind: "link",
      subjectId: value,
    }),
  ).toThrow("id only");
});

it.each(shapes)("blots %s out of what was written, and keeps the rest: %s", (_what, value) => {
  const written = `They said ${value}, twice.`;
  for (const text of [
    lineRow({ ...line, why: written }).why,
    ...(Object.values(
      aiCallRow({
        at,
        port: "writer",
        adapter: "fake",
        purpose: "ask",
        costMicros: 0,
        question: written,
        answer: written,
      }),
    ).filter(field => typeof field === "string" && field.startsWith("They")) as string[]),
  ]) {
    // An ISO time and an extension leave a tail that says nothing.
    expect(text).toMatch(/^They said (?:\+?\d )?\(?•••(?:T00:00:00\.000Z|x12)?, twice\.$/);
  }
});

it.each([
  ["an address", { place: "12 Elm Street" }],
  ["the words of a post", { words: "this game is great" }],
  ["a picture", { key: "photos/abc.jpg" }],
  ["a phone number as a number", { n: 13125550101 }],
  ["a reporter's id", { reporterId: id }],
  ["a reporter", { reporter: id }],
  ["a named detail", { phoneNumber: "on" }],
  ["a birth year", { birthYear: 2010 }],
  ["the age day", { adultOn: true }],
  ["a phone number as a name", { a13125550101: true }],
  ["a list", { ids: [id] }],
  ["an object", { more: { email: "mia@example.test" } }],
  ["nothing", { gone: null }],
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

it.each([
  "Suspended until 2026-12-29",
  "Price 19.99 24.99 29.99",
  "Copied 2048 1024 512",
  "Version 1.10.2026",
  "Game 1942 (1984) 3",
  "Counts: 12 15 18 20 31",
  "Seen December 20, 2026 and 21 Dec 2026",
  "From 12/20/26 to 12/29/2026, 12 reports",
  "At 09:00 2026-12-29 10:05 2048 1024 512",
  "Odds 0.05 0.10 0.15 0.20",
  "Build 10.2.15",
  "Made in May 2010",
  "Until 01/05/2027 12 reports",
  "Pages 100-2000",
  "1,200 300 4000 plays",
])("keeps an ordinary fact: %s", why => {
  expect(lineRow({ ...line, why }).why).toBe(why);
});

it("keeps dates near the line's own and hides older ones, two personal shapes beside each other too", () => {
  const why = "Born 2010-05-05/2011-06-06, call 312-555-0101 312-555-0102 or mia@example.test before 2027-01-05";
  expect(lineRow({ ...line, why }).why).toBe("Born •••/•••, call ••• ••• or ••• before 2027-01-05");
  expect(lineRow({ ...line, at: new Date("2011-01-01T00:00:00Z"), why: "Seen 2010-05-05" }).why).toBe(
    "Seen 2010-05-05",
  );
});

it("logs a limit of $1,000 in cents, and refuses it in micros", () => {
  expect(lineRow({ ...line, action: "ai.limit", detail: { limitCents: 100_000 } }).detail).toEqual({
    limitCents: 100_000,
  });
  expect(() => lineRow({ ...line, action: "ai.limit", detail: { limitMicros: 1_000_000_000 } })).toThrow("only codes");
});

it("leaves ordinary words, small numbers and ids with digits alone", () => {
  for (const why of ["Seen 3 times, 12 reports, 1,200 plays", "Same as " + id, "Strike 2 of 3 (7 days)"])
    expect(lineRow({ ...line, why }).why).toBe(why);
  for (const subjectId of [id, "sign_ups", "2026-12", "seed-mod-reported"])
    expect(lineRow({ ...line, subjectKind: "any", subjectId }).subjectId).toBe(subjectId);
});

/** A line and an AI call name their subject, and a line's detail can hold an id. */
const named = (value: string) => [
  lineRow({ ...line, subjectId: value }).subjectId,
  aiCallRow({
    at,
    port: "links",
    adapter: "local",
    purpose: "link",
    costMicros: 0,
    verdict: "no",
    sure: 90,
    subjectKind: "link",
    subjectId: value,
  }).subjectId,
  lineRow({ ...line, detail: { value } }).detail!.value,
];

it("takes a UUID as an id, whatever its digits look like", () => {
  // 940831098 is grouped like a phone number, and 20100505 like a date.
  for (const value of [
    "8bee5067-d9cf-4c59-8587-940831098e3e",
    "20100505-d9cf-4c59-8587-a4083109be3e",
    ...Array.from({ length: 5000 }, () => crypto.randomUUID()),
  ])
    expect(named(value)).toEqual([value, value, value]);
});

it.each([
  ["a phone number with dashes", "312-555-0101"],
  ["a phone number in a UUID's groups", "00000000-0000-0312-5550-101000000000"],
  ["a phone number after a UUID", "8bee5067-d9cf-4c59-8587-a4083109be3e-3125550101"],
  ["a phone number before a UUID", "3125550101-8bee5067-d9cf-4c59-8587-a4083109be3e"],
  ["a UUID on a line of its own", "8bee5067-d9cf-4c59-8587-940831098e3e\n3125550101"],
  ["a UUID with a letter that isn't hex", "8bee5067-d9cf-4c59-8587-940831098xyz"],
  ["a UUID with no such version", "8bee5067-d9cf-0c59-8587-940831098e3e"],
  ["a UUID with no such variant", "8bee5067-d9cf-4c59-0587-940831098e3e"],
  ["a birth date with dashes", "2010-05-05"],
  ["a birth date after a UUID", "8bee5067-d9cf-4c59-8587-a4083109be3e-2010-05-05"],
  ["an email named by a UUID", "8bee5067-d9cf-4c59-8587-a4083109be3e@example.test"],
])("still refuses %s", (_what, value) => {
  expect(() => lineRow({ ...line, subjectId: value })).toThrow("id only");
  expect(() =>
    aiCallRow({
      at,
      port: "links",
      adapter: "local",
      purpose: "link",
      costMicros: 0,
      verdict: "no",
      sure: 90,
      subjectKind: "link",
      subjectId: value,
    }),
  ).toThrow("id only");
  expect(() => lineRow({ ...line, detail: { value } })).toThrow("only codes");
});

it("keeps a checker's verdict and never what it was shown", () => {
  const shownTo = {
    at,
    port: "decisions",
    adapter: "fake",
    purpose: "post",
    costMicros: 0,
    verdict: "no",
    sure: 97,
    answer: "Looks like a scam",
    question: "the words of a post",
    text: "the words of a post",
  } as const;
  const row = aiCallRow(shownTo);
  expect(row).toMatchObject({ verdict: "no", sure: 97, answer: "Looks like a scam" });
  expect(JSON.stringify(row)).not.toContain("words of a post");
});

const studio: Record<Exclude<NoticeKind, "appeal_changed" | "appeal_kept">, boolean> = {
  page_report_left_up: false,
  page_report_taken_down: false,
  page_taken_down: false,
  page_back: false,
  picture_refused: false,
  picture_back: false,
  link_refused: false,
  link_back: false,
  post_hidden: false,
  post_back: false,
  message_taken_down: false,
  strike: false,
  hold: false,
  hold_lifted: false,
  message_report_left_up: true,
  message_report_taken_down: true,
};

it("sends each of the eighteen kinds to the inbox section 4.4 names", () => {
  expect(Object.keys(studio)).toHaveLength(16);
  for (const [kind, expected] of Object.entries(studio))
    expect(noticeRow({ userId: "u", kind, at } as NewNotice).studio, kind).toBe(expected);
  for (const kind of ["appeal_changed", "appeal_kept"] as const)
    for (const aboutGame of [true, false])
      expect(noticeRow({ userId: "u", kind, at, aboutGame }).studio, kind).toBe(aboutGame);
  // The kind decides, whatever else a caller hands over.
  expect(noticeRow({ userId: "u", kind: "strike", at, aboutGame: true, studio: true } as NewNotice).studio).toBe(false);
});

it("carries a reason code and nothing about a reporter or what was reported", () => {
  const row = noticeRow({
    userId: "u",
    kind: "page_report_taken_down",
    at,
    reason: "child_safety",
    reporterId: "reporter",
    pageUserId: "reported",
  } as NewNotice);
  expect(row).toEqual({ userId: "u", kind: "page_report_taken_down", at, reason: "child_safety", studio: false });
  for (const reason of [id, "Mia told us", "mia@example.test", "+13125550101", ""])
    expect(() => noticeRow({ userId: "u", kind: "strike", at, reason })).toThrow("a code");
});
