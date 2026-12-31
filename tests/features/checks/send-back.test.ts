import gameReasons from "../../../src/features/checks/library/send-back-reasons.json" with { type: "json" };
import listings from "../../../src/features/checks/library/listing-reasons.json" with { type: "json" };
import { answering } from "../../../src/lib/server/answering.ts";
import { languages } from "../../../src/lib/words/index.ts";
import { addWords } from "../../../src/lib/words/languages.ts";
import { words as sentBack } from "../../../src/lib/words/sentback/en.ts";
import { describe, expect, it } from "bun:test";
import {
  isReasonFor,
  makerWords,
  partNoun,
  partsProblem,
  partTitle,
  reasonsFor,
  typedReasons,
} from "../../../src/features/checks/send-back.ts";
import { blot, lineRow } from "../../../src/features/record/lines.ts";
import type { Part as GamePart } from "../../../src/features/games/questions.ts";

// Staff send a game back part by part, each with a reason from a short list (spec 11.2). The words the maker reads
// are written once, in the library file, and pinned here.

const ALL_PARTS: GamePart[] = [
  "name",
  "one_line",
  "files",
  "plays_on",
  "upright_video",
  "wide_video",
  "age_rating",
  "other_websites",
  "about",
  "kind",
  "facts",
  "pictures",
  "release",
  "updates",
  "page_look",
];

/** Part, code, what staff choose, and what the maker reads ({name} is the game's name). */
const REASONS: [GamePart, string, string, string][] = [
  ["about", "rude", "It's rude.", "We can't show this on Ruken. It's rude. Write it again."],
  ["about", "not_this_game", "It's not about this game.", "What you wrote isn't about your game. Say what {name} is."],
  ["about", "ads", "It has links or ads.", "Take the links and ads out of what you wrote about {name}."],
  [
    "kind",
    "wrong_kind",
    "It's not that kind of game.",
    "{name} doesn't look like that kind of game to us. Pick the one that fits best.",
  ],
  [
    "kind",
    "wrong_tags",
    "Some don't fit the game.",
    "Some of what you picked doesn't fit {name}. Pick only what does.",
  ],
  [
    "facts",
    "languages",
    "It isn't in every language picked.",
    "We couldn't find every language you picked in {name}. Pick only the ones it's in.",
  ],
  [
    "pictures",
    "not_this_game",
    "They don't show the game.",
    "Your pictures need to show {name} being played. Add pictures of the game itself.",
  ],
  [
    "pictures",
    "not_allowed",
    "Something in them isn't allowed.",
    "Something in your pictures isn't allowed on Ruken. Take it out and add another.",
  ],
  ["facts", "players", "It doesn't play that way.", "{name} doesn't play the way you said. Pick how it really plays."],
  ["facts", "flashing_lights", "It has flashing lights.", "{name} has flashing lights. Say so, so players know."],
  [
    "facts",
    "wrong_facts",
    "Something picked isn't true.",
    "Something you picked isn't true of {name}. Pick only what is.",
  ],
  ["release", "wrong_day", "The day is wrong.", "Choose the day {name} comes out."],
  ["updates", "not_this_game", "It's not about this game.", "Write about what's new in {name}."],
  ["page_look", "not_allowed", "The banner isn't allowed.", "We can't show this banner on Ruken. Pick another."],
  ["name", "rude", "It's rude.", "We can't show this name on Ruken. It's rude. Pick another."],
  ["name", "not_this_game", "It's not this game's.", "This name belongs to a different game. Pick your own."],
  ["one_line", "rude", "It's rude.", "We can't show this line on Ruken. It's rude. Write another."],
  ["one_line", "not_this_game", "It's not this game's.", "This line isn't about your game. Say what {name} is."],
  ["files", "wont_start", "It doesn't start.", "Your game didn't start for us. Fix it on GitHub, then send it again."],
  [
    "files",
    "breaks",
    "It stops working.",
    "Your game stopped working while we played. Fix it on GitHub, then send it again.",
  ],
  [
    "files",
    "past_limit",
    "It goes past what we allow.",
    "Your game has too much in it for Ruken. Take some files out on GitHub, then send it again.",
  ],
  ["files", "pornography", "It's pornography.", "Ruken doesn't take pornography."],
  ["files", "gambling", "Gambling isn't allowed on Ruken.", "Gambling isn't allowed on Ruken."],
  ["files", "ads", "It has ads.", "Games on Ruken can't have ads. Take them out on GitHub, then send it again."],
  [
    "files",
    "not_good_enough",
    "It isn't good enough yet.",
    "{name} works, but it isn't good enough for Ruken yet. Change this first:",
  ],
  [
    "files",
    "someone_elses",
    "It uses someone else's work.",
    "{name} uses someone else's work. Take it out, or get permission. We saw:",
  ],
  [
    "plays_on",
    "needs_keyboard",
    "It needs a keyboard.",
    "{name} needs a keyboard. Add touch controls, or take touch off what it plays with.",
  ],
  ["upright_video", "sideways", "It's sideways.", "It's sideways. Turn it the right way up."],
  ["upright_video", "not_this_game", "It's not from this game.", "It shows a different game. Add a video of {name}."],
  ["upright_video", "too_dark", "It's too dark to see.", "It's too dark to see. Record it again, brighter."],
  ["wide_video", "sideways", "It's sideways.", "It's sideways. Turn it the right way up."],
  ["wide_video", "not_this_game", "It's not from this game.", "It shows a different game. Add a video of {name}."],
  ["wide_video", "too_dark", "It's too dark to see.", "It's too dark to see. Record it again, brighter."],
  ["age_rating", "wrong_age", "The age is wrong.", "We think {name} is for older players. Choose again."],
  [
    "other_websites",
    "not_listed",
    "It uses a website it didn't list.",
    "Your game uses a website that isn't on your list. Add it.",
  ],
];

