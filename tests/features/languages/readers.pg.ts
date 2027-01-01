// A game's page in its reader's language by itself: what is asked of our AI and what never is, what is kept and until when, and what it may cost.
import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { createGames, gamePage, gamesRepository } from "../../../src/features/games/games.ts";
import type { GamePage } from "../../../src/features/games/games.browser.ts";
import { liveGameId, pageFor, readingFor, translatePage } from "../../../src/features/languages/languages.ts";
import { setAiLimit } from "../../../src/features/record/record.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";
import type { TranslationAsk, Translator } from "../../../src/lib/server/translator.ts";
import { asRequest } from "../../support/books.ts";
import { sendGame } from "../../support/send-game.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { createUser } from "../accounts/create-user.ts";

setDefaultTimeout(60_000);
const clock = new TestClock("2026-12-20T12:00:00Z"),
  at = new Date(clock.epochMs()),
  MINUTE = 60_000;
let database: TestDatabase, db: PrismaClient, staff: string;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  staff = await createUser(db);
});
afterAll(async () => {
  await database?.stop();
});
const inside = <T>(work: () => Promise<T>) => asRequest(db, work);
const limit = (limitMicros: number) =>
  db.$transaction(tx => setAiLimit(tx, { limitMicros, changedById: staff, now: new Date(clock.epochMs()) }));
beforeEach(() => limit(1_000_000));

/** A vendor that puts "fr " before each line, and what it was asked. */
function vendor(say = (from: string, code: string): string | null | undefined => code + " " + from) {
  const asked: TranslationAsk[] = [];
  const translator: Translator = {
    name: "vendor",
    most: () => 4_000,
    translate: async ask => {
      asked.push(ask);
      return { got: "said", costMicros: 900, lines: ask.lines.map(({ from }) => say(from, ask.code)) };
    },
  };
  return { asked, translator, from: () => asked.flatMap(({ lines }) => lines.map(({ from }) => from)) };
}

let games = 0;
async function live() {
  const maker = await createUser(db);
  const { slug } = await createGames(gamesRepository(), clock).createGame(maker, `Moss Cave ${++games}`);
  const { id } = await db.game.update({
    where: { slug },
    data: {
      oneLine: "Dig.",
      about: "Dig in the moss.",
      playsOn: "computer_only",
      repoFullName: "maker/cave",
      ageRating: "age_3",
    },
  });
  await sendGame(database.prisma, id, at);
  const { id: livePullId } = await db.gamePull.findFirstOrThrow({ where: { gameId: id } });
  await db.game.update({ where: { id }, data: { state: "live", pendingSince: null, livePullId, releasedAt: at } });
  const post = await db.gameUpdate.create({
    data: { gameId: id, title: "Rain", body: "It rains now.", publishedAt: at, waiting: false },
  });
  const page = async () => {
    const found = await gamePage(slug, null, clock);
    if (found.state !== "ready") throw new Error(found.state);
    return found;
  };
  return {
    id,
    slug,
    post: post.id,
    page,
    ask: async (translator: Translator, wanted = ["fr"], shown?: GamePage) =>
      translatePage(shown ?? (await page()), id, wanted, { translator }, clock),
    reads: async (translator: Translator, wanted = ["fr"]) =>
      pageFor(await page(), await readingFor(slug, wanted), { translator }),
    kept: () => db.pageTranslation.findMany({ where: { gameId: id }, orderBy: [{ code: "asc" }, { from: "asc" }] }),
    spent: () => db.aiCall.findMany({ where: { subjectId: id }, orderBy: { at: "asc" } }),
  };
}

