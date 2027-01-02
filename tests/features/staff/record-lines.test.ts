import { expect, it } from "bun:test";
import { STRIKE_REASONS } from "../../../src/features/accounts/accounts.browser.ts";
import { REFUSAL_REASONS } from "../../../src/features/profiles/checks.ts";
import { KINDS } from "../../../src/features/staff/rooms/asks.ts";
import { ASKED_IN, codesFor, DID, fileOf, told, type RoomLine } from "../../../src/features/staff/record-lines.ts";
import { pickStaffWords } from "../../../src/lib/words/staff/index.ts";
import { pickProfileWords } from "../../../src/lib/words/profiles/index.ts";
import { presses } from "./presses.ts";

const w = pickStaffWords();
const line = (rest: Partial<RoomLine> = {}): RoomLine => ({
  id: "line-id",
  at: "2026-12-22T15:40:12.000Z",
  actor: "person",
  actorName: "Theo",
  photo: null,
  job: "checker",
  action: "game.take_down",
  room: "games",
  why: null,
  doneAlone: false,
  about: { kind: "game", name: "Rain Cats" },
  reasons: [],
  ...rest,
});
/** Reads a file back as a spreadsheet does: cells in quotes, with a comma between them. */
const cells = (file: string) =>
  file
    .replace(/^\uFEFF/, "")
    .trimEnd()
    .split("\r\n")
    .map(row => [...row.matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map(([, cell]) => cell!.replaceAll('""', '"')));

it("has a sentence for every line a press writes today", () => {
  const actions = presses.flatMap(({ lines }) => Object.keys(lines));
  expect(actions.filter(action => !Object.hasOwn(DID, action))).toEqual([]);
});

it.each([
  [{}, "Theo took Rain Cats down"],
  [{ action: "game.look" }, "Theo opened Rain Cats to play it"],
  [{ action: "game.send_back", about: { kind: "game", name: null } }, "Theo sent a game back"],
  [{ action: "game.store_off" }, "Theo turned off the store of Rain Cats"],
  [
    { actor: "system", actorName: null, job: null, action: "game.move" },
    "Ruken moved Rain Cats to a studio, as its maker asked",
  ],
  [{ action: "game.store_on", about: { kind: "game", name: null } }, "Theo turned on the store of a game"],
  [
    { action: "report.post.leave_up", about: { kind: "answer", name: "Rain Cats" } },
    "Theo kept a maker's answer on Rain Cats up",
  ],
  [
    { action: "report.post.leave_up", actorName: "Ava", about: { kind: "review", name: "Bog Bash" } },
    "Ava kept a review of Bog Bash up",
  ],
  [{ action: "report.post.leave_up", about: { kind: "reply", name: null } }, "Theo kept a reply up"],
  [{ action: "report.post.take_down", about: { kind: "talk", name: null } }, "Theo took a talk down"],
  [
    { action: "report.post.open", about: { kind: "review", name: "Bog Bash" } },
    "Theo opened a review of Bog Bash while it was down",
  ],
  [
    { action: "report.message.take_down", about: { kind: "message", name: "Rain Cats" } },
    "Theo took a help message about Rain Cats down",
  ],
  [{ action: "report.page.take_down", about: { kind: "page", name: "Fern" } }, "Theo took the page of Fern down"],
  [{ action: "report.page.leave_up", about: { kind: "page", name: null } }, "Theo kept a page up"],
  [
    { action: "report.take", about: { kind: "page", name: "Fern" } },
    "Theo started looking at the reports on the page of Fern",
  ],
  [
    { action: "report.take", about: { kind: "game", name: "Rain Cats" } },
    "Theo started looking at the reports on Rain Cats",
  ],
  [{ action: "held.keep_out", about: { kind: "photo", name: null } }, "Theo kept a picture out"],
  [{ action: "held.keep_out", about: { kind: "banner", name: null } }, "Theo kept a banner out"],
  [{ action: "held.show", about: { kind: "link", name: null } }, "Theo let a link show"],
  [{ action: "held.keep_hidden", about: { kind: "reply", name: null } }, "Theo kept a reply hidden"],
  [{ action: "held.put_back", about: { kind: "review", name: "Bog Bash" } }, "Theo put a review of Bog Bash back"],
  [
    { actor: "system", actorName: null, job: null, action: "post.hide", about: { kind: "review", name: "Bog Bash" } },
    "Ruken hid a review of Bog Bash until a person looks",
  ],
  [
    { action: "child_safety.lock", about: { kind: "photo", name: null } },
    "Theo locked a picture: it could harm a child",
  ],
  [{ action: "child_safety.lock", about: { kind: "reply", name: null } }, "Theo locked a reply: it could harm a child"],
  [
    { action: "child_safety.lock", about: { kind: "clip", name: null } },
    "Theo locked a clip of a game: it could harm a child",
  ],
  [
    { action: "child_safety.lock", about: { kind: "game_picture", name: null } },
    "Theo locked a picture of a game: it could harm a child",
  ],
  [{ action: "child_safety.open", about: { kind: "child_safety", name: null } }, "Theo opened a child safety case"],
  [
    { action: "child_safety.show", about: { kind: "child_safety", name: null } },
    "Theo looked at what a child safety case holds",
  ],
  [{ action: "child_safety.report", about: { kind: "child_safety", name: null } }, "Theo reported a child safety case"],
  [
    { action: "child_safety.not_harm", about: { kind: "child_safety", name: null } },
    "Theo said a child safety case isn't harm",
  ],
  [
    {
      actor: "system",
      actorName: null,
      job: null,
      action: "child_safety.clear",
      about: { kind: "child_safety", name: null },
    },
    "Ruken cleared the details of a child safety case that wasn't harm",
  ],
  [{ action: "held.keep_hidden", about: { kind: "reply", name: null } }, "Theo kept a reply hidden"],
  [{ action: "held.put_back", about: { kind: "review", name: "Bog Bash" } }, "Theo put a review of Bog Bash back"],
  [
    { actor: "system", actorName: null, job: null, action: "post.hide", about: { kind: "review", name: "Bog Bash" } },
    "Ruken hid a review of Bog Bash until a person looks",
  ],
  [{ action: "held.seen", about: { kind: "account", name: "Fern" } }, "Theo looked at how much Fern posted"],
  [
    { action: "held.care_write", about: { kind: "account", name: "Fern" } },
    "Theo sent Fern our message about help lines",
  ],
  [{ action: "held.care_leave", about: { kind: "reply", name: null } }, "Theo looked at a reply and sent no message"],
  [
    { action: "listing.look", about: { kind: "extra", name: "Rain Cats" } },
    "Theo opened an extra of Rain Cats to play it",
  ],
  [{ action: "listing.accept", about: { kind: "extra", name: "Rain Cats" } }, "Theo let an extra of Rain Cats in"],
  [{ action: "listing.send_back", about: { kind: "achievement", name: null } }, "Theo sent an achievement back"],
  [{ action: "account.miss", about: null }, "Theo looked for a phone number nobody has"],
  [{ action: "sign_in.terminal", about: null }, "Theo typed a staff command on their computer"],
  [{ actorName: null, action: "sign_in", about: null }, "Someone who left signed in"],
  [{ actor: "system", actorName: null, job: null, action: "game.let_in" }, "Ruken let Rain Cats in"],
  [
    { actor: "system", action: "sign_in.reset", about: { kind: "account", name: "Ava" } },
    "The owner's code app was reset by the reset job",
  ],
  [
    { actor: "ai", actorName: null, job: null, action: "ai.decide", about: { kind: "review", name: "Bog Bash" } },
    "Our AI looked at a review of Bog Bash",
  ],
  [{ action: "ai.spot_check", about: null, agreed: true }, "Theo agreed with the AI"],
  [{ action: "ai.spot_check", about: null, agreed: false }, "Theo disagreed with the AI"],
  [
    { action: "staff.look_over", about: { kind: "account", name: "Sam" }, agreed: true },
    "Theo agreed with the call of Sam",
  ],
  [
    { action: "staff.look_over", about: { kind: "account", name: "Sam" }, agreed: false },
    "Theo disagreed with the call of Sam",
  ],
  [
    { actor: "ai", actorName: null, job: null, action: "ai.over", room: "ai", about: null },
    "Our AI cost more than expected, so that work stopped",
  ],
  [
    { actor: "ai", actorName: null, job: null, action: "ai.refused", room: "ai", about: null },
    "Our AI gave no answer we could use 5 times in a row",
  ],
  [
    { actor: "ai", actorName: null, job: null, action: "ai.stopped", room: "ai", about: null },
    "Our AI and our free checker were turned away, so nothing checked new posts",
  ],
  [{ action: "ai.limit", about: null, cents: 40_050 }, "Theo set the AI limit to $400.50"],
  [{ action: "ai.again", room: "ai", about: null }, "Theo started the AI again"],
  [{ action: "switch.off", about: { kind: "switch", name: "sign_ups" } }, "Theo turned off: New sign-ups"],
  [
    { action: "switch.on", about: { kind: "switch", name: "ai_send_back" } },
    "Theo turned on: The AI sends back games with a plain problem",
  ],
  [{ action: "switch.off", about: { kind: "switch", name: "payouts" } }, "Theo turned off: Payouts"],
  [{ action: "switch.off", about: { kind: "switch", name: "live_streams" } }, "Theo turned off: Live streams"],
  [{ action: "switch.off", about: { kind: "switch", name: "gone_since" } }, "Theo turned off: a switch"],
  [
    { action: "ask.make", room: "set_up", about: { kind: "switch", name: "sign_ups" } },
    "Theo asked for a second yes: turn new sign-ups back on",
  ],
  [
    { action: "ask.make", room: "set_up", about: { kind: "switch", name: "buying" } },
    "Theo asked for a second yes: turn buying back on",
  ],
  [
    { action: "ask.make", room: "set_up", about: { kind: "switch", name: "payouts" } },
    "Theo asked for a second yes: turn payouts back on",
  ],
  [
    { action: "ask.make", room: "safety", about: { kind: "account", name: "Dana" } },
    "Theo asked for a second yes: close the account of Dana for good",
  ],
  [
    { action: "ask.refuse", room: "safety", about: { kind: "account", name: "Dana" } },
    "Theo said no: close the account of Dana for good",
  ],
  [
    { action: "ask.take_back", room: "find", about: { kind: "account", name: null } },
    "Theo took back an ask: refund someone who left",
  ],
  [
    { action: "refund.ask", room: "find", about: { kind: "account", name: "Dana" } },
    "Theo asked for a second yes: refund Dana",
  ],
  [{ action: "refund.done", about: { kind: "account", name: "Dana" } }, "Theo refunded Dana"],
  [{ action: "refund.also", about: { kind: "account", name: "Dana" } }, "Theo also pressed refund for Dana"],
  [
    { action: "refund.refused", about: { kind: "account", name: "Dana" } },
    "Theo tried to refund Dana, but the payment couldn't go back",
  ],
  [{ action: "month.check", about: { kind: "month", name: "2026-11" } }, "Theo checked November 2026 against Coinflow"],
  [
    { action: "ask.make", about: { kind: "month", name: "2026-11" } },
    "Theo asked for a second yes: close November 2026",
  ],
  [
    { action: "month.file", about: { kind: "month", name: "2026-11" } },
    "Theo saved the books of November 2026 as a file",
  ],
  [{ action: "month.final", about: { kind: "month", name: "2026-11" } }, "Theo said yes to closing November 2026"],
  [{ action: "dispute.fight", about: { kind: "dispute", name: null } }, "Theo sent Coinflow an answer to a dispute"],
  [
    { action: "ask.make", about: { kind: "dispute", name: null } },
    "Theo asked for a second yes: give back the money of a dispute",
  ],
  [
    { action: "dispute.give_back", about: { kind: "dispute", name: null } },
    "Theo said yes to giving back the money of a dispute",
  ],
  [{ action: "ask.make", about: { kind: "money_fix", name: null } }, "Theo asked for a second yes: a fix of the books"],
  [
    { action: "ask.make", about: { kind: "money_odd", name: null } },
    "Theo asked for a second yes: a fix of something that doesn't fit the books",
  ],
  [{ action: "ask.make", about: null, room: "money" }, "Theo asked for a second yes: something about money"],
  [{ action: "money.fix", about: { kind: "money_fix", name: null } }, "Theo said yes to a fix of the books"],
  [
    { action: "money.fix", about: { kind: "maker_fix", name: "Marsh Co." } },
    "Theo said yes to a fix of Marsh Co.'s statement",
  ],
  [{ action: "money.fix", about: { kind: "maker_fix", name: null } }, "Theo said yes to a fix of a maker's statement"],
  [
    { action: "money.fix", about: { kind: "money_odd", name: null } },
    "Theo said yes to a fix of something that doesn't fit the books",
  ],
  [
    { action: "ask.make", about: { kind: "maker_fix", name: "Marsh Co." } },
    "Theo asked for a second yes: a fix of Marsh Co.'s statement",
  ],
  [
    { action: "ask.make", about: { kind: "payday", name: "2026-12-15" } },
    "Theo asked for a second yes: start the payday of December 15, 2026",
  ],
  [
    { action: "payday.approve", about: { kind: "payday", name: "2026-12-15" } },
    "Theo said yes to the payday of December 15, 2026",
  ],
  [
    { action: "payday.stop", about: { kind: "payday", name: "2026-12-15" } },
    "Theo stopped the payday of December 15, 2026",
  ],
  [{ action: "payday.approve", about: { kind: "payday", name: null } }, "Theo said yes to a payday"],
  [{ action: "money.confirm", about: { kind: "account", name: "Dana" } }, "Theo asked Dana to confirm a new wallet"],
  [
    { action: "ask.make", about: { kind: "cash_out", name: null } },
    "Theo asked for a second yes: cash out Ruken's share",
  ],
  [{ action: "cash_out.approve", about: { kind: "cash_out", name: null } }, "Theo said yes to a cash-out by Ruken"],
  [{ action: "cash_out.stop", about: { kind: "cash_out", name: null } }, "Theo stopped a cash-out by Ruken"],
  [
    { action: "ask.make", about: { kind: "ruken_way", name: null } },
    "Theo asked for a second yes: change where Ruken's money goes",
  ],
  [
    { action: "cash_out.way", about: { kind: "ruken_way", name: null } },
    "Theo said yes to another place for Ruken's money",
  ],
  [{ action: "cash_out.keep", about: { kind: "ruken_reserve", name: null } }, "Theo changed what Ruken keeps back"],
  [{ action: "payout.look", about: { kind: "payout", name: null } }, "Theo asked Coinflow about a payout"],
  [
    { action: "ask.make", about: { kind: "payout", name: null } },
    "Theo asked for a second yes: write down what Coinflow said about a payout",
  ],
  [
    { action: "payout.said", about: { kind: "payout", name: null } },
    "Theo said yes to what Coinflow said about a payout",
  ],
  [{ action: "hold.make", about: { kind: "hold", name: null } }, "Theo held money of a studio"],
  [
    { action: "hold.make", about: { kind: "hold", name: "Fern" }, cents: 40_400, accounts: 0 },
    "Theo held $404.00 of Fern",
  ],
  [
    { action: "hold.make", about: { kind: "hold", name: "Fern" }, cents: 40_400, accounts: 1 },
    "Theo held $404.00 that 1 account brought to Fern",
  ],
  [
    { action: "ask.make", about: { kind: "hold", name: "Fern" }, cents: 40_400, accounts: 3 },
    "Theo asked for a second yes: end the hold on $404.00 that 3 accounts brought to Fern",
  ],
  [
    { action: "ask.make", about: { kind: "hold", name: "Fern" }, cents: 40_400, accounts: 3, end: "pay" },
    "Theo asked for a second yes: pay $404.00 that 3 accounts brought to Fern",
  ],
  [
    { action: "ask.make", about: { kind: "hold", name: "Fern" }, cents: 40_400, accounts: 0, end: "fake" },
    "Theo asked for a second yes: send $404.00 of Fern back to the pool",
  ],
  [
    { action: "hold.pay", about: { kind: "hold", name: "Fern" }, cents: 40_400, accounts: 3 },
    "Theo said $404.00 that 3 accounts brought to Fern can be paid",
  ],
  [
    { action: "hold.fake", about: { kind: "hold", name: null }, cents: 40_400, accounts: 3 },
    "Theo sent $404.00 that 3 accounts brought to someone who left back to the pool",
  ],
  [{ action: "question.answer", about: { kind: "account", name: "Fern" } }, "Theo answered a money question of Fern"],
  [{ action: "owner.away", about: null, agreed: true }, "Theo went away"],
  [{ action: "owner.away", about: null, agreed: false }, "Theo came back"],
  [{ action: "letter.answer", about: { kind: "letter", name: null } }, "Theo answered a message to Ruken"],
  [{ action: "owner.invite", about: null, agreed: true }, "Theo made an invite link"],
  [{ action: "owner.invite", about: null, agreed: false }, "Theo turned an invite link off"],
  [{ action: "owner.let_in", about: { kind: "account", name: "Fern" } }, "Theo let Fern in from the wait list"],
  [
    { action: "ask.make", room: "ai", about: null, cents: 60_000 },
    "Theo asked for a second yes: raise the AI limit to $600.00",
  ],
  [{ action: "account.open", about: { kind: "account", name: null } }, "Theo opened the account of someone who left"],
  [
    { action: "account.details", about: { kind: "account", name: null } },
    "Theo looked at the details of someone who left",
  ],
  [{ action: "account.whose", about: { kind: "account", name: "Dana" } }, "Theo asked whose plays they were: Dana"],
  [{ action: "account.whose", room: "money", about: { kind: "account", name: "Dana" } }, "Theo asked who paid: Dana"],
  [{ action: "account.ban", about: { kind: "account", name: "Dana" } }, "Theo closed the account of Dana for good"],
  [
    { action: "staff.add", gave: "read_only", about: { kind: "account", name: "Kai" } },
    "Theo added Kai to staff: Read only",
  ],
  [
    { action: "staff.untick", gave: "set_up", about: { kind: "account", name: "Kai" } },
    "Theo took a tick from Kai: Set up",
  ],
  [{ action: "staff.job", gave: "toString", about: { kind: "account", name: "Kai" } }, "Theo changed the job of Kai"],
  [{ action: "constructor", about: { kind: "toString", name: null } }, "Theo · constructor"],
] as [Partial<RoomLine>, string][])("says %j", (rest, said) => {
  expect(told(line(rest), w).said).toBe(said);
});

it("knows the kind of ask by the room its line is under, or by what it is about", () => {
  for (const [kind, { room, money }] of Object.entries(KINDS))
    expect(ASKED_IN[room]).toBe(room === "set_up" || money ? undefined : (kind as (typeof ASKED_IN)[string]));
});

it("says why, with the words of the reasons that were picked", () => {
  const why = (rest: Partial<RoomLine>) => told(line(rest), w).why;
  expect(why({ why: "Full of ads" })).toBe("Full of ads");
  // A "·" or a comma follows it, so its own full stop goes.
  expect(why({ why: "Copied from another game. " })).toBe("Copied from another game");
  expect(why({ why: "Is it theirs?" })).toBe("Is it theirs?");
  expect(why({ reasons: [{ code: "scam" }] })).toBe("It's a scam or asks for passwords");
  expect(why({ reasons: [{ code: "spam" }] })).toBe("It's spam");
  // A page's reasons are the ones members pick from.
  for (const [code, said] of Object.entries(pickProfileWords().pageReport.reasons))
    expect(why({ about: { kind: "page", name: "Fern" }, reasons: [{ code }] })).toBe(said);
  expect(
    why({
      reasons: [
        { part: "name", code: "rude" },
        { part: "about", code: "something_else" },
      ],
    }),
  ).toBe("It's rude (Name), Something else (About)");
  expect(why({ why: "About: Show more.", reasons: [{ part: "about", code: "something_else" }] })).toBe(
    "About: Show more, Something else (About)",
  );
  expect(why({ reasons: [{ part: "name", code: "rude" }] })).not.toBe("rude");
  // The list for strikes has words of its own for the same codes.
  expect(
    why({ about: { kind: "account", name: "Dana" }, why: "Asked for a password.", reasons: [{ code: "scam" }] }),
  ).toBe("Asked for a password, A scam or stealing info");
  for (const code of STRIKE_REASONS)
    expect(why({ about: { kind: "account", name: "Dana" }, reasons: [{ code }] })).toBe(w.standing.reasons[code]);
  expect(why({ reasons: [{ code: "toString" }] })).toBe("toString");
  expect(
    why({
      about: { kind: "extra", name: "Rain Cats" },
      reasons: [{ code: "rude" }, { code: "stays_locked" }, { code: "something_else" }],
    }),
  ).toBe("It's rude, It doesn't unlock, Something else");
  expect(why({ about: { kind: "achievement", name: "Rain Cats" }, reasons: [{ code: "never_comes" }] })).toBe(
    "The game doesn't send it",
  );
  for (const code of REFUSAL_REASONS) expect(why({ reasons: [{ code }] })).toBe(w.held.reasons[code]);
});

it("finds the actions and the things that words name, as a code or as a line says it", () => {
  const actions = (typed: string) => codesFor(typed, w).actions,
    kinds = (typed: string) => codesFor(typed, w).kinds;
  const down = [
    "game.take_down",
    "report.game.take_down",
    "report.post.take_down",
    "report.message.take_down",
    "report.page.take_down",
    "report.take_down",
  ];
  expect(actions("took down")).toEqual(down);
  expect(actions("  Take_DOWN ")).toEqual(down);
  expect(actions("sent back")).toEqual(["game.send_back", "listing.send_back", "hold.fake"]);
  expect(actions("signed in")).toEqual(["sign_in"]);
  expect(actions("asked who paid")).toEqual(["account.whose"]);
  expect([actions("agreed with the AI"), actions("disagreed with the AI")]).toEqual([
    ["ai.spot_check"],
    ["ai.spot_check"],
  ]);
  expect([kinds("review"), kinds("maker's answer"), kinds("account")]).toEqual([["review"], ["answer"], ["account"]]);
  // A name is no action: a match starts where a word does.
  for (const none of ["Rain", "Rain Cats", "ook down", "@account", "%", "_", ""])
    expect(codesFor(none, w), none).toEqual({ actions: [], kinds: [] });
  // Not every account is somebody who left.
  expect(kinds("someone who left")).toEqual([]);
});

it("puts each line in the file as the screen shows it, and no id", () => {
  const file = fileOf(
    [
      line({ why: 'Said "copied",\nthen left', doneAlone: true }),
      line({ actor: "ai", actorName: null, job: null, about: { kind: "review", name: "Rain Cats" } }),
    ],
    w,
  );
  expect(file.startsWith('\uFEFF"When","Who","Job","What","Room","About","Why","Done alone"\r\n')).toBe(true);
  expect(cells(file)).toEqual([
    ["When", "Who", "Job", "What", "Room", "About", "Why", "Done alone"],
    [
      "2026-12-22T15:40:12.000Z",
      "Theo",
      "Checker",
      "Theo took Rain Cats down",
      "To check",
      "Rain Cats",
      'Said "copied", then left',
      "done alone",
    ],
    [
      "2026-12-22T15:40:12.000Z",
      "Our AI",
      "",
      "Our AI took a review of Rain Cats down",
      "To check",
      "a review of Rain Cats",
      "",
      "",
    ],
  ]);
  expect(file).not.toContain("line-id");
});

it("leaves no cell a spreadsheet would run", () => {
  const signs = [
    "=",
    "+",
    "-",
    "@",
    "\t=",
    "\r=",
    "\n=",
    " =",
    '"=',
    "'=",
    "＝",
    "＋",
    "－",
    "＠",
    "ok;=",
    "ok; @",
    "ok,=",
    "ok\t+",
    "\u2028=",
    "\0=",
  ];
  for (const sign of signs) {
    const said = sign + 'HYPERLINK("http://x.example","Open")';
    const file = fileOf([line({ why: said, actorName: said, about: { kind: "game", name: said } })], w);
    expect(file.split("\r\n")).toHaveLength(3);
    const [, row] = cells(file);
    expect(row).toHaveLength(8);
    // However it is split: on this file's commas, or on the semicolon or tab another language's spreadsheet splits on.
    for (const cell of [...row!, ...file.split(/[;,\t\r\n]/)])
      expect(cell, JSON.stringify(sign)).not.toMatch(/^[\s"'\uFEFF]*(?<!')[=+\-@＝＋－＠]/);
  }
});
