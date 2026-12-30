import { expect, it } from "bun:test";
import { pickInboxWords } from "../../../src/lib/words/inbox/index.ts";
import { pickTalkWords } from "../../../src/lib/words/talks/index.ts";
import { pickMakerWords } from "../../../src/lib/words/maker/index.ts";
import { REFUSAL_REASONS } from "../../../src/features/profiles/checks.ts";
import { noticeRow } from "../../../src/features/record/lines.ts";
import type { NewNotice } from "../../../src/features/record/record.ts";
import {
  HelpReportReason,
  ModerationNoticeKind,
  PostReportReason,
  StrikeReason,
} from "../../support/generated/prisma/enums.ts";
import { pickProfileWords } from "../../../src/lib/words/profiles/index.ts";
import { decodeCursor, encodeCursor, notice, type InboxRow } from "../../../src/features/inbox/rows.ts";

it("round trips only canonical dates, keys and base64url", () => {
  const at = "2026-12-20T12:00:00.000Z",
    key = "talk_reply:seed-a_1";
  const value = encodeCursor({ at, key });
  expect(decodeCursor(value)).toEqual({ at, key });
  for (const bad of [
    "",
    "A",
    "!",
    value + "=",
    "a".repeat(201),
    btoa(at + "|" + key + "|"),
    ...["", "unknown:id", "talk_reply:", "talk_reply:a:b", "talk_reply: a"].map(key => encodeCursor({ at, key })),
    ...["today", at.replace("12-20", "02-30"), at.replace("Z", "")].map(at => encodeCursor({ at, key })),
  ])
    expect(decodeCursor(bad)).toBeNull();
});

const sample: InboxRow = {
  at: "2026-12-20T11:55:00.000Z",
  key: "follower:actor",
  kind: "follower",
  name: "Leo",
  photoKey: null,
  href: null,
  game: "Moss Runner",
  slug: "moss",
  targetId: "jump",
  n: 1,
  extra: {},
};
function view(row: Partial<InboxRow>) {
  return notice(
    { ...sample, ...row },
    "2026-12-20T12:00:00.000Z",
    pickInboxWords(),
    pickProfileWords(),
    pickTalkWords().ago,
  );
}

it("keeps creator cursors and uses safe words for missing games, unknown reasons and events", () => {
  const cursor = { at: sample.at, key: "creator:decision-1" };
  expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  const row = { kind: "creator", game: null, targetId: "clip-1" } as const;
  for (const reason of ["new_reason", "constructor"]) {
    const item = view({ ...row, extra: { event: "taken_down", reason } });
    expect(item).toMatchObject({
      title: "Your fan clip came down.",
      quote: "It breaks our rules.",
      href: "/studio/creator/clip/clip-1",
    });
    expect(item.line).toBeUndefined();
  }
  for (const event of [undefined, "constructor", "of", "new_event"]) {
    expect(view({ ...row, extra: { event } as InboxRow["extra"] })).toMatchObject({
      title: pickInboxWords().toldOther,
      href: null,
    });
  }
  expect(view({ ...row, targetId: null, extra: { event: "shown" } }).href).toBeNull();
});

it("uses the server's follower destination and the read time", () => {
  expect(view({})).toMatchObject({ href: null, title: "Leo started following you", time: "5 minutes ago" });
  expect(view({}).line).toBeUndefined();
  expect(view({ href: "/@leo" })).toMatchObject({ href: "/@leo", line: "ruken.io/@leo" });
});

it("distinguishes answers, talks and reviews and formats grouped likes", () => {
  expect(view({ kind: "talk_liked", extra: { title: "The jump" } })).toMatchObject({
    title: "Leo liked your talk",
    line: 'Moss Runner · "The jump"',
    href: "/g/moss/talks/jump",
  });
  expect(view({ kind: "talk_liked", n: 2, name: null, extra: { title: "The jump", reply: true } }).title).toBe(
    "2 people liked your answer",
  );
  expect(view({ kind: "review_liked", n: 12, name: null })).toMatchObject({
    title: "12 people liked your review",
    line: "Moss Runner",
    href: "/g/moss/reviews",
  });
  expect(view({ kind: "review_answer", extra: { stars: 4, quote: "Thanks!" } })).toMatchObject({
    line: "Moss Runner · your 4-star review",
    quote: "Thanks!",
    href: "/g/moss/reviews",
  });
});

it("shows both playtest paths and both parent decisions", () => {
  expect(view({ kind: "playtest", extra: { via: "invite" } }).line).toBe("Leo invited you.");
  expect(view({ kind: "playtest", extra: { via: "ask" } }).line).toBe("Leo said yes.");
  for (const answer of ["yes", "no"] as const)
    expect(view({ kind: "parent_answer", extra: { answer } })).toMatchObject({
      title: "Your parent said " + answer,
      href: "/me/feed",
    });
});