it("writes a page once for each language, keeps the English beside it, and asks nobody for English or a language Ruken doesn't have", () =>
  inside(async () => {
    const { ask, reads, kept, spent, slug } = await live(),
      { translator, asked } = vendor();
    expect(await reads(translator)).toMatchObject({ translate: "fr", game: { about: "Dig in the moss." } });
    for (const wanted of [["en", "fr"], ["de"], [], ["nonsense"]]) {
      expect((await reads(translator, wanted)).translate).toBeNull();
      expect(await ask(translator, wanted)).toBe("none");
    }
    expect(asked).toEqual([]);

    expect(await ask(translator)).toBe("done");
    // Only the words, the game's name and the language: nothing says who made it or who reads it.
    expect(asked).toEqual([
      {
        code: "fr",
        language: "French",
        game: expect.stringMatching(/^Moss Cave \d+$/),
        lines: [
          { from: "Dig in the moss.", part: "about", most: 420 },
          { from: "Rain", part: "update_title", most: 90 },
          { from: "It rains now.", part: "update", most: 750 },
        ],
      },
    ]);
    const { game, translate } = await reads(translator);
    expect(translate).toBeNull();
    expect(game).toMatchObject({
      about: "fr Dig in the moss.",
      aboutIn: "fr",
      aboutWas: "Dig in the moss.",
      updates: [
        { title: "fr Rain", body: "fr It rains now.", in: "fr", was: { title: "Rain", body: "It rains now." } },
      ],
    });
    expect(await ask(translator)).toBe("done");
    expect([asked.length, (await kept()).length]).toEqual([1, 3]);
    expect(await spent()).toMatchObject([
      { port: "writer", purpose: "languages", subjectKind: "game", costMicros: 900n, question: null, answer: null },
    ]);
    expect(await db.aiHold.count()).toBe(0);
    // Another language is another ask, and each reader gets the first of theirs.
    expect(await ask(translator, ["ja", "fr"])).toBe("done");
    expect((await readingFor(slug, ["ja", "fr"]))?.words[0]?.code).toBe("ja");
    expect((await readingFor(slug, ["fr", "ja"]))?.words[0]?.code).toBe("fr");
    // What is kept is read also where nothing translates.
    expect((await reads({ name: "off", translate: translator.translate })).game.aboutIn).toBe("fr");
  }));

it("leaves a maker's own words alone, says nothing about them, and fills in only what they didn't write", () =>
  inside(async () => {
    const { id, ask, reads } = await live(),
      { translator, from } = vendor();
    await db.gameLanguage.create({
      data: { gameId: id, code: "fr", words: [{ from: "Dig in the moss.", to: "Creuse." }], acceptedAt: at },
    });
    expect((await reads(translator)).translate).toBe("fr");
    await ask(translator);
    expect(from()).toEqual(["Rain", "It rains now."]);
    const { game } = await reads(translator);
    expect(game).toMatchObject({
      about: "Creuse.",
      aboutIn: "fr",
      updates: [{ title: "fr Rain", was: { title: "Rain" } }],
    });
    expect(game.aboutWas).toBeUndefined();
    // One Ruken itself isn't in shows as its maker wrote it, and our AI adds nothing to it.
    await db.gameLanguage.create({
      data: { gameId: id, code: "de", words: [{ from: "Dig in the moss.", to: "Grab." }], acceptedAt: at },
    });
    expect(await reads(translator, ["de", "fr"])).toMatchObject({
      translate: null,
      game: { about: "Grab.", aboutIn: "de" },
    });
  }));

it("deletes a translation in the same moment as its words are changed or deleted, whoever does it", () =>
  inside(async () => {
    const { id, post, ask, kept, reads, slug } = await live(),
      { translator, from } = vendor(),
      left = async () => (await kept()).map(({ from: words }) => words);
    const award = await db.gameAchievement.create({
      data: { gameId: id, code: "dry-feet", title: "Dry feet", description: "Never touch water.", position: 0 },
    });
    await ask(translator);
    expect(await left()).toHaveLength(5);
    // What changes nothing deletes nothing.
    await db.game.update({ where: { id }, data: { about: "Dig in the moss.", name: "Moss Cave" } });
    expect(await left()).toHaveLength(5);
    await db.game.update({ where: { id }, data: { about: "Dig deep." } });
    expect(await left()).not.toContain("Dig in the moss.");
    await db.gameUpdate.update({ where: { id: post }, data: { body: "It pours." } });
    expect((await left()).toSorted()).toEqual(["Dry feet", "Never touch water.", "Rain"]);
    // An update is in one language, never half in each.
    expect((await reads(translator)).game.updates[0]).toMatchObject({ title: "Rain", body: "It pours." });
    await db.gameUpdate.delete({ where: { id: post } });
    await db.$executeRaw`UPDATE "GameAchievement" SET description = 'Stay dry.' WHERE id = ${award.id}`;
    expect(await left()).toEqual(["Dry feet"]);
    // Only what is new is asked for.
    clock.advance(3 * MINUTE);
    const before = from().length;
    await ask(translator);
    expect(from().slice(before)).toEqual(["Dig deep.", "Stay dry."]);
    expect(await liveGameId(slug)).toBe(id);
  }));

