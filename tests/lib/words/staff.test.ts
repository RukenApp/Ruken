// The staff words are complete before any staff room is built (spec 2026-12-21 slice 8), so each room's unit finds its
// words here. These hold every name the server keeps to a word, and what the owner ruled about how the words read.
import { expect, it } from "bun:test";
import { words as en } from "../../../src/lib/words/en.ts";
import { pageDownReasons, pageReasons } from "../../../src/features/staff/views.ts";
import { pickProfileWords } from "../../../src/lib/words/profiles/index.ts";
import { pickStaffWords } from "../../../src/lib/words/staff/index.ts";

const w = pickStaffWords();

type Leaf = { at: string; value: string | ((...inputs: string[]) => string) };
function leaves(value: unknown, at = ""): Leaf[] {
  if (typeof value !== "object" || value === null) return [{ at, value: value as Leaf["value"] }];
  return Object.entries(value).flatMap(([key, inner]) => leaves(inner, at ? at + "." + key : key));
}
const all = leaves(w);
/** Every word as a person reads it, with a made-up name where a value goes. */
const read = all.map(({ at, value }) => ({
  at,
  text: typeof value === "string" ? value : value(...Array.from({ length: value.length }, () => "Ada")),
}));

it("gives English for a language staff words lack", () => {
  expect(pickStaffWords("zz")).toBe(w);
  expect(w.locale).toBe("en");
});

it("keeps the words the report cases already show", () => {
  expect([w.call, w.notCall, w.leave, w.down, w.reason, w.before]).toEqual([
    "Your call",
    "Not your call",
    "Leave it up",
    "Take it down",
    "Why take it down?",
    "Earlier messages",
  ]);
  expect(w.kind).toEqual({ review: "Review", answer: "Maker’s answer", talk: "Talk", reply: "Reply" });
  expect(Object.keys(w.reasons)).toEqual(["not_for_kids", "hateful", "scam", "private_info", "other"]);
  expect([w.stars(1), w.stars(4), w.count(1), w.count(3), w.by("Ada")]).toEqual([
    "1 star",
    "4 stars",
    "1 report",
    "3 reports",
    "By Ada",
  ]);
});

it("has a word for every name the server keeps", () => {
  expect(Object.keys(w.rooms).sort()).toEqual([
    "ai",
    "child_safety",
    "desk",
    "find",
    "first_week",
    "games",
    "held",
    "help",
    "how",
    "letters",
    "money",
    "money_held",
    "numbers",
    "owner",
    "people",
    "practice",
    "record",
    "reports",
    "safety",
    "set_up",
    "sign_in",
  ]);
  expect(Object.keys(w.jobs)).toEqual(["owner", "lead", "checker", "help", "money", "read_only", "firstWeek"]);
  expect(Object.keys(w.ticks)).toEqual(["to_check", "safety", "help", "money", "record", "set_up"]);
  expect(Object.keys(w.standing.reasons)).toEqual([
    "hateful",
    "sexual",
    "scam",
    "copied",
    "harassment",
    "child_safety",
    "fraud",
    "threats",
    "other",
  ]);
  expect(Object.keys(w.lookAgain.kinds)).toEqual(["game", "page", "photo", "banner", "link", "strike", "hold"]);
  expect(Object.keys(w.setUp.switches)).toEqual([
    "sign_ups",
    "buying",
    "new_games",
    "ai_game_check",
    "ai_send_back",
    "ai_auto_hide",
    "ai_help",
  ]);
  expect(Object.keys(w.secondYes.asks)).toEqual(["for_good", "sign_ups", "buying", "refund", "ai_limit"]);
  expect(Object.keys(w.how.first)).toEqual(["games", "reports", "held", "care", "safety", "set_up"]);
});

it("promises no cover for what waits for the Owner while they are away", () => {
  const stays = "Child safety, Leads and the AI limit still wait for ";
  const { away } = w.desk;
  expect([away.ownLine("Sam"), w.owner.away.line("Sam")]).toEqual(
    Array(2).fill(`Sam answers day-to-day questions. ${stays}you.`),
  );
  expect(away.cover("Ava", "January 4")).toBe(
    `Ava is away until January 4. Answer day-to-day questions. ${stays}them.`,
  );
  expect(away.other("Ava", "January 4", "Sam")).toBe("Ava is away until January 4. Sam answers day-to-day questions.");
});