it("shows only the report result and accepts its cursor", () => {
  const cursor = { at: sample.at, key: "report_outcome:case-1" };
  expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  const words = pickInboxWords();
  for (const kind of ["game", "review", "answer", "talk", "reply", "help_answer"] as const) {
    for (const outcome of ["left_up", "taken_down"] as const) {
      expect(view({ kind: "report_outcome", extra: { kind, outcome } })).toMatchObject({
        title: words.report,
        line: words.outcomes[kind][outcome],
        href: null,
        icon: "flag",
      });
    }
  }
});

it("says what went back, and leads to the membership", () => {
  const cursor = { at: sample.at, key: "refund:intent1" };
  expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  expect(view({ kind: "refund", extra: { cents: 999 } })).toMatchObject({
    title: "$9.99 is on its way back",
    line: "It goes back to how you paid.",
    href: "/settings/membership",
    icon: "coin",
  });
});

it("links a shared talk to the thread and accepts its cursor", () => {
  const cursor = { key: "talk_shared:send_1", at: sample.at };
  expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  expect(view({ kind: "talk_shared", extra: { title: "The jump" }, photoKey: "leo.jpg" })).toMatchObject({
    title: "Leo sent you a talk",
    line: 'Moss Runner · "The jump"',
    href: "/g/moss/talks/jump",
    name: "Leo",
    photo: "/media/leo.jpg",
    icon: undefined,
  });
});

it("reads our message about help lines whole, with the line of where they live and one more for Canada, and says nothing of what it is about", () => {
  const { care } = pickInboxWords(),
    cursor = { key: "care:card-1", at: sample.at };
  expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
  const read = (country: string | null) =>
    view({ kind: "care", name: null, game: null, slug: null, targetId: null, extra: { country } });
  expect(read(null)).toMatchObject({
    title: care.title,
    line: undefined,
    quote: undefined,
    href: null,
    icon: "heart",
    care: [...care.lines, care.help.US.line, ...care.more],
    help: { callTo: "988", textTo: "988" },
  });
  expect(read("CA").care).toEqual([...care.lines, care.help.US.line, care.canada, ...care.more]);
  expect(read("US").care!.join(" ")).toContain("call or text 988");
  // No number of another country is left in it.
  // Japan's takes calls alone, so nothing says to text it.
  expect(read("JP").care).toEqual([...care.lines, care.help.JP.line, care.more[0], care.callOnly]);
  expect(read("JP").care!.join(" ")).not.toMatch(/\btext\b/);
  for (const [country, to] of [
    ["AU", { callTo: "131114", textTo: "0477131114" }],
    ["NZ", { callTo: "1737", textTo: "1737" }],
    ["JP", { callTo: "0120-279-338", textTo: undefined }],
  ] as const) {
    expect(read(country).help).toMatchObject(to);
    expect(read(country).care!.join(" ")).not.toMatch(/\b(?:988|911)\b/);
  }
});

it("links a studio answer to the private question", () => {
  expect(view({ kind: "help_answer", extra: { quote: "Try again" } })).toMatchObject({
    title: "Leo answered your question",
    line: "Moss Runner",
    quote: "Try again",
    href: "/inbox/help/jump",
  });
});

it("says who at Ruken answered a help chat, by their first name or not at all, and leads to it", () => {
  const read = (by?: string) =>
    view({
      kind: "ruken_answer",
      name: null,
      game: null,
      slug: null,
      targetId: "chat1",
      extra: { by, quote: "It's fixed now." },
    });
  expect(read("Jo")).toMatchObject({
    title: "Jo at Ruken answered your question",
    quote: "It's fixed now.",
    href: "/inbox/ruken/chat1",
    icon: "chat",
  });
  expect(read().title).toBe("A person at Ruken answered your question");
});

// A kind or a reason added later has no words, and fails here until it does.
it("has words for every kind of notice, in the inbox it lands in", () => {
  const studio = pickMakerWords().inbox.told,
    seen = { member: new Set<string>(), studio: new Set<string>() };
  for (const kind of Object.values(ModerationNoticeKind))
    for (const aboutGame of [false, true]) {
      if (noticeRow({ userId: "reader", at: new Date(0), kind, aboutGame } as NewNotice).studio) {
        expect(studio, kind).toHaveProperty(kind, expect.stringMatching(/^[A-Z].+\.$/));
        seen.studio.add(kind);
      } else {
        const row = view({
          kind: "moderation",
          name: null,
          game: null,
          slug: null,
          targetId: null,
          extra: { told: kind as never },
        });
        expect(row, kind).toMatchObject({
          title: expect.stringMatching(/^[A-Z].+[^.]$/),
          icon: expect.any(String),
          quote: undefined,
          photo: undefined,
        });
        seen.member.add(kind);
      }
    }
  // And none is left over.
  expect([Object.keys(pickInboxWords().told).sort(), Object.keys(studio).sort()]).toEqual([
    [...seen.member].sort(),
    [...seen.studio].sort(),
  ]);
});

