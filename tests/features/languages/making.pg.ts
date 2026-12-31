// The languages of a maker's game in a real database: writing them, our AI's first try, the check by a person at Ruken, an Owner's OK, and what players read.
import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { seed } from "../../../scripts/seed-preview.ts";
import { createChecks, checksRepository, withReasons, type ListingCall } from "../../../src/features/checks/checks.ts";
import { asksFor, createGames, gamePage, gamesRepository, ownGameOr404 } from "../../../src/features/games/games.ts";
import { forMaker } from "../../../src/features/gethelp/gethelp.ts";
import { setAiLimit } from "../../../src/features/record/record.ts";
import { makingLanguages, pageIn, spokenFor } from "../../../src/features/languages/languages.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";
import {
  createFakeTranslator,
  createOffTranslator,
  type Translated,
  type Translator,
} from "../../../src/lib/server/translator.ts";
import { asRequest } from "../../support/books.ts";
import type { PrismaClient as Seeded } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { pressBy } from "../../support/press.ts";
import { sendGame } from "../../support/send-game.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createUser } from "../accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

setDefaultTimeout(60_000);
const clock = new TestClock("2026-12-20T12:00:00Z"),
  at = new Date(clock.epochMs()),
  auth = { production: false, baseURL: "", secret: "" };
const play = {
  siteOrigin: "https://example.test",
  gameAddressPattern: "https://{name}.games.test",
  pathHost: "",
  passSecret: "example",
};
let database: TestDatabase, db: PrismaClient, checks: ReturnType<typeof createChecks>, staff: string;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as Seeded);
  staff = await createUser(db);
  await db.staffAssignment.create({ data: { userId: staff, role: "curator" } });
  checks = createChecks({ play, files: new MemoryFileStore(), auth }, clock, checksRepository(clock, db));
});
afterAll(async () => {
  await database?.stop();
});

const inside = <T>(work: () => Promise<T>) => asRequest(db, work);
const yes = (version = 1): ListingCall => ({ version, decision: "accepted" });
const decide = (id: string, call: ListingCall) => checks.decideListing(pressBy(staff), id, call);

let games = 0;
/** A maker's game that waits for a check with two things to translate, and what they do to its languages. */
async function studio(
  translator: Translator = createOffTranslator(),
  userId?: string,
  hand?: Parameters<typeof gamesRepository>[2],
) {
  const makerId = userId ?? (await createUser(db)),
    service = createGames(gamesRepository(undefined, undefined, hand), clock);
  const { slug } = await createGames(gamesRepository(), clock).createGame(makerId, `Moss Cave ${++games}`);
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
  await db.gameUpdate.create({
    data: { gameId: id, title: "Rain", body: "It rains now.", publishedAt: at, waiting: false },
  });
  // What runs after the answer, so a test says when.
  const later: (() => Promise<unknown>)[] = [],
    root = {
      auth,
      translator,
      runInBackground: (work: () => Promise<unknown>) => {
        later.push(work);
      },
    } as never;
  const at_ = async (by = service) => makingLanguages(await ownGameOr404(by, slug, makerId), root, clock);
  return {
    id,
    slug,
    makerId,
    making: await at_(),
    as: at_,
    later: async () => {
      for (const work of later.splice(0)) await work();
    },
  };
}
type Making = ReturnType<typeof makingLanguages>;
const FRENCH = { "Dig in the moss.": "Creuse dans la mousse.", Rain: "Pluie", "It rains now.": "Il pleut maintenant." };
const write = async (making: Making, code = "fr", words: Record<string, string> = FRENCH) => {
  for (const [from, to] of Object.entries(words)) await making.say(code, { from, to });
};
/** A game's page as someone who reads these languages gets it. */
const reads = async (slug: string, wanted: string[]) => {
  const found = await gamePage(slug, null, clock);
  return found.state === "ready" ? pageIn(found, await spokenFor(slug, wanted)) : null;
};