it("uses the drawn words the spec quotes", () => {
  expect(w.signIn.wrong).toBe("Those numbers didn't work. They change every 30 seconds, so type the new ones.");
  expect([w.signIn.out.title, w.signIn.out.go]).toEqual(["You're not on staff any more", "Go to Ruken"]);
  expect(w.signIn.setUp.cant + " " + w.signIn.setUp.type).toBe("On this phone, or can't scan it? Type a code instead");
  expect([w.finding.sure, w.finding.fairly, w.finding.unsure]).toEqual(["Sure", "Fairly sure", "Not sure"]);
  expect([w.held.show, w.held.keep, w.held.blur, w.held.keepHidden, w.held.putBack]).toEqual([
    "Let it show",
    "Keep it out",
    "Blur it again",
    "Keep it hidden",
    "Put it back",
  ]);
  expect([w.lookAgain.go.page.change, w.lookAgain.go.page.keep]).toEqual(["Put the page back up", "Keep it down"]);
  expect([w.messageCase.player, w.messageCase.maker]).toEqual(["A player's message", "A maker's answer"]);
  expect([w.account.onStaff, w.shell.left, w.shell.alone]).toEqual([
    "Take them off staff first",
    "Someone who left",
    "done alone",
  ]);
  expect([w.team.adding.lead, w.person.lead]).toEqual([
    "Only the owner can make a Lead",
    "Only the owner can pause or take off a Lead.",
  ]);
  expect([w.firstWeek.aloneAsk("Ada"), w.lookOver.title("Ada")]).toEqual([
    "Let Ada work alone?",
    "Look over Ada's call",
  ]);
  expect([w.desk.brief.title, w.desk.solo.title, w.owner.only, w.owner.services.plan]).toEqual([
    "Waiting now",
    "While it's just you",
    "Only you",
    "Free plan",
  ]);
});

it("names the button in Our AI on the Desk as it is there", () => {
  const { stopped } = w.ai;
  for (const [lane, name] of Object.entries(stopped.again))
    expect(w.desk.stopped[lane as keyof typeof stopped.again], lane).toContain(`press "${name}" in Our AI.`);
});

it("counts one thing as one", () => {
  expect([w.desk.waits(1), w.desk.waits(2)]).toEqual(["1 thing needs a person.", "2 things need a person."]);
  expect([0, 1, 2].map(w.standing.count)).toEqual(["No strikes", "1 strike", "2 strikes"]);
  expect([w.standing.days(1), w.standing.days(7)]).toEqual(["1 day", "7 days"]);
  expect([w.queue.allTaken(1), w.queue.allTaken(3)]).toEqual(["It's yours.", "3 are yours."]);
  expect([w.pageCase.by(1), w.pageCase.by(3)]).toEqual(["Reported by 1 person", "Reported by 3 people"]);
  expect([w.held.allKept(1), w.held.allKept(2)]).toEqual([
    "1 kept out. We told its owner why.",
    "2 kept out. We told their owners why.",
  ]);
});

it("leaves no word empty and drops no value it is given", () => {
  for (const { at, text } of read) expect(text.trim(), at).not.toBe("");
  for (const { at, value } of all) {
    if (typeof value === "string") continue;
    expect(value.length, at).toBeGreaterThan(0);
    const inputs = Array.from({ length: value.length }, (_, i) => "value" + i);
    for (const input of inputs) expect(value(...inputs), at).toContain(input);
  }
});

it("draws a person's address with the @", () => {
  expect(w.shell.address("ada")).toBe("ruken.io/@ada");
  // Ruken's own pages have no @.
  for (const { at, text } of read)
    expect(text.replace(/ruken\.io\/(?:@|join\b|staff\b)/g, ""), at).not.toContain("ruken.io/");
});

it("never says how long an answer takes, and says they for everyone", () => {
  for (const { at, text } of read) {
    expect(text, at).not.toMatch(/\b(?:within|in) (?:a|an|\d+) (?:minute|hour|day|week)s?\b/i);
    expect(text, at).not.toMatch(/\b(?:he|she|him|his|hers?)\b/i);
  }
});

it("stays out of the words every page loads", () => {
  for (const key of ["signIn", "desk", "standing", "secondYes.asks", "switches"]) expect(en).not.toHaveProperty(key);
});

// Its reporter picks one, staff pick one, and its owner is told one, so all three name the same thing.
it("says each reason about a page the same to its reporter, to staff and to its owner", () => {
  const { pageReport, takenDown } = pickProfileWords(),
    staff = pageDownReasons("en");
  expect(pageReasons("en")).toMatchObject(pageReport.reasons);
  // What can't wait is a reason to report a page, and its owner is never told that one was given.
  expect(Object.keys(pageReasons("en")).slice(0, 3)).toEqual(["child_harm", "private_picture", "danger"]);
  expect(Object.keys(staff)).toEqual(Object.keys(takenDown.reasons));
  expect(
    Object.keys(staff).map(reason => [staff[reason], takenDown.reasons[reason as keyof typeof takenDown.reasons]]),
  ).toEqual([
    ["It's not OK for kids", "It wasn't OK for kids."],
    ["It's mean or hateful", "It was mean or hateful."],
    ["It's pretending to be someone else", "It pretended to be someone else."],
    ["A link goes somewhere bad", "A link went somewhere bad."],
    ["Something else", "It had something we don't allow."],
  ]);
});