it("keeps nothing about words that changed, or a game that went, while our AI was at work, and still counts what that cost", () =>
  inside(async () => {
    const { id, ask, kept, spent, slug } = await live(),
      { translator } = vendor(),
      say = translator.translate;
    translator.translate = async asks => {
      await db.game.update({ where: { id }, data: { about: "Dig deep." } });
      return say(asks);
    };
    await ask(translator);
    expect((await kept()).map(({ from }) => from)).toEqual(["It rains now.", "Rain"]);
    translator.translate = async asks => {
      await db.game.update({ where: { id }, data: { state: "taken_down" } });
      return say(asks);
    };
    await ask(translator, ["ja"]);
    expect((await kept()).filter(({ code }) => code === "ja")).toEqual([]);
    expect(await spent()).toHaveLength(2);
    expect(await liveGameId(slug)).toBeNull();
  }));

it("asks nobody without money, and stops at the day's share", () =>
  inside(async () => {
    const { ask, reads, spent } = await live(),
      { translator, asked } = vendor();
    await limit(0);
    expect(await ask(translator)).toBe("none");
    expect([asked.length, (await spent()).length]).toEqual([0, 0]);
    expect((await reads(translator)).game.about).toBe("Dig in the moss.");
    // A new day, so nothing the other tests spent counts in it, and a tenth of this is one call and a bit.
    clock.advance(24 * 60 * MINUTE);
    await limit(45_000);
    expect(await ask(translator, ["ja"])).toBe("done");
    expect(await ask(translator, ["ko"])).toBe("none");
    expect(asked).toHaveLength(1);
    expect(await db.aiHold.count()).toBe(0);
  }));

it("counts all that was set aside when our AI breaks, leaves the original, and waits before it asks again", () =>
  inside(async () => {
    const { ask, reads, spent, kept } = await live(),
      { translator, asked } = vendor(),
      say = translator.translate;
    clock.advance(24 * 60 * MINUTE);
    translator.translate = async () => {
      throw new Error("down");
    };
    expect(await ask(translator)).toBe("none");
    expect((await spent()).map(({ costMicros }) => costMicros)).toEqual([4_000n]);
    expect(await kept()).toEqual([]);
    expect((await reads(translator)).game.about).toBe("Dig in the moss.");
    translator.translate = say;
    expect(await ask(translator)).toBe("busy");
    clock.advance(3 * MINUTE);
    expect(await ask(translator)).toBe("done");
    expect(asked).toHaveLength(1);
  }));

it("pays once when many people open a page at once", () =>
  inside(async () => {
    const { ask, page } = await live(),
      { translator, asked } = vendor(),
      shown = await page();
    const answers = await Promise.all(Array.from({ length: 6 }, () => ask(translator, ["ru"], shown)));
    expect(answers.toSorted()).toEqual(["busy", "busy", "busy", "busy", "busy", "done"]);
    expect(asked).toHaveLength(1);
  }));

it("shows the original for a line our AI left out, broke, made too long or put an address in, and doesn't pay for it again", () =>
  inside(async () => {
    const { ask, reads, kept } = await live();
    const says: Record<string, string | null> = {
      "Dig in the moss.": "Creuse sur https://elsewhere.invalid/x",
      Rain: "x".repeat(91),
      "It rains now.": null,
    };
    const { translator, asked } = vendor(from => says[from]!);
    expect(await ask(translator)).toBe("done");
    expect((await kept()).map(({ to }) => to)).toEqual([null, null, null]);
    const { game, translate } = await reads(translator);
    expect([game.about, game.aboutIn, game.updates[0]!.in, translate]).toEqual([
      "Dig in the moss.",
      undefined,
      undefined,
      null,
    ]);
    clock.advance(3 * MINUTE);
    await ask(translator);
    expect(asked).toHaveLength(1);
  }));

