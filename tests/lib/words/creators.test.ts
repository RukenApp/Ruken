// The words about fan clips and streams are complete before any of their pages is built (spec 2026-12-22 slice 10a), so each unit finds its own here.
import { expect, it } from "bun:test";
import {
  CHANNEL_ANSWERS,
  CLIP_FAILED,
  LOOK_WHY,
  NOTICE_KINDS,
  PERSON_WHY,
  POST_REPORTS,
} from "../../../src/features/creators/states.ts";
import { words as en } from "../../../src/lib/words/en.ts";
import { pickCreatorsWords } from "../../../src/lib/words/creators/index.ts";
import { pickCreatorDeskWords } from "../../../src/lib/words/creatordesk/index.ts";

const creators = pickCreatorsWords(),
  desk = pickCreatorDeskWords();

type Leaf = { at: string; value: string | ((...inputs: unknown[]) => string) };
const leaves = (value: unknown, at: string): Leaf[] =>
  typeof value !== "object" || value === null
    ? [{ at, value: value as Leaf["value"] }]
    : Object.entries(value).flatMap(([key, inner]) => leaves(inner, at ? `${at}.${key}` : key));
/** Words whose second input is the number their form goes by, not something they say. */
const COUNTED = /clip\.(?:watched|tapped|likes)$/;
/** Every word as it's read, with "value0", "value1" and so on where it takes something. How long ago has its own test (grammar.test.ts). */
const read = (value: unknown, at = "") =>
  leaves(value, at)
    .filter(leaf => leaf.at !== "feed.ago")
    .map(leaf => {
      const inputs =
        typeof leaf.value === "string" ? [] : Array.from({ length: leaf.value.length }, (_, i) => "value" + i);
      return {
        at: leaf.at,
        inputs: COUNTED.test(leaf.at) ? inputs.slice(0, 1) : inputs,
        text: typeof leaf.value === "string" ? leaf.value : leaf.value(...inputs),
      };
    });
const people = read(creators),
  staff = read(desk);
/** Where people read a word like this. */
const where = (like: RegExp) => people.filter(({ text }) => like.test(text)).map(({ at }) => at);

it("gives English for a language they lack, and stays out of the words every page loads", () => {
  expect(pickCreatorsWords("zz")).toBe(creators);
  expect(pickCreatorDeskWords("zz")).toBe(desk);
  expect(JSON.stringify(en)).not.toMatch(/fan clip/i);
});

it("leaves no word empty and drops no value it is given", () => {
  for (const { at, inputs, text } of [...people, ...staff]) {
    expect(text.trim(), at).not.toBe("");
    for (const input of inputs) expect(text, at).toContain(input);
  }
});

it("counts one thing as one", () => {
  const { tile, clip, maker, post } = creators;
  expect([
    tile.count(1),
    tile.count(4),
    clip.watched("1", 1),
    clip.watched("2,310", 2310),
    clip.tapped("1", 1),
    clip.tapped("184", 184),
    clip.likes("1", 1),
    clip.likes("96", 96),
  ]).toEqual([
    "1 fan clip",
    "4 fan clips",
    "Watched once",
    "Watched 2,310 times",
    "Play tapped once",
    "Play tapped 184 times",
    "1 like",
    "96 likes",
  ]);
  expect([0, 1, 12].map(maker.up)).toEqual(["None yet.", "1 clip is up.", "12 clips are up."]);
  expect(maker.both.hidden(1)).toBe("Off. The clip is hidden and streams don't show. Turn it on and they show again.");
  expect(maker.both.hidden(12)).toBe(
    "Off. The 12 clips are hidden and streams don't show. Turn it on and they show again.",
  );
  expect([post.file.is(1, 40), post.file.is(0, 8), post.file.is(2, 0), post.file.is(1, 1), post.file.is(0, 0)]).toEqual(
    ["It's 1 minute 40 seconds", "It's 8 seconds", "It's 2 minutes", "It's 1 minute 1 second", "It's 0 seconds"],
  );
  expect([
    desk.report.reported(1),
    desk.report.reported(9),
    desk.report.by("rosaplays", "1"),
    desk.report.by("rosaplays", "1,900"),
  ]).toEqual([
    "Reported by 1 account",
    "Reported by 9 accounts",
    "By rosaplays · watched once",
    "By rosaplays · watched 1,900 times",
  ]);
});