describe("the reasons a part can be sent back for", () => {
  it("every part's list ends with Something else", () => {
    for (const part of ALL_PARTS) {
      const list = reasonsFor(part);
      expect(list.length, part).toBeGreaterThan(1);
      expect(list.at(-1)?.code, part).toBe("something_else");
    }
  });

  it.each(REASONS)("%s: %s is offered with staff's and the maker's words", (part, code, staff, maker) => {
    const reason = reasonsFor(part).find(one => one.code === code);
    expect(reason?.staff).toBe(staff);
    expect(reason?.maker).toBe(maker);
    expect(isReasonFor(part, code)).toBe(true);
  });

  it("lists nothing beyond the table and Something else", () => {
    for (const part of ALL_PARTS) {
      const expected = REASONS.filter(row => row[0] === part).map(row => row[1]);
      expect(reasonsFor(part).map(one => one.code)).toEqual([...expected, "something_else"]);
    }
  });

  it("refuses a reason that belongs to another part", () => {
    expect(isReasonFor("name", "sideways")).toBe(false);
    expect(isReasonFor("name", "nonsense")).toBe(false);
    expect(isReasonFor("name", "something_else")).toBe(true);
  });
});

describe("what the maker reads", () => {
  it("puts the game's name into the reason's words", () => {
    expect(makerWords("upright_video", "not_this_game", null, "Floor Fifty")).toBe(
      "It shows a different game. Add a video of Floor Fifty.",
    );
  });

  it("for Something else, is the staff member's own line", () => {
    expect(makerWords("name", "something_else", "Too close to another game's name.", "x")).toBe(
      "Too close to another game's name.",
    );
  });

  it("for a game that isn't good enough, staff must say what to change, and the maker reads it", () => {
    const send = (note?: string) => partsProblem([{ part: "files", reason: "not_good_enough", note }]);
    expect(send()).toBeTruthy();
    expect(send(" ")).toBeTruthy();
    expect(send("The first level is too long.")).toBeUndefined();
    expect(makerWords("files", "not_good_enough", "The first level is too long.", "Floor Fifty")).toBe(
      "Floor Fifty works, but it isn't good enough for Ruken yet. Change this first: The first level is too long.",
    );
    expect(makerWords("files", "breaks", "Only for staff.", "Floor Fifty")).not.toContain("Only for staff.");
  });

  it("keeps every reason short, with a long name filled in", () => {
    for (const [part, code] of REASONS) {
      expect(makerWords(part, code, null, "Floor Fifty").length, `${part} ${code}`).toBeLessThanOrEqual(90);
    }
  });
});