it("has words for every reason staff can give, and says the plain one for a reason it doesn't know", () => {
  const { whys } = pickInboxWords(),
    why = (reason: string) => view({ kind: "moderation", extra: { told: "strike", reason } }).line;
  for (const reason of [HelpReportReason, PostReportReason, StrikeReason].flatMap(reasons => Object.values(reasons)))
    expect(whys).toHaveProperty(reason);
  expect(why("hateful")).toBe("Why: being mean or hateful.");
  for (const odd of ["new_reason", "constructor"]) expect(why(odd)).toBe("Why: something we don't allow.");
});

it("gives a kind it doesn't know a plain row, so the rest of the inbox still shows", () => {
  for (const odd of ["new_kind", "constructor"])
    expect(view({ kind: "moderation", extra: { told: odd as never, reason: "spam", banner: true } })).toMatchObject({
      title: "There's news from Ruken",
      line: undefined,
      href: null,
      icon: "info",
    });
});

it("passes on which strike a notice is about, to ask us to look again", () => {
  const see = (strike?: string) => view({ kind: "moderation", extra: { told: "strike", reason: "scam", strike } });
  expect([see("one").strike, see("one").href, see().strike]).toEqual(["one", null, undefined]);
});

it("says good news and bad apart, and a banner from a photo", () => {
  const see = (told: string, banner?: boolean) => view({ kind: "moderation", extra: { told: told as never, banner } });
  for (const bad of [
    "page_taken_down",
    "picture_refused",
    "link_refused",
    "post_hidden",
    "message_taken_down",
    "strike",
    "hold",
    "appeal_kept",
  ])
    expect(see(bad).icon, bad).toBe("info");
  for (const good of ["page_back", "picture_back", "link_back", "post_back", "hold_lifted", "appeal_changed"])
    expect(see(good).icon, good).toBe("check");
  expect([see("picture_refused").title, see("picture_refused", true).title]).toEqual([
    "We couldn't use your new picture",
    "We couldn't use your new banner",
  ]);
  expect([see("picture_back").title, see("picture_back", true).title]).toEqual([
    "Your new picture is up",
    "Your new banner is up",
  ]);
});

// The notice leads to that page, so the two may never give two reasons for one decision.
it("says why a page, a picture or a link went in the words on the person's own page", () => {
  const { takenDown, checks } = pickProfileWords();
  for (const [told, reasons, given] of [
    ["page_taken_down", takenDown.reasons, Object.keys(takenDown.reasons)],
    ["picture_refused", checks.pictureReasons, REFUSAL_REASONS],
    ["link_refused", checks.linkReasons, REFUSAL_REASONS],
  ] as const) {
    const line = (reason: string) =>
      "Why: " + reasons[reason as "other"] + (told === "picture_refused" ? " You can pick another." : "");
    for (const reason of given) expect(view({ kind: "moderation", extra: { told, reason } }).line).toBe(line(reason));
    expect(view({ kind: "moderation", extra: { told, reason: "new_reason" } }).line).toBe(line("other"));
    expect(Object.keys(reasons)).toEqual(expect.arrayContaining([...given]));
  }
});

it("leads to the page a notice is about, and nowhere for the rest", () => {
  const to = (told: keyof ReturnType<typeof pickInboxWords>["told"]) => view({ kind: "moderation", extra: { told } });
  expect(to("page_taken_down").href).toBe("/make/page");
  expect(to("link_refused").href).toBe("/make/page/links");
  expect(to("page_report_taken_down")).toMatchObject({
    href: null,
    icon: "flag",
    title: "We looked at a page you reported",
    line: "It's down. Thank you.",
  });
  expect(to("hold").line).toBeUndefined();
  // A picture's file went when it was refused, so a changed call asks for it again. Anything else is simply back.
  expect(view({ kind: "moderation", extra: { told: "appeal_changed", reason: "pick_again" } }).line).toBe(
    "You can use that picture. Pick it again.",
  );
  expect([to("appeal_changed").line, to("appeal_kept").line]).toEqual([undefined, "Our call stands."]);
  // Someone suspended for harming a child is told the plain reason, and an older notice reads the same.
  const why = (reason: string) => view({ kind: "moderation", extra: { told: "hold", reason } }).line;
  expect(why("child_safety")).toBe(why("other"));
  expect(decodeCursor(encodeCursor({ at: sample.at, key: "moderation:case1" }))).not.toBeNull();
});