it("keeps each line a maker writes, and sends the language only once every line is there", () =>
  inside(async () => {
    const { making, slug } = await studio();
    expect(making.ai).toBe(false);
    for (const [code, message] of [
      ["en", "Pick a language from the list."],
      ["xx", "Pick a language from the list."],
      [7, "Pick a language from the list."],
    ] as const)
      expect(() => making.add(code)).toThrow(message);
    const added = await making.add("fr");
    expect(added).toMatchObject({
      code: "fr",
      name: "Français",
      live: false,
      state: "draft",
      translating: false,
      aiFailed: false,
      ask: null,
    });
    expect(added.lines.map(({ from, to, part }) => [from, to, part])).toEqual([
      ["Dig in the moss.", null, "about"],
      ["Rain", null, "update_title"],
      ["It rains now.", null, "update"],
    ]);
    await expect(making.add("fr")).rejects.toMatchObject({ status: 409, message: "Your game already has Français." });
    expect(() => making.translate("fr")).toThrow("Our AI doesn't translate yet. Write the lines yourself.");

    const from = "Rain";
    for (const [input, message] of [
      [{ from }, "Write this line first."],
      [{ from, to: " " }, "Write it in plain letters."],
      [{ from, to: "\u001b[31mPluie" }, "Write it in plain letters."],
      [{ from, to: "\ud83d" }, "Write it in plain letters."],
      [{ from, to: "a".repeat(91) }, "Keep it to 90 letters."],
      [{ from: "Snow", to: "Neige" }, "This changed while you were here. Load the page again."],
      [{ from, to: "Pluie", by: "ai" }, "Write it in plain letters."],
      [{ to: "Pluie" }, "Write it in plain letters."],
    ] as const)
      await expect(making.say("fr", input), JSON.stringify(input)).rejects.toMatchObject({ message });
    await expect(making.say("de", { from, to: "Regen" })).rejects.toMatchObject({ status: 404 });
    // A title is one line. What an update says may have more.
    expect((await making.say("fr", { from, to: " Pluie\n fine " })).lines[1]).toMatchObject({
      to: "Pluie fine",
      by: "maker",
      seen: true,
    });
    expect((await making.say("fr", { from: "It rains now.", to: "Il pleut\r\nmaintenant." })).lines[2]).toMatchObject({
      to: "Il pleut\nmaintenant.",
    });
    await expect(making.send("fr")).rejects.toMatchObject({ status: 409, message: "1 line left to look at." });
    await write(making);
    expect(await making.send("fr", "2020-01-01T00:00:00.000Z").catch(error => error)).toMatchObject({ status: 409 });
    const { seen } = (await making.list())[0]!;
    expect(await making.send("fr", seen)).toMatchObject({ state: "waiting" });
    expect(await spokenFor(slug, ["fr"])).toBeNull();
    // The same words again leave it where it waits. New ones take it back.
    expect(await making.say("fr", { from, to: "Pluie" })).toMatchObject({ state: "waiting" });
    expect(await making.say("fr", { from, to: "Averse" })).toMatchObject({ state: "draft" });
    await making.remove("fr");
    expect(await making.list()).toEqual([]);
  }));

it("isn't sent before the game was, and nothing is changed of a game that is off or taken down", () =>
  inside(async () => {
    const { making, id } = await studio();
    await making.add("fr");
    await write(making);
    await db.game.update({ where: { id }, data: { state: "draft", pendingSince: null, pendingPullId: null } });
    await expect(making.send("fr")).rejects.toMatchObject({
      status: 409,
      message: "Send your game for a check first.",
    });
    await db.game.update({ where: { id }, data: { state: "taken_off" } });
    await expect(making.say("fr", { from: "Rain", to: "Averse" })).rejects.toMatchObject({ status: 409 });
    await db.game.update({ where: { id }, data: { state: "taken_down" } });
    await expect(making.remove("fr")).rejects.toMatchObject({ message: expect.any(String) });
    expect(await making.list()).toHaveLength(1);
  }));