it("has a word for everything a clip, a stream, a channel and a report can be", () => {
  const keys = (of: object) => Object.keys(of).sort(),
    all = (...lists: (readonly string[])[]) => [...new Set(lists.flat())].sort(),
    picked = all(POST_REPORTS);
  expect(Object.keys(creators.state)).toEqual([
    "draft",
    "making",
    "failed",
    "waiting",
    "shown",
    "sent-back",
    "asked-again",
    "taken-down",
    "hidden",
    "checking",
  ]);
  // What our AI says, and what a person can pick.
  expect(keys(creators.why)).toEqual(all(LOOK_WHY, PERSON_WHY));
  // After a report a person can also say that it is something else.
  expect(keys(desk.report.why)).toEqual(all(PERSON_WHY, ["other"]));
  expect(keys(creators.broke)).toEqual(all(CLIP_FAILED));
  expect([keys(creators.report.reasons.clip), keys(creators.report.reasons.stream), keys(desk.report.reasons)]).toEqual(
    [picked, picked, picked],
  );
  expect(keys(creators.notice)).toEqual(all(NOTICE_KINDS, ["of"]));
  expect([keys(creators.channel.is), keys(creators.places)]).toEqual([
    ["linked", "none", "not-here", "on-air", "stopped"],
    ["kick", "twitch"],
  ]);
  // Live there and not here: by the game, or by what the place says of the stream. The other answers need no reason.
  const plain: readonly string[] = ["live", "not_live", "gone", "down"];
  expect(keys(creators.home.notHereWhy)).toEqual(
    all(
      ["game"],
      CHANNEL_ANSWERS.filter(answer => !plain.includes(answer)),
    ),
  );
  expect([keys(desk.switches), keys(desk.childSafety.goes), keys(desk.childSafety.went)]).toEqual([
    ["fan_clips", "live_streams"],
    ["deleted", "ended", "sent_back", "shown", "taken_down"],
    ["deleted", "ended", "sent_back", "shown", "taken_down"],
  ]);
});

it("promises no time", () => {
  for (const { at, text } of people)
    expect(text, at).not.toMatch(
      /\bsoon\b|\bwithin\b|\bshortly\b|\bin (\d|value|an? |a few )|\bby (tomorrow|tonight)/i,
    );
  // A retry date never promises that a look will finish or that a break will be over.
  expect(where(/tomorrow/)).toEqual(["post.rest", "post.limit.day", "post.limit.everyone", "post.file.daily"]);
  expect(creators.post.rest).toBe("Fan clips are taking a break. Try again tomorrow.");
  expect(creators.post.file.daily).toBe("You've added 5 videos to this clip today. Try again tomorrow.");
});

it("never says, or hints, why a post is being checked", () => {
  expect([creators.state.checking, creators.channel.off, creators.notice.streams_stopped]).toEqual([
    "We're checking this clip",
    "Your streams don't show on Ruken right now.",
    "Your streams don't show on Ruken right now.",
  ]);
  expect(creators.why).not.toHaveProperty("child");
  expect(creators.clip).not.toHaveProperty("checking");
  // Only whoever reports a post reads such a word.
  expect(where(/\block(ed|s)?\b|\bharm|\bchild|\billegal|\bpolice|\bcrime/i)).toEqual([
    "report.reasons.clip.child",
    "report.reasons.stream.child",
    "report.told",
  ]);
  // And someone who is blocked, or too young, reads the same.
  expect(where(/\bblock|\btoo young/i)).toEqual([]);
  expect(creators.post.game.no).toBe("You can't post a clip of this game");
  // Nor does a clip that its game doesn't show say which of the four it is, and no row in the inbox tells of it.
  expect([Object.keys(creators.clip.hidden), creators.clip.hidden.game("Moss Runner")]).toEqual([
    ["game", "ready", "else"],
    "Moss Runner doesn't show your clip right now, so nobody else sees it. If that changes, it's back by itself.",
  ]);
});