it("asks again for a line nobody answered, and only for that one", () =>
  inside(async () => {
    const { ask, reads, kept } = await live();
    let broken = true;
    const { translator, asked, from } = vendor((words, code) =>
      broken && words !== "Dig in the moss." ? undefined : code + " " + words,
    );
    expect(await ask(translator)).toBe("done");
    expect(await kept()).toHaveLength(1);
    expect(await reads(translator)).toMatchObject({
      translate: "fr",
      game: { aboutIn: "fr", updates: [{ title: "Rain" }] },
    });
    broken = false;
    clock.advance(3 * MINUTE);
    await ask(translator);
    expect(asked).toHaveLength(2);
    expect(from().slice(3)).toEqual(["Rain", "It rains now."]);
    expect(await reads(translator)).toMatchObject({ translate: null, game: { updates: [{ title: "fr Rain" }] } });
  }));

it("translates an update whose title is the same in both, and says nothing where nothing changed", () =>
  inside(async () => {
    const { ask, reads } = await live(),
      { translator } = vendor((from, code) => (from === "It rains now." ? code + " " + from : from));
    await ask(translator);
    const { game, translate } = await reads(translator);
    expect(game.updates[0]).toMatchObject({ title: "Rain", body: "fr It rains now.", in: "fr" });
    expect([game.about, game.aboutIn, game.aboutWas, translate]).toEqual([
      "Dig in the moss.",
      undefined,
      undefined,
      null,
    ]);
  }));

it("shows a maker's own words in a person's next language while there is nothing in their first", () =>
  inside(async () => {
    const { id, ask, reads } = await live(),
      { translator } = vendor(),
      off: Translator = { name: "off", translate: translator.translate };
    await db.gameLanguage.create({
      data: { gameId: id, code: "fr", words: [{ from: "Dig in the moss.", to: "Creuse." }], acceptedAt: at },
    });
    const wanted = ["es", "fr"];
    expect(await reads(off, wanted)).toMatchObject({ translate: null, game: { about: "Creuse.", aboutIn: "fr" } });
    expect((await reads(translator, wanted)).translate).toBe("es");
    await ask(translator, wanted);
    expect(await reads(translator, wanted)).toMatchObject({
      translate: null,
      game: { about: "es Dig in the moss.", aboutIn: "es" },
    });
  }));

it("asks at most 24 times a day for a game, however often it fails, and an ask that had no money isn't one", () =>
  inside(async () => {
    clock.advance(24 * 60 * MINUTE);
    const { ask, id } = await live(),
      { translator, asked } = vendor();
    const again = async (times: number) => {
      for (let turn = 0; turn < times; turn++) {
        await ask(translator);
        clock.advance(3 * MINUTE);
      }
    };
    await limit(0);
    await again(26);
    expect(asked).toHaveLength(0);
    await limit(100_000_000);
    const say = translator.translate;
    translator.translate = async asks => {
      await say(asks);
      return { got: "down", costMicros: 900 };
    };
    await again(26);
    expect(asked).toHaveLength(24);
    expect(await db.aiCall.count({ where: { subjectId: id } })).toBe(24);
  }));

it("keeps the rest in a person's next language when only some of it is in their first", () =>
  inside(async () => {
    const { id, ask, reads } = await live(),
      { translator } = vendor((from, code) => (from === "Dig in the moss." ? null : code + " " + from));
    await db.gameLanguage.create({
      data: { gameId: id, code: "fr", words: [{ from: "Dig in the moss.", to: "Creuse." }], acceptedAt: at },
    });
    await ask(translator, ["es", "fr"]);
    expect((await reads(translator, ["es", "fr"])).game).toMatchObject({
      about: "Creuse.",
      aboutIn: "fr",
      updates: [{ title: "es Rain", in: "es" }],
    });
  }));