it("lets a person at Ruken read it beside the English, and players read it once they say yes", () =>
  inside(async () => {
    const { making, id, slug, makerId } = await studio();
    await making.add("fr");
    await write(making);
    const { id: draft } = await making.send("fr");
    expect((await checks.listings(staff)).filter(row => row.id === draft)).toMatchObject([
      { kind: "language", name: "French (Français)", change: false, version: 1 },
    ]);
    expect(await checks.listing(staff, draft)).toMatchObject({
      writer: makerId,
      view: {
        kind: "language",
        plays: null,
        stop: null,
        out: null,
        asked: {
          name: "French (Français)",
          lines: Object.entries(FRENCH).map(([from, to]) => ({ from, to, was: null })),
        },
      },
    });

    // It comes back with why, which stands until it is sent again.
    await decide(draft, { version: 1, decision: "sent_back", reasons: ["says_other"], note: undefined });
    const back = async () => (await withReasons({ id, name: "Moss Cave" }, await making.list()))[0]!;
    expect(await back()).toMatchObject({ state: "sent_back", why: expect.stringMatching(/./) });
    expect(await db.listingCheck.findMany({ where: { listingId: draft } })).toMatchObject([
      { kind: "language", code: "fr", decision: "sent_back", reasons: ["says_other"] },
    ]);
    const notices = async () =>
      (await forMaker(makerId, { clock })).notices.flatMap(one => (one.kind === "listing" ? [one] : []));
    expect(await notices()).toMatchObject([{ name: "Français", opens: "languages/fr", accepted: false }]);

    await making.send("fr");
    expect(await back()).toMatchObject({ state: "waiting", why: null });
    await expect(decide(draft, yes(1))).rejects.toMatchObject({ status: 409 });
    await decide(draft, yes(2));
    expect(await db.languageDraft.count({ where: { gameId: id } })).toBe(0);
    expect(await making.list()).toMatchObject([{ id: draft, state: "live", live: true, seen: null }]);
    await db.game.update({
      where: { id },
      data: {
        state: "live",
        pendingSince: null,
        livePullId: (await db.gamePull.findFirstOrThrow({ where: { gameId: id } })).id,
        pendingPullId: null,
      },
    });
    expect(await spokenFor(slug, ["fr-CA", "en"])).toMatchObject({ code: "fr" });
    expect(await spokenFor(slug, ["en", "fr"])).toBeNull();
    expect(await reads(slug, ["fr"])).toMatchObject({
      about: "Creuse dans la mousse.",
      aboutIn: "fr",
      updates: [{ title: "Pluie", body: "Il pleut maintenant.", in: "fr" }],
    });
    expect(await reads(slug, ["en"])).toMatchObject({ about: "Dig in the moss.", updates: [{ title: "Rain" }] });
    expect(await spokenFor(slug, ["de", "fr"])).toMatchObject({ code: "fr" });

    // A change stands beside what players read. Going back to the same words leaves nothing to send.
    expect(await making.say("fr", { from: "Rain", to: "Averse" })).toMatchObject({ live: true, state: "draft" });
    expect((await spokenFor(slug, ["fr"]))!.words.get("Rain")).toBe("Pluie");
    expect(await making.say("fr", { from: "Rain", to: "Pluie" })).toMatchObject({ live: true, state: "live" });
    await making.say("fr", { from: "Rain", to: "Averse" });
    const change = (await making.send("fr")).id,
      sent = await db.languageDraft.findFirstOrThrow({ where: { gameId: id } });
    expect(change).toBe(draft);
    expect(await checks.listing(staff, sent.id)).toMatchObject({
      view: { asked: { lines: [{ from: "Rain", to: "Averse", was: "Pluie" }] }, out: { name: "French (Français)" } },
    });
    await decide(sent.id, yes());
    expect((await spokenFor(slug, ["fr"]))!.words.get("Rain")).toBe("Averse");
    await expect(making.remove("fr")).rejects.toMatchObject({ status: 409 });

    // English that changed has no translation until its maker writes one.
    await db.game.update({ where: { id }, data: { about: "Dig deep." } });
    expect((await making.list())[0]!.lines[0]).toMatchObject({ from: "Dig deep.", to: null, seen: false });

    // Off the page at once, and what was written stays.
    expect(await making.takeOff("fr")).toMatchObject({ live: false, state: "draft" });
    expect(await spokenFor(slug, ["fr"])).toBeNull();
    await expect(making.takeOff("fr")).rejects.toMatchObject({
      status: 409,
      message: "That language isn't on your page.",
    });
    expect((await making.list())[0]!.lines[1]).toMatchObject({ to: "Averse", seen: true });
  }));

