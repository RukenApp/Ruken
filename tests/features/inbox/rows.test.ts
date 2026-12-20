import { expect, it } from "bun:test";
import { pickInboxWords } from "../../../src/lib/words/inbox/index.ts";
import { pickTalkWords } from "../../../src/lib/words/talks/index.ts";
import { decodeCursor, encodeCursor, notice, type InboxRow } from "../../../src/features/inbox/rows.ts";

it("round trips only canonical dates, keys and base64url", () => {
  const at = "2026-12-20T12:00:00.000Z", key = "talk_reply:seed-a_1";
  const value = encodeCursor({ at, key });
  expect(decodeCursor(value)).toEqual({ at, key });
  for (const bad of ["", "A", "!", value + "=", "a".repeat(201), btoa(at + "|" + key + "|"),
    ...["", "unknown:id", "talk_reply:", "talk_reply:a:b", "talk_reply: a"].map(key => encodeCursor({ at, key })),
    ...["today", at.replace("12-20", "02-30"), at.replace("Z", "")].map(at => encodeCursor({ at, key }))])
    expect(decodeCursor(bad)).toBeNull();
});

const sample: InboxRow = {
  at: "2026-12-20T11:55:00.000Z", key: "follower:actor", kind: "follower", name: "Leo",
  photoKey: null, href: null, game: "Moss Runner", slug: "moss", targetId: "jump", n: 1, extra: {},
};
function view(row: Partial<InboxRow>) {
  return notice({ ...sample, ...row }, "2026-12-20T12:00:00.000Z", pickInboxWords(), pickTalkWords().ago);
}

it("uses the server's follower destination and the read time", () => {
  expect(view({})).toMatchObject({ href: null, title: "Leo started following you", time: "5 minutes ago" });
  expect(view({}).line).toBeUndefined();
  expect(view({ href: "/@leo" })).toMatchObject({ href: "/@leo", line: "ruken.io/@leo" });
});

it("distinguishes answers, talks and reviews and formats grouped likes", () => {
  expect(view({ kind: "talk_liked", extra: { title: "The jump" } })).toMatchObject({
    title: "Leo liked your talk", line: 'Moss Runner · "The jump"', href: "/g/moss/talks/jump",
  });
  expect(view({ kind: "talk_liked", n: 2, name: null, extra: { title: "The jump", reply: true } }).title)
    .toBe("2 people liked your answer");
  expect(view({ kind: "review_liked", n: 12, name: null })).toMatchObject({
    title: "12 people liked your review", line: "Moss Runner", href: "/g/moss/reviews",
  });
  expect(view({ kind: "review_answer", extra: { stars: 4, quote: "Thanks!" } })).toMatchObject({
    line: "Moss Runner · your 4-star review", quote: "Thanks!", href: "/g/moss/reviews",
  });
});

it("shows both playtest paths and both parent decisions", () => {
  expect(view({ kind: "playtest", extra: { via: "invite" } }).line).toBe("Leo invited you.");
  expect(view({ kind: "playtest", extra: { via: "ask" } }).line).toBe("Leo said yes.");
  for (const answer of ["yes", "no"] as const)
    expect(view({ kind: "parent_answer", extra: { answer } })).toMatchObject({
      title: "Your parent said " + answer, href: "/me/feed",
    });
});

it("shows only the report result and accepts its cursor", () => {
  const cursor = { at: sample.at, key: "report_outcome:case-1" };
  expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  const words = pickInboxWords();
  for (const kind of ["game", "review", "answer", "talk", "reply", "help_answer"] as const) {
    for (const outcome of ["left_up", "taken_down"] as const) {
      expect(view({ kind: "report_outcome", extra: { kind, outcome } })).toMatchObject({
        title: words.report, line: words.outcomes[kind][outcome], href: null, icon: "flag",
      });
    }
  }
});

it("links a shared talk to the thread and accepts its cursor", () => {
  const cursor = { key: "talk_shared:send_1", at: sample.at };
  expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  expect(view({ kind: "talk_shared", extra: { title: "The jump" }, photoKey: "leo.jpg" })).toMatchObject({
    title: "Leo sent you a talk", line: 'Moss Runner · "The jump"', href: "/g/moss/talks/jump",
    name: "Leo", photo: "/media/leo.jpg", icon: undefined,
  });
});

it("links a studio answer to the private question", () => {
  expect(view({ kind: "help_answer", extra: { quote: "Try again" } })).toMatchObject({
    title: "Leo answered your question", line: "Moss Runner", quote: "Try again", href: "/inbox/help/jump",
  });
});