describe("the names of the parts", () => {
  it("titles a part on the card that asks for a fix", () => {
    expect(partTitle("name", "Floor Fifty")).toBe("Name: Floor Fifty");
    expect(ALL_PARTS.filter(part => part !== "name").map(part => partTitle(part, "x"))).toEqual([
      "One line",
      "Game files",
      "Where it plays",
      "Upright video",
      "Wide video",
      "Who it's for",
      "Other websites",
      "About",
      "Kind",
      "Good to know",
      "Pictures",
      "Release day",
      "Updates",
      "Page look",
    ]);
  });

  it("names a part for the button that leads to it", () => {
    expect(ALL_PARTS.map(partNoun)).toEqual([
      "the name",
      "the line",
      "your game's files",
      "where it plays",
      "the upright video",
      "the wide video",
      "who it's for",
      "the websites",
      "what you wrote about it",
      "the kind",
      "what's good to know",
      "the pictures",
      "the release day",
      "the updates",
      "the page look",
    ]);
  });
});

it("every part and its reasons fit in a record line, which takes only codes", () => {
  for (const part of ALL_PARTS)
    for (const { code } of reasonsFor(part)) {
      const line = { actor: "system", at: new Date(), action: "game.send_back", room: "games" } as const;
      expect(lineRow({ ...line, detail: { [part]: code } }).detail).toEqual({ [part]: code });
    }
});

describe("what staff typed, as the record keeps it", () => {
  const at = new Date("2026-12-23T18:00:00Z"),
    kept = (parts: Parameters<typeof typedReasons>[0]) => typedReasons(parts, note => blot(note, at));
  const typed = (part: GamePart, note: string | null) => ({ part, reason: "something_else", note });

  it("names the part of each, and leaves out a note the maker never reads", () => {
    expect(kept([{ part: "name", reason: "rude" }])).toBeUndefined();
    expect(kept([{ part: "name", reason: "rude", note: "Only for staff." }, typed("about", " Show more. ")])).toBe(
      "About: Show more.",
    );
    expect(kept([typed("name", "Too close to Hop Lab."), typed("about", "Show more.")])).toBe(
      "Name: Too close to Hop Lab. About: Show more.",
    );
  });

  it("blots out what is personal before it cuts, and never outgrows a line", () => {
    expect(kept([typed("about", "Ask sam@example.test or 312-555-0101.")])).toBe("About: Ask ••• or •••.");
    const long = "🎮".repeat(500),
      one = kept([typed("about", long)])!,
      all = kept(ALL_PARTS.map(part => typed(part, long)))!;
    expect([[...one].length, one.endsWith("…")]).toEqual([500, true]);
    expect([...all].length).toBeLessThanOrEqual(500);
    for (const part of ALL_PARTS) expect(all).toContain(partTitle(part, "x").replace("Name: x", "Name") + ": 🎮");
    // The cut would fall inside the number.
    for (let before = 470; before < 500; before++)
      expect(kept([typed("about", "a".repeat(before - 7) + " 312-555-0101")])).not.toMatch(/\d/);
  });
});

it("has the maker's words for every reason staff can choose, and no others", () => {
  const codes = (list: { code: string }[], abouts: (string[] | undefined)[]) =>
    list.map(({ code }, n) => `${abouts[n]![0]} ${code}`).sort();
  const worded = (all: Record<string, object>) =>
    Object.entries(all)
      .flatMap(([about, says]) => Object.keys(says).map(code => `${about} ${code}`))
      .sort();
  expect(worded(sentBack.game)).toEqual(
    codes(
      gameReasons,
      gameReasons.map(({ parts }) => parts),
    ),
  );
  expect(worded(sentBack.listing)).toEqual(
    codes(
      listings,
      listings.map(({ kinds }) => kinds),
    ),
  );
});

it("tells a maker why in their language, and staff in English", () => {
  addWords({
    "./sentback/zz.ts": {
      ...sentBack,
      game: { ...sentBack.game, files: { ...sentBack.game.files, not_good_enough: (name: string) => "zz " + name } },
    },
  });
  answering({ language: "zz" }, () => {
    expect(makerWords("files", "not_good_enough", "Louder.", "$& Golf")).toBe("zz $& Golf Louder.");
    expect(reasonsFor("files").find(({ code }) => code === "not_good_enough")?.staff).toBe("It isn't good enough yet.");
  });
  languages.delete("zz");
});