it("lets our AI write what nobody wrote, for the maker to look at", () =>
  inside(async () => {
    let answer: (() => Promise<Translated>) | null = null;
    const asked: object[] = [],
      fake = createFakeTranslator();
    const { making, later, id } = await studio({
      name: "fake",
      translate: ask => {
        asked.push(ask);
        return answer ? answer() : fake.translate(ask);
      },
    });
    expect(await making.add("fr")).toMatchObject({ translating: true, aiFailed: false });
    // The maker is quicker with one line, and theirs stays.
    await making.say("fr", { from: "Rain", to: "Averse" });
    await later();
    expect(asked).toMatchObject([
      {
        code: "fr",
        language: "French",
        lines: [{ from: "Dig in the moss.", part: "about", most: 420 }, { from: "Rain" }, { from: "It rains now." }],
      },
    ]);
    const [french] = await making.list();
    expect(french).toMatchObject({
      translating: false,
      aiFailed: false,
      lines: [
        { to: "French: Dig in the moss.", by: "ai", seen: false },
        { to: "Averse", by: "maker", seen: true },
        { by: "ai", seen: false },
      ],
    });
    await expect(making.send("fr")).rejects.toMatchObject({ message: "2 lines left to look at." });
    expect((await making.say("fr", { from: "Dig in the moss." })).lines[0]).toMatchObject({
      to: "French: Dig in the moss.",
      by: "ai",
      seen: true,
    });
    await making.say("fr", { from: "It rains now." });
    expect(await making.send("fr")).toMatchObject({ state: "waiting" });

    // An answer that is broken, too long or missing is no answer.
    answer = async () => ({ got: "said", costMicros: 0, lines: ["Grabe\u0007", "a".repeat(91)] });
    await making.add("de");
    await later();
    expect((await making.list()).find(({ code }) => code === "de")).toMatchObject({
      translating: false,
      aiFailed: true,
      lines: [{ to: null }, { to: null }, { to: null }],
    });
    answer = async () => {
      throw new Error("down");
    };
    expect(await making.translate("de")).toMatchObject({ translating: true, aiFailed: false });
    await later();
    expect((await making.list())[1]).toMatchObject({ aiFailed: true });
    // One that never answers stops being waited for.
    await making.translate("de");
    clock.advance(60_001);
    expect((await making.list())[1]).toMatchObject({ translating: false, aiFailed: true });
    // It was deleted before the answer came.
    answer = null;
    await making.translate("de");
    await making.remove("de");
    await later();
    expect(await db.languageDraft.count({ where: { gameId: id, code: "de" } })).toBe(0);
  }));

it("pays for our AI within the month's limit, counts what it cost, and asks nobody once nothing is left", () =>
  inside(async () => {
    let calls = 0;
    const translator: Translator = {
      name: "vendor",
      most: () => 4_000,
      translate: async ({ lines }) => {
        calls++;
        return { got: "said", costMicros: 900, lines: lines.map(({ from }) => "fr " + from) };
      },
    };
    const { making, later, id } = await studio(translator),
      spent = () => db.aiCall.findMany({ where: { subjectId: id }, orderBy: { at: "asc" } });
    const limit = (limitMicros: number) =>
      db.$transaction(tx => setAiLimit(tx, { limitMicros, changedById: staff, now: new Date(clock.epochMs()) }));
    // The seed has a limit.
    await db.aiBudget.deleteMany();
    // No limit set is a limit of nothing.
    await making.add("fr");
    await later();
    expect([calls, (await spent()).length]).toEqual([0, 0]);
    expect((await making.list())[0]).toMatchObject({ aiFailed: true, translating: false });

    // One day may use a tenth of it, and that is one call here.
    await limit(45_000);
    await making.translate("fr");
    await later();
    expect(calls).toBe(1);
    expect((await making.list())[0]).toMatchObject({ aiFailed: false, lines: [{ by: "ai" }, {}, {}] });
    expect(await spent()).toMatchObject([
      { port: "writer", purpose: "languages", subjectKind: "game", costMicros: 900n, question: null, answer: null },
    ]);
    expect(await db.aiHold.count()).toBe(0);
    await making.add("de");
    await later();
    expect([calls, (await spent()).length]).toEqual([1, 1]);
    expect((await making.list()).find(({ code }) => code === "de")).toMatchObject({ aiFailed: true });

    // What broke, or was deleted meanwhile, counts too.
    await limit(1_000_000);
    translator.translate = async () => {
      throw new Error("down");
    };
    await making.translate("de");
    await making.remove("de");
    await later();
    expect((await spent()).map(({ costMicros }) => costMicros)).toEqual([900n, 4_000n]);
    expect(await db.aiHold.count()).toBe(0);
    await limit(0);
  }));