it("says that our AI looks at every clip, and of a person only after a report", () => {
  expect(creators.post.sent.line).toBe(
    "Our AI looks at every fan clip before others see it. We'll tell you in your inbox.",
  );
  expect(where(/\bpersons?\b|\bsomeone at Ruken|\bour (staff|team)\b/i)).toEqual([
    "channel.reported",
    "channel.unlink.keeps",
  ]);
  expect(where(/\bAI\b/)).toEqual(["clip.looks", "post.sent.line", "maker.both.on", "maker.clips.on"]);
});

it("speaks of nothing that is still shut", () => {
  const { tile, game, maker } = creators;
  for (const { at, text } of read({
    tile: tile.empty.clips,
    title: game.title.clips,
    mine: game.mine.clips,
    mineOff: game.mineOff.clips,
    maker: maker.clips,
    told: maker.told,
  }))
    expect(text, at).not.toMatch(/stream|Twitch|Kick|\blive\b/i);
  for (const { at, text } of read({
    tile: tile.empty.streams,
    title: game.title.streams,
    mine: game.mine.streams,
    mineOff: game.mineOff.streams,
    maker: maker.streams,
  }))
    expect(text, at).not.toMatch(/clip/i);
});

it("names nobody in what a shared link shows", () => {
  expect(creators.feed.preview).toEqual({ clip: "A fan clip on Ruken", stream: "A live stream on Ruken" });
});

it("tells staff what people read while a switch is off", () => {
  expect([desk.switches.fan_clips.theySee, desk.switches.live_streams.theySee]).toEqual([
    creators.post.closed,
    creators.channel.off,
  ]);
});

it("uses the words the spec proposed", () => {
  const { post, channel, clip, viewer, notice } = creators;
  expect([
    post.game.isOff("Moss Runner"),
    post.say.yours,
    creators.broke.too_slow,
    creators.broke.ours,
    creators.why.unsure.what,
    clip.hidden.ready,
    post.limit.day(5),
    post.limit.everyone,
    post.file.sample,
    creators.maker.music,
    post.say.money,
    post.file.tooBigLine("95 MB"),
    channel.line,
    channel.young,
    channel.unlink.keeps,
    channel.wrong.kept("Twitch"),
    creators.report.told,
    channel.reported,
    creators.home.how,
    viewer.first("Twitch"),
    viewer.narrow,
    notice.shown,
    notice.sent_back,
    notice.taken_down,
  ]).toEqual([
    "Moss Runner isn't taking fan clips",
    "Post only what you made and can share.",
    "This clip took too long to get ready. Try another one.",
    "We couldn't get this clip ready. Try again.",
    "We couldn't be sure about this one.",
    "Getting your clip ready again. Nobody else can see it right now.",
    "You've posted 5 clips today. Try again tomorrow.",
    "Lots of clips came in today. Try again tomorrow.",
    "Only Ruken's sample clips can be sent here.",
    "Turn this off if your game's music can't be shared.",
    "If this clip earns money, we can't pay you before you're 18.",
    "Fan clips can be up to 95 MB. Make it shorter or smaller, then try again.",
    "We show your live stream on Ruken, beside the game you're playing, with your name and how many are watching.",
    "You can link a stream when you're 18.",
    "We hide it now and delete it after 7 days. If a person still has to look at a stream of yours, we keep it until they have.",
    "You can't link that Twitch right now.",
    "You already told us this could harm a child. We're looking at it.",
    "Someone reported your stream, so a person looks at it first.",
    "Play the game on Ruken while you stream, and your stream shows up here.",
    "Twitch plays this, and may keep cookies on your device.",
    "Turn your phone sideways to watch here.",
    "Your fan clip is in the feed.",
    "We couldn't put your fan clip in the feed.",
    "Your fan clip came down.",
  ]);
});

it("leaves out what the owner cut, and any amount", () => {
  for (const { at, text } of [...people, ...staff]) {
    expect(text, at).not.toMatch(/Ruken AI|\blawyer|\battorney|\btax\b|\badviser/i);
    expect(text, at).not.toMatch(/\$\d|\b(he|she|him|his|her)\b/i);
  }
  // What creators earn is in the money words, but for one line that someone under 18 reads before they post.
  expect(where(/\bmoney\b|\bpay\b|\bearn/i)).toEqual(["post.say.money"]);
});