it("takes a language that waits back from staff when our AI writes what is new in it", () =>
  inside(async () => {
    const { making, later, id } = await studio(createFakeTranslator());
    await making.add("fr");
    await later();
    await write(making);
    const { id: draft } = await making.send("fr");
    await db.gameUpdate.create({
      data: { gameId: id, title: "Snow", body: "It snows now.", publishedAt: at, waiting: false },
    });
    expect(await making.translate("fr")).toMatchObject({ state: "draft", translating: true });
    await later();
    expect((await making.list())[0]).toMatchObject({ aiFailed: false, state: "draft" });
    expect((await making.list())[0]!.lines.filter(({ seen }) => !seen).map(({ to }) => to)).toEqual([
      "French: Snow",
      "French: It snows now.",
    ]);
    await expect(decide(draft, yes())).rejects.toMatchObject({ status: 409 });
  }));

it("asks our AI about one game 20 times a day, and then leaves a new language to its maker", () =>
  inside(async () => {
    const { making, later } = await studio({ name: "fake", translate: async () => ({ got: "down", costMicros: 0 }) });
    await making.add("fr");
    await later();
    // One with nothing to translate isn't an ask.
    await making.add("de");
    await later();
    await write(making, "de");
    for (let n = 0; n < 25; n++) await making.translate("de");
    // Nor is a press that is refused.
    for (let n = 0; n < 5; n++) {
      await expect(making.add("fr")).rejects.toMatchObject({ status: 409 });
      await expect(making.translate("es")).rejects.toMatchObject({ status: 404 });
    }
    for (let n = 0; n < 18; n++) {
      expect(await making.translate("fr")).toMatchObject({ translating: true });
      await later();
    }
    await expect(making.translate("fr")).rejects.toMatchObject({ status: 429 });
    expect(await making.add("it")).toMatchObject({
      code: "it",
      translating: false,
      lines: [{ to: null }, { to: null }, { to: null }],
    });
    expect((await making.say("it", { from: "Rain", to: "Pioggia" })).lines[1]).toMatchObject({
      to: "Pioggia",
      seen: true,
    });
  }));

it("keeps what players still see of an achievement that was retired and an extra that is out of the store", () =>
  inside(async () => {
    const { making, id, slug } = await studio();
    const words = [
      ...Object.entries(FRENCH).map(([from, to]) => ({ from, to })),
      { from: "Win", to: "Gagner" },
      { from: "Win once.", to: "Gagne une fois." },
      { from: "Hat", to: "Chapeau" },
      { from: "A hat.", to: "Un chapeau." },
      { from: "Gone", to: "Parti" },
    ];
    await db.gameLanguage.create({ data: { gameId: id, code: "fr", words, acceptedAt: at } });
    await db.gameAchievement.create({
      data: { gameId: id, code: "win", title: "Win", description: "Win once.", position: 1, retired: true },
    });
    await db.gameExtra.create({
      data: {
        gameId: id,
        code: "hat",
        kind: "keep",
        name: "Hat",
        says: "A hat.",
        priceCents: 199,
        version: 1,
        position: 1,
        acceptedAt: at,
        offAt: at,
      },
    });
    expect((await making.list())[0]!.lines.map(({ from }) => from)).toEqual(Object.keys(FRENCH));
    await making.say("fr", { from: "Rain", to: "Averse" });
    await making.send("fr");
    await decide((await db.languageDraft.findFirstOrThrow({ where: { gameId: id } })).id, yes());
    const { words: now } = (await spokenFor(slug, ["fr"]))!;
    expect(["Rain", "Win", "Win once.", "Hat", "A hat.", "Gone"].map(from => now.get(from))).toEqual([
      "Averse",
      "Gagner",
      "Gagne une fois.",
      "Chapeau",
      "Un chapeau.",
      undefined,
    ]);
  }));

it("asks an Owner before a language of someone who can edit goes for a check", () =>
  inside(async () => {
    const fern = await createUser(db),
      [mia, leo] = [await createUser(db), await createUser(db)];
    const { as, slug, id } = await studio(createOffTranslator(), fern);
    await db.studio.create({ data: { userId: fern, startedAt: at } });
    await db.studioMember.createMany({
      data: [
        { userId: mia, role: "owner" as const },
        { userId: leo, role: "numbers" as const, edits: true },
      ].map(row => ({ ...row, studioId: fern, joinedAt: at, working: true })),
    });
    const by = async (personId: string, edits: boolean) =>
      as(createGames(gamesRepository(undefined, undefined, { personId, edits }), clock));
    const leos = await by(leo, true),
      mias = await by(mia, false);
    await leos.add("fr");
    await write(leos);
    expect(await leos.send("fr")).toMatchObject({ state: "draft", ask: { by: "Person", back: null } });
    expect(await asksFor(fern, { personId: mia, edits: false })).toMatchObject([{ game: { slug }, language: "fr" }]);
    await expect(leos.sendBackAsk("fr", "No")).rejects.toMatchObject({ status: 403 });
    // From a terminal nobody saw what it says, so it isn't sent unread.
    await expect(mias.send("fr")).rejects.toMatchObject({ status: 409 });
    for (const words of [" ", "x".repeat(301), 7])
      await expect(mias.sendBackAsk("fr", words)).rejects.toMatchObject({ status: 400 });
    expect(await mias.sendBackAsk("fr", " Say drizzle. ")).toMatchObject({ ask: { back: { words: "Say drizzle." } } });
    await expect(mias.sendBackAsk("fr", "Again")).rejects.toMatchObject({ status: 409 });
    expect(await asksFor(fern, { personId: leo, edits: true })).toMatchObject([{ back: { words: "Say drizzle." } }]);
    await leos.say("fr", { from: "Rain", to: "Bruine" });
    await leos.send("fr");
    const { seen } = (await mias.list())[0]!;
    await leos.say("fr", { from: "Rain", to: "Averse" });
    await expect(mias.send("fr", seen)).rejects.toMatchObject({ status: 409 });
    expect(await mias.send("fr", (await mias.list())[0]!.seen)).toMatchObject({ state: "waiting", ask: null });
    expect(await db.ownerAsk.count({ where: { gameId: id } })).toBe(0);
    for (const change of [() => leos.say("fr", { from: "Rain", to: "Pluie" }), () => leos.remove("fr")])
      await expect(change()).rejects.toMatchObject({ status: 409 });
    await decide((await mias.list())[0]!.id, yes());
    await expect(leos.takeOff("fr")).rejects.toMatchObject({ status: 403 });
    expect(await mias.takeOff("fr")).toMatchObject({ live: false });
  }));

it("sends none from a key that can edit someone's own game, and one that may do everything sends it", () =>
  inside(async () => {
    const { making, slug, makerId, as } = await studio(),
      hand = { personId: makerId, helper: "Night helper", own: true as const };
    const by = (edits: boolean) => as(createGames(gamesRepository(undefined, undefined, { ...hand, edits }), clock));
    await (await by(true)).add("fr");
    await write(await by(true));
    expect(await (await by(true)).send("fr").catch((error: { status: number }) => error.status)).toBe(403);
    expect([(await making.list())[0], await db.ownerAsk.count({ where: { game: { slug } } })]).toMatchObject([
      { state: "draft", ask: null },
      0,
    ]);
    await (await by(false)).send("fr");
    expect((await making.list())[0]).toMatchObject({ state: "waiting" });
  }));
