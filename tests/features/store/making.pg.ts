import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import { createGames, gamesRepository, ownGameOr404, type MakerGame } from "../../../src/features/games/games.ts";
import { EXTRAS_MAX, makingExtras } from "../../../src/features/store/store.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { POST as add } from "../../../src/routes/api/make/[game]/extras/+server.ts";
import { DELETE as remove, PATCH as change } from "../../../src/routes/api/make/[game]/extras/[extra=id]/+server.ts";
import { PUT as picture } from "../../../src/routes/api/make/[game]/extras/[extra=id]/picture/+server.ts";
import { POST as state } from "../../../src/routes/api/make/[game]/extras/[extra=id]/state/+server.ts";
import { GET as media } from "../../../src/routes/media/[...key]/+server.ts";
import { load as room } from "../../../src/routes/make/[game]/store/+page.server.ts";
import { load as newPage } from "../../../src/routes/make/[game]/store/new/+page.server.ts";
import { load as onePage } from "../../../src/routes/make/[game]/store/[extra=id]/+page.server.ts";
import { load as stepPage } from "../../../src/routes/make/[game]/store/[extra=id]/[step=extrastep]/+page.server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { chunk, PLACE, pngFile } from "../../support/picture-files.ts";
import { sendGame } from "../../support/send-game.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createUser } from "../accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
beforeAll(async () => {
  database = await startTestDatabase();
  await database.prisma.user.create({
    data: { id: "ruken-custodian", name: "Ruken", email: "custodian@example.test" },
  });
});
afterAll(async () => {
  await database?.stop();
});

const clock = new TestClock("2026-12-20T12:00:00Z"),
  files = new MemoryFileStore();
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
const inside = async (work: () => Promise<void>) => {
  await handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
};

let games = 0;
/** A new game of a new maker, and what they do to its extras. Each has a name of its own, because a name gets only so many addresses. */
async function shop() {
  const userId = await createUser(database.prisma),
    service = createGames(gamesRepository(), clock);
  const { slug } = await service.createGame(userId, `Frog Pond ${++games}`);
  // What the table asks of a game that was sent once, so one test can take it down.
  await database.prisma.game.update({
    where: { slug },
    data: { oneLine: "Jump.", playsOn: "computer_only", repoFullName: "maker/frog", ageRating: "age_3" },
  });
  const owner = await ownGameOr404(service, slug, userId);
  return { owner, making: makingExtras(files, owner, clock) };
}
const PLAYERS_SEE = { kind: "keep", name: "Frog Island", says: "Twelve new levels.", priceCents: 299 } as const;
/** An extra a person at Ruken accepted. */
const accepted = (
  { id: gameId }: MakerGame,
  code: string,
  data: { version?: number; offAt?: Date; pictureKey?: string; kind?: "pass"; lastDay?: Date } = {},
) =>
  database.prisma.gameExtra.create({
    data: { ...PLAYERS_SEE, gameId, code, version: 1, position: 0, acceptedAt: new Date(clock.epochMs()), ...data },
  });
const refusals = (both: PromiseSettledResult<unknown>[]) =>
  both.flatMap(one => (one.status === "rejected" ? [(one.reason as Error).message] : []));
const drafts = (owner: MakerGame) => database.prisma.extraDraft.findMany({ where: { gameId: owner.id } });

const photo = pngFile({ before: [chunk("tEXt", PLACE)] });
const upload = (bytes: Uint8Array = photo) =>
  new Request("https://ruken.test", {
    method: "PUT",
    body: bytes as BodyInit,
    headers: { "content-length": String(bytes.length) },
  });
const load = (
  address: string,
  viewer: { userId: string; isStaff: boolean } | null,
  staff?: { userId: string; job: string; ticks: string[] },
) =>
  media({
    request: new Request("https://ruken.test" + address),
    params: { key: address.slice("/media/".length) },
    locals: { viewer, staff, root: { files, looks: { postLockSince: null } } },
  } as never);
const keyOf = (address: string | null) => address!.slice("/media/".length);
const stored = ({ publicId }: MakerGame) => files.list(`pictures/${publicId}/`);

it("saves an extra answer by answer, with a code from its name until it was sent", () =>
  inside(async () => {
    const { owner, making } = await shop();
    // Studio asks for the kind first, so there is a draft before there is a name.
    const { id, code } = await making.add({ kind: "pass" });
    expect(code).toBeNull();
    expect(await making.change({ id }, { name: "  Frog   Island ", lastDay: "2027-03-31" })).toMatchObject({
      code: "frog-island",
      name: "Frog Island",
    });
    expect(
      await making.change(
        { code: "frog-island" },
        { name: "Lily Island", says: "Twelve new levels.", priceCents: 299 },
      ),
    ).toEqual({
      id,
      code: "lily-island",
      codeFixed: false,
      kind: "pass",
      name: "Lily Island",
      says: "Twelve new levels.",
      priceCents: 299,
      youGetCents: 182,
      picture: null,
      lastDay: "2027-03-31",
      state: "draft",
      words: "Not finished",
      sold: 0,
      change: null,
    });
    expect(await making.change({ id }, { kind: "keep" })).toMatchObject({ kind: "keep", lastDay: null });
    // Sent once, its code is fixed. Changing what waits takes it back.
    for (const state of ["waiting", "sent_back"] as const) {
      await database.prisma.extraDraft.update({
        where: { id },
        data: { state, version: 1, sentAt: new Date(clock.epochMs()) },
      });
      expect(await making.change({ id }, { name: `Pond ${state}` })).toMatchObject({
        code: "lily-island",
        codeFixed: true,
        name: `Pond ${state}`,
        state: "draft",
      });
    }
    expect((await drafts(owner))[0]).toMatchObject({ version: 1 });
    await making.remove({ id });
    expect(await making.list()).toEqual([]);
  }));

it("refuses an answer Ruken didn't ask for, in words that say what to do", () =>
  inside(async () => {
    const { making } = await shop(),
      name = "Give it a name of 1 to 40 letters.",
      says = "Say what players get, in up to 300 letters.";
    const prices =
      "Pick one of these prices: $0.99, $1.99, $2.99, $3.99, $4.99, $6.99, $9.99, $14.99, $19.99, $24.99, $29.99, $39.99.";
    for (const [input, message] of [
      [{}, "That didn't work. Try again."],
      [{ name: "Hats", version: 9 }, "That didn't work. Try again."],
      [{ name: "Hats", picture: "pictures/abc/def.png" }, "That didn't work. Try again."],
      [{ name: "Hats", kind: "bundle" }, "Pick what you're selling."],
      [{ name: "Hats", lastDay: "2027-01-01" }, "Pick what you're selling."],
      [{ name: " " }, name],
      [{ name: "a".repeat(41) }, name],
      [{ says: "a".repeat(301) }, says],
      // A terminal's escape and half a letter.
      ...["\u001b[31m", "\ud83d"].flatMap(
        bad =>
          [
            [{ name: "Hats" + bad }, name],
            [{ says: bad + "Hats" }, says],
          ] as const,
      ),
      ...["★", "カエルの島"].map(
        other =>
          [
            { name: other },
            "This name has no letter from A to Z and no number to make a code from. Give it a code yourself, like frog-island.",
          ] as const,
      ),
      ...["", "Frog", "frog--island", "frog_island", "a".repeat(41), 7, null].map(
        code => [{ name: "Hats", code }, "A code has small letters, numbers and dashes, up to 40."] as const,
      ),
      ...[300, "299", null].map(priceCents => [{ priceCents }, prices] as const),
      ...["2026-12-19", "2027-12-21", "2027-02-30", "soon"].map(
        lastDay => [{ kind: "pass", lastDay }, "Pick a day from today to a year from now."] as const,
      ),
    ] as const)
      await expect(making.add(input), JSON.stringify(input)).rejects.toMatchObject({ status: 400, message });
    // Players can buy it until the day itself is over.
    for (const lastDay of ["2026-12-20", "2027-12-20"])
      expect(await making.add({ kind: "pass", lastDay })).toMatchObject({ lastDay });
    expect(await making.list()).toHaveLength(2);
    expect(await making.add({ name: "カエルの島 2", says: "Ten levels.\nOne hat." })).toMatchObject({
      code: "2",
      name: "カエルの島 2",
      says: "Ten levels.\nOne hat.",
    });
  }));

it("gives a code to one extra of a game, whether a draft or an accepted one has it", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      used = { status: 409, message: "Your game already uses that code. Pick another name or code." };
    await accepted(owner, "frog-island", { offAt: new Date(clock.epochMs()) });
    await expect(making.add({ name: "Frog Island" })).rejects.toMatchObject(used);
    // Two at once: the second waits for the first, then finds its code.
    const both = await Promise.allSettled([making.add({ name: "Party Hats" }), making.add({ name: "party hats" })]);
    expect(refusals(both)).toEqual([used.message]);
    await making.add({ name: "Rain Levels" });
    for (const name of ["Party Hats", "Frog Island"])
      await expect(making.change({ code: "rain-levels" }, { name })).rejects.toMatchObject(used);
    expect((await drafts(owner)).map(({ code }) => code).sort()).toEqual(["party-hats", "rain-levels"]);
    // Another game may use the same codes.
    expect(await (await shop()).making.add({ name: "Frog Island" })).toMatchObject({ code: "frog-island" });
  }));

it("takes a code from its maker, which stays when the name changes, until it was sent", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      used = { status: 409, message: "Your game already uses that code. Pick another name or code." };
    const { id } = await making.add({ name: "カエルの島", code: "kaeru" });
    expect(await making.change({ code: "kaeru" }, { name: "Frog Island" })).toMatchObject({
      id,
      code: "kaeru",
      name: "Frog Island",
    });
    // A given code is checked as one from a name is, and one that came from the name still follows it.
    await accepted(owner, "party-hats");
    await making.add({ name: "Rain Levels" });
    for (const code of ["party-hats", "rain-levels"]) {
      await expect(making.add({ name: "Snow", code })).rejects.toMatchObject(used);
      await expect(making.change({ id }, { code })).rejects.toMatchObject(used);
    }
    await expect(making.change({ code: "rain-levels" }, { name: "雨" })).rejects.toMatchObject({ status: 400 });
    expect(await making.change({ code: "rain-levels" }, { name: "雨", code: "ame" })).toMatchObject({
      code: "ame",
      name: "雨",
    });
    // Before there is a name, too, as Studio may ask.
    const early = await making.add({ kind: "keep", code: "early" });
    expect(await making.change({ id: early.id }, { name: "Snow Levels" })).toMatchObject({
      code: "early",
      name: "Snow Levels",
    });
    // One that is typed as the name makes it follows the next name: nothing marks who gave it.
    await making.change({ id: early.id }, { code: "snow-levels" });
    expect(await making.change({ id: early.id }, { name: "Early" })).toMatchObject({ code: "early" });
    // Once sent, or accepted, the game may use it.
    const fixed = {
      status: 409,
      message: "Its code can't change after you send it for a check, because your game may use it.",
    };
    await making.change({ id }, { says: "Ten levels.", priceCents: 299 });
    await database.prisma.extraDraft.update({
      where: { id },
      data: { state: "waiting", version: 1, sentAt: new Date(clock.epochMs()) },
    });
    for (const code of ["kaeru", "party-hats"])
      await expect(making.change({ code }, { code: "new-code" })).rejects.toMatchObject(fixed);
    expect(await making.change({ code: "kaeru" }, { code: "kaeru", name: "島" })).toMatchObject({
      code: "kaeru",
      name: "島",
      state: "draft",
    });
    expect((await drafts(owner)).map(({ code }) => code).sort()).toEqual(["ame", "early", "kaeru"]);
  }));

it("changes an accepted extra beside it, from its version, and nothing players see", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      before = await accepted(owner, "frog-island", { version: 4 });
    const row = await making.change({ code: "frog-island" }, { name: "Big Island", priceCents: 499 });
    expect(row).toMatchObject({
      ...PLAYERS_SEE,
      id: before.id,
      code: "frog-island",
      state: "in_store",
      words: "In the store",
      change: {
        name: "Big Island",
        says: PLAYERS_SEE.says,
        priceCents: 499,
        youGetCents: 318,
        state: "draft",
        words: "Not finished",
      },
    });
    await making.change({ id: before.id }, { says: "Twenty new levels." });
    expect(await drafts(owner)).toMatchObject([
      {
        extraId: before.id,
        code: "frog-island",
        version: 4,
        name: "Big Island",
        says: "Twenty new levels.",
        state: "draft",
      },
    ]);
    expect(await database.prisma.gameExtra.findUnique({ where: { id: before.id } })).toEqual(before);
    await making.remove({ code: "frog-island" });
    expect(await making.list()).toMatchObject([{ id: before.id, change: null }]);
    // What was accepted is taken out of the store, never deleted.
    await expect(making.remove({ code: "frog-island" })).rejects.toMatchObject({
      status: 409,
      message: "There's no change to delete. Use take-off to take this extra out of the store.",
    });
    await expect(making.remove({ code: "nothing" })).rejects.toMatchObject({ status: 404 });
  }));

it("sends a whole extra once its game was sent, one time however often it is asked, and takes it back when it changes", () =>
  inside(async () => {
    const { owner } = await shop(),
      today = new TestClock("2026-12-20T12:00:00Z"),
      making = makingExtras(files, owner, today);
    const { id } = await making.add({ kind: "pass", name: "Frog Season" }),
      send = () => making.send({ code: "frog-season" });
    for (const answer of [{ says: "Every level." }, { priceCents: 299 }, { lastDay: "2026-12-22" }]) {
      await expect(send(), JSON.stringify(answer)).rejects.toMatchObject({
        status: 400,
        message: "Answer every question first.",
      });
      await making.change({ id }, answer);
    }
    // Never sent, and sent back: neither has a version to play.
    const notSent = { status: 409, message: "Send your game for a check first." };
    await expect(send()).rejects.toMatchObject(notSent);
    await database.prisma.game.update({ where: { id: owner.id }, data: { state: "sent_back" } });
    await expect(send()).rejects.toMatchObject(notSent);
    // Sent, but its files weren't copied.
    const now = () => new Date(today.epochMs()),
      first = now();
    await sendGame(database.prisma, owner.id, first, { pullProblem: "Add your game's files first." });
    await expect(send()).rejects.toMatchObject(notSent);
    expect(await drafts(owner)).toMatchObject([{ state: "draft", version: 0, sentAt: null }]);

    await database.prisma.game.update({ where: { id: owner.id }, data: { pullProblem: null } });
    expect(await Promise.all([send(), send()])).toMatchObject(
      [1, 2].map(() => ({ id, state: "waiting", words: "Waiting for a check" })),
    );
    today.advance({ minutes: 5 });
    await send();
    expect(await drafts(owner)).toMatchObject([{ state: "waiting", version: 1, sentAt: first }]);
    for (const [version, change] of [
      [2, () => making.change({ id }, { name: "Lily Season" })],
      [3, () => making.picture({ id }, upload())],
    ] as const) {
      expect(await change()).toMatchObject({ code: "frog-season", state: "draft", words: "Not finished" });
      await send();
      expect(await drafts(owner)).toMatchObject([{ state: "waiting", version, sentAt: now() }]);
    }
    // Sent back, it can go again as it is, unless its last day has ended meanwhile.
    const back = () => database.prisma.extraDraft.update({ where: { id }, data: { state: "sent_back" } });
    await back();
    expect(await send()).toMatchObject({ state: "waiting" });
    await back();
    // Half past eleven at night on the last day in Chicago, which is the day after in London.
    today.advance({ days: 2, hours: 17, minutes: 25 });
    expect(today.now().toString()).toBe("2026-12-23T05:30:00Z");
    expect(await send()).toMatchObject({ state: "waiting" });
    await back();
    today.advance({ minutes: 30 });
    await expect(send()).rejects.toMatchObject({ status: 400, message: "Pick a day from today to a year from now." });
    expect(await drafts(owner)).toMatchObject([{ state: "sent_back", version: 5 }]);
  }));

it("saves only what differs from what is there, and nothing when all of it is the same", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      said = { kind: "pass", name: "Frog Season", says: "Every level.", priceCents: 299, lastDay: "2027-03-31" };
    await sendGame(database.prisma, owner.id, new Date(clock.epochMs()));
    const { id } = await making.add(said);
    await making.send({ id });
    const before = await drafts(owner);
    // The same words with other white space are the same, too, and no picture is no picture.
    for (const same of [
      said,
      { name: "  Frog \n Season " },
      { says: " Every level. " },
      { lastDay: "2027-03-31" },
      { code: "frog-season" },
      { picture: null },
    ])
      expect(await making.change({ id }, same), JSON.stringify(same)).toMatchObject({ id, state: "waiting" });
    expect(await drafts(owner)).toEqual(before);
    expect(await making.change({ id }, { ...said, priceCents: 499 })).toMatchObject({
      name: "Frog Season",
      priceCents: 499,
      state: "draft",
    });
    // An accepted one gets no change beside it that changes nothing.
    const { id: out } = await accepted(owner, "frog-island");
    expect(await making.change({ id: out }, { ...PLAYERS_SEE })).toMatchObject({ id: out, change: null });
    expect(await making.change({ id: out }, { ...PLAYERS_SEE, name: "Big Island" })).toMatchObject({
      change: { name: "Big Island", priceCents: 299 },
    });
    // Put back one part at a time: it stays while a part differs, also when it waits, and then nothing is left to send.
    await making.change({ id: out }, { priceCents: 499 });
    await making.send({ id: out });
    expect(await making.change({ id: out }, { name: PLAYERS_SEE.name })).toMatchObject({
      change: { name: PLAYERS_SEE.name, priceCents: 499, state: "draft" },
    });
    await making.send({ id: out });
    expect(await making.change({ id: out }, { priceCents: PLAYERS_SEE.priceCents })).toMatchObject({
      ...PLAYERS_SEE,
      id: out,
      change: null,
    });
    expect((await drafts(owner)).filter(({ extraId }) => extraId === out)).toEqual([]);
    await expect(making.send({ id: out })).rejects.toMatchObject({
      status: 409,
      message: "There's no change to send. Change it first.",
    });
  }));

it("sends only what the page showed, and nothing of a game that is off Ruken", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      changed = { status: 409, message: "This changed while you were here. Load the page again." };
    await sendGame(database.prisma, owner.id, new Date(clock.epochMs()));
    const fresh = await making.add({
        kind: "pass",
        name: "Frog Season",
        says: "Every level.",
        priceCents: 299,
        lastDay: "2027-03-31",
      }),
      { id } = fresh;
    // Another page, or the terminal, changes it after this page showed it.
    const now = await making.change({ id }, { priceCents: 499 });
    for (const seen of [fresh, { ...now, name: null }, { ...now, code: "other" }, {}, null, "frog"])
      await expect(making.send({ id }, seen), JSON.stringify(seen)).rejects.toMatchObject(changed);
    expect(await drafts(owner)).toMatchObject([{ state: "draft", version: 0 }]);
    expect(await making.send({ id }, now)).toMatchObject({ state: "waiting" });
    // One that waits already is another one than the old page showed, too.
    await expect(making.send({ id }, fresh)).rejects.toMatchObject(changed);
    // A change beside an accepted one is looked at in the same way, by the code of its extra.
    const { id: out } = await accepted(owner, "frog-island"),
      { code, change } = await making.change({ id: out }, { priceCents: 499 });
    await making.change({ id: out }, { priceCents: 699 });
    await expect(making.send({ id: out }, { ...change, code })).rejects.toMatchObject(changed);
    // The terminal shows no page, so it says nothing of one. A game that is off keeps its last version, and still nothing is sent.
    const where = { id: owner.id };
    await database.prisma.game.update({ where, data: { state: "taken_off" } });
    await expect(making.send({ id: out })).rejects.toMatchObject({
      status: 409,
      message: "Your game is off Ruken, so its store is too. Put the game back first.",
    });
    expect(await making.list()).toHaveLength(2);
    await database.prisma.game.update({ where, data: { state: "waiting" } });
    expect(await making.send({ id: out })).toMatchObject({ change: { priceCents: 699, state: "waiting" } });
  }));

it("sends the change beside an accepted extra, above its version, and nothing when there is none", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      before = await accepted(owner, "frog-island", { version: 4 }),
      send = () => making.send({ code: "frog-island" });
    await sendGame(database.prisma, owner.id, new Date(clock.epochMs()));
    await expect(send()).rejects.toMatchObject({ status: 409, message: "There's no change to send. Change it first." });
    await expect(making.send({ code: "nothing" })).rejects.toMatchObject({ status: 404 });
    await making.change({ id: before.id }, { priceCents: 499 });
    expect(await send()).toMatchObject({
      id: before.id,
      state: "in_store",
      priceCents: 299,
      change: { priceCents: 499, state: "waiting", words: "Waiting for a check" },
    });
    expect(await drafts(owner)).toMatchObject([{ extraId: before.id, version: 5 }]);
    expect(await database.prisma.gameExtra.findUnique({ where: { id: before.id } })).toEqual(before);
  }));

it("says when a season is over, and how many people bought each one", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      at = new Date(clock.epochMs());
    const { id: extraId } = await accepted(owner, "autumn-pass", { kind: "pass", lastDay: new Date("2026-12-19") });
    await accepted(owner, "last-day-pass", { kind: "pass", lastDay: new Date("2026-12-20") });
    for (let n = 0; n < 2; n++) {
      const sale = {
        userId: await createUser(database.prisma),
        extraId,
        priceCents: PLAYERS_SEE.priceCents,
        provider: "fake",
      };
      const { id: checkoutId } = await database.prisma.extraCheckout.create({
        data: {
          ...sale,
          extraVersion: 1,
          state: "paid",
          providerSessionId: crypto.randomUUID(),
          openedAt: at,
          paidAt: at,
        },
      });
      await database.prisma.extraPurchase.create({
        data: {
          ...sale,
          gameId: owner.id,
          makerUserId: owner.makerUserId,
          checkoutId,
          providerPaymentId: "payment-" + checkoutId,
          boughtAt: at,
        },
      });
    }
    const rows = await making.list();
    expect(rows).toHaveLength(2);
    expect(rows.find(({ code }) => code === "autumn-pass")).toMatchObject({
      state: "over",
      words: "Season over",
      lastDay: "2026-12-19",
      sold: 2,
    });
    expect(rows.find(({ code }) => code === "last-day-pass")).toMatchObject({
      state: "in_store",
      words: "In the store",
      sold: 0,
    });
  }));

it("takes an extra out of the store at once and puts it back as it was, and holds 20 at most", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      { id } = await accepted(owner, "frog-island"),
      full = { status: 400, message: "A game can have 20 extras." };
    expect(await making.setOff({ id }, true)).toMatchObject({ state: "off", words: "Out of the store" });
    const { offAt } = await database.prisma.gameExtra.findUniqueOrThrow({ where: { id } });
    clock.advance({ minutes: 5 });
    await making.setOff({ id }, true);
    expect(await database.prisma.gameExtra.findUniqueOrThrow({ where: { id } })).toMatchObject({ offAt });
    expect(await making.setOff({ code: "frog-island" }, false)).toMatchObject({ ...PLAYERS_SEE, state: "in_store" });
    for (let n = 2; n < EXTRAS_MAX; n++) await making.add({ name: `Level ${n}` });
    // One place is left, and their terminal and Studio ask for it at once.
    const both = await Promise.allSettled([making.add({ name: "Last" }), making.add({ name: "One more" })]);
    expect(refusals(both)).toEqual([full.message]);
    expect(await making.list()).toHaveLength(EXTRAS_MAX);
    // A change takes no room. One that is out of the store makes room, and needs it again to come back.
    await making.change({ id }, { priceCents: 99 });
    await making.setOff({ id }, true);
    await making.add({ name: "Room again" });
    await expect(making.setOff({ id }, false)).rejects.toMatchObject(full);
    await expect(making.setOff({ code: "level-2" }, false)).rejects.toMatchObject({ status: 404 });
  }));

it("does it all from Studio, by id, at most 60 times a minute", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      url = new URL(`https://ruken.test/api/make/${owner.slug}/extras`);
    const call = async (handler: unknown, method: string, body: BodyInit, extra?: string, headers: object = {}) => {
      const request = new Request(url, { method, body, headers: { origin: url.origin, ...headers } });
      const answer = await (handler as (event: object) => Promise<Response>)({
        request,
        url,
        params: { game: owner.slug, extra },
        locals: { viewer: { userId: owner.makerUserId }, root: { files } },
      });
      return { status: answer.status, said: answer.status === 204 ? null : await answer.json() };
    };
    const {
      said: { id },
    } = await call(add, "POST", JSON.stringify({ kind: "keep" }));
    expect(
      await call(
        change,
        "PATCH",
        JSON.stringify({ name: "Frog Island", says: "Twelve new levels.", priceCents: 299 }),
        id,
      ),
    ).toMatchObject({ status: 200, said: { id, code: "frog-island" } });
    expect(
      (await call(picture, "PUT", photo as BodyInit, id, { "content-length": String(photo.length) })).said.picture,
    ).toStartWith("/media/pictures/");
    const act = async (action: unknown, shown?: unknown) => call(state, "POST", JSON.stringify({ action, shown }), id),
      [shown] = await making.list();
    expect(await act("send")).toMatchObject({
      status: 409,
      said: { problem: "This changed while you were here. Load the page again." },
    });
    expect(await act("send", shown)).toMatchObject({
      status: 409,
      said: { problem: "Send your game for a check first." },
    });
    await sendGame(database.prisma, owner.id, new Date(clock.epochMs()));
    expect(await act("send", shown)).toMatchObject({ status: 200, said: { state: "waiting" } });
    for (const action of ["sell", undefined])
      expect(await act(action)).toMatchObject({ status: 400, said: { problem: "That didn't work. Try again." } });
    expect(await call(remove, "DELETE", "{}", id)).toEqual({ status: 204, said: null });
    expect(await making.list()).toEqual([]);
    // The minute may turn while this counts, so it stops at the first no.
    let last = await act("take-off");
    for (let n = 0; n < 130 && last.status === 404; n++) last = await act("take-off");
    expect(last).toEqual({ status: 429, said: { problem: "Wait a minute and try again." } });
  }));

it("opens the Store room, each question and one extra for their maker alone, and says why no player sees them", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      other = await shop(),
      where = { id: owner.id },
      at = `/make/${owner.slug}/store`;
    const { id } = await making.add({ kind: "keep", name: "Frog Island" });
    const asked = (address: string, { who = owner.makerUserId as string | null, production = false } = {}) => {
      const url = new URL("https://ruken.test" + address);
      return {
        url,
        request: new Request(url),
        params: { game: owner.slug, extra: id, step: "says" },
        setHeaders() {},
        locals: { viewer: who && { userId: who }, root: { files, auth: { production } } },
      } as never;
    };
    expect(await room(asked(at))).toMatchObject({
      slug: owner.slug,
      extras: [{ id, name: "Frog Island", state: "draft" }],
      closed: null,
    });
    expect(await newPage(asked(at + "/new"))).toMatchObject({ slug: owner.slug });
    expect(await stepPage(asked(`${at}/${id}/says`))).toMatchObject({
      extra: { id },
      step: "says",
      onechange: false,
      inbox: false,
    });
    expect(await stepPage(asked(`${at}/${id}/says?onechange&inbox`))).toMatchObject({ onechange: true, inbox: true });
    // One that isn't finished goes on from its first question without an answer.
    await expect(onePage(asked(`${at}/${id}`))).rejects.toMatchObject({ status: 303, location: `${at}/${id}/says` });
    await making.change({ id }, { says: "Twelve new levels.", priceCents: 299 });
    expect(await onePage(asked(`${at}/${id}`))).toMatchObject({ extra: { id, priceCents: 299 }, closed: null });

    for (const load of [room, newPage, onePage, stepPage] as ((event: never) => unknown)[]) {
      await expect((async () => load(asked(at, { who: other.owner.makerUserId })))()).rejects.toMatchObject({
        status: 404,
      });
      await expect((async () => load(asked(at, { who: null })))()).rejects.toMatchObject({
        status: 303,
        location: "/sign-in?next=" + encodeURIComponent(at),
      });
    }

    // Nobody can buy on Ruken yet, Ruken turned this store off, and the game is off Ruken, which can only be read.
    expect(await room(asked(at, { production: true }))).toMatchObject({ closed: "notOpen" });
    await database.prisma.gameStoreOff.create({
      data: { gameId: owner.id, why: "Reports", byId: owner.makerUserId, at: new Date(clock.epochMs()) },
    });
    expect(await room(asked(at))).toMatchObject({ closed: "ruken" });
    expect(await onePage(asked(`${at}/${id}`))).toMatchObject({ closed: "ruken" });
    await database.prisma.game.update({ where, data: { state: "taken_off" } });
    expect(await room(asked(at))).toMatchObject({ extras: [{ id }], closed: "gameOff" });
    expect(await onePage(asked(`${at}/${id}`))).toMatchObject({ closed: "gameOff" });
    await expect(newPage(asked(at + "/new"))).rejects.toMatchObject({ status: 303, location: at });
    await expect(stepPage(asked(`${at}/${id}/says`))).rejects.toMatchObject({ status: 303, location: `${at}/${id}` });
  }));

it("answers 404 for another maker's game, and changes nothing of one Ruken took down or holds", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      other = await shop(),
      { id } = await accepted(owner, "frog-island");
    const tries = (one: typeof making) => [
      () => one.add({ name: "Hats" }),
      () => one.change({ id }, { name: "Hats" }),
      () => one.picture({ id }, upload()),
      () => one.remove({ id }),
      () => one.setOff({ id }, true),
      () => one.send({ id }),
    ];
    // Someone else's own game doesn't have this extra. The game itself, asked for by someone else, isn't there.
    for (const work of tries(other.making).slice(1)) await expect(work()).rejects.toMatchObject({ status: 404 });
    for (const work of tries(makingExtras(files, { ...owner, makerUserId: other.owner.makerUserId }, clock)))
      await expect(work()).rejects.toMatchObject({ status: 404 });
    const where = { id: owner.id };
    await database.prisma.game.update({ where, data: { state: "taken_down" } });
    for (const work of tries(making))
      await expect(work()).rejects.toMatchObject({ message: "That can't be changed right now." });
    await database.prisma.game.update({ where, data: { state: "draft", makerUserId: "ruken-custodian" } });
    for (const work of [
      ...tries(making),
      ...tries(makingExtras(files, { ...owner, makerUserId: "ruken-custodian" }, clock)),
    ])
      await expect(work()).rejects.toMatchObject({ status: 404 });
    expect(await drafts(owner)).toEqual([]);
    expect(await database.prisma.gameExtra.findUniqueOrThrow({ where: { id } })).toMatchObject({ offAt: null });
    expect(await stored(owner)).toEqual([]);
  }));

it("cleans every picture, shows a waiting one to its maker and staff only, and an accepted one to all", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      { id } = await making.add({ name: "Frog Island" });
    const own = { userId: owner.makerUserId, isStaff: false },
      stranger = { userId: "stranger", isStaff: false },
      staff = { userId: "staff", isStaff: true },
      session = { userId: "staff", job: "checker" };
    const first = (await making.picture({ id }, upload())).picture!;
    expect(Buffer.from(await (await load(first, own)).arrayBuffer()).includes(PLACE)).toBe(false);
    for (const [viewer, at] of [[own], [staff, session]] as const) {
      const answer = await load(first, viewer, at && { ...at, ticks: [] });
      expect([answer.status, answer.headers.get("cache-control"), answer.headers.get("vary")]).toEqual([
        200,
        "private, no-store",
        "Cookie",
      ]);
    }
    // Someone on staff who isn't signed in to the staff side is a player like any other.
    for (const viewer of [null, stranger, staff]) expect((await load(first, viewer)).status).toBe(404);
    // A new picture takes the old one's file with it, and a file that isn't a picture changes nothing.
    const second = (await making.picture({ id }, upload())).picture!;
    await expect(making.picture({ id }, upload(new TextEncoder().encode("not a picture")))).rejects.toMatchObject({
      status: 400,
    });
    await expect(making.picture({ code: "nothing" }, upload())).rejects.toMatchObject({ status: 404 });
    const pictureKey = second.slice("/media/".length);
    expect(await stored(owner)).toEqual([pictureKey]);

    // Accepted, with a change beside it that gets a picture of its own.
    await making.remove({ id });
    expect(await stored(owner)).toEqual([]);
    await files.put(pictureKey, photo);
    const extra = await accepted(owner, "frog-island", { pictureKey });
    const next = (await making.picture({ id: extra.id }, upload())).change!.picture!;
    const open = async () => [(await load(second, null)).headers.get("cache-control"), (await load(next, null)).status];
    expect(await open()).toEqual(["public, max-age=31536000, immutable", 404]);
    expect((await load(next, own)).headers.get("cache-control")).toBe("private, no-store");
    // Buyers keep it once it is out of the store.
    await making.setOff({ id: extra.id }, true);
    expect(await open()).toEqual(["public, max-age=31536000, immutable", 404]);
    // Taking the change's picture away leaves the accepted one's file, also when the change had the same one.
    expect((await making.change({ id: extra.id }, { picture: null })).change!.picture).toBeNull();
    await making.remove({ id: extra.id });
    await making.change({ id: extra.id }, { priceCents: 99 });
    await making.remove({ id: extra.id });
    expect(await stored(owner)).toEqual([pictureKey]);
    await database.prisma.game.update({ where: { id: owner.id }, data: { state: "taken_down" } });
    expect((await load(second, null)).status).toBe(404);
    expect((await load(second, own)).headers.get("cache-control")).toBe("private, no-store");
  }));

it("leaves a picture alone that a child-safety case names", () =>
  inside(async () => {
    const { owner, making } = await shop(),
      { id } = await making.add({ name: "Frog Island" });
    const upTo = async () => keyOf((await making.picture({ id }, upload())).picture);
    const at = new Date(clock.epochMs()),
      locks = (key: string, lockedKey: string, more: object = {}) =>
        database.prisma.childSafetyCase.create({
          data: {
            kind: "picture",
            subjectId: id,
            key,
            lockedKey,
            wasUp: false,
            uploaderId: owner.makerUserId,
            facts: {},
            lockedAt: at,
            lockedById: "lead",
            ...more,
          },
        });
    const first = await upTo();
    await locks(first, `locked/${owner.publicId}.png`);
    const second = await upTo();
    await locks(`pictures/${owner.publicId}/gone.png`, second);
    // The Owner said that this one isn't harm and it came back, so it goes like any other.
    const third = await upTo();
    await locks(third, `locked/${owner.publicId}-third.png`, {
      settledAt: at,
      notHarmAt: at,
      notHarmById: "owner",
      clearsAt: at,
    });
    await making.remove({ id });
    expect((await stored(owner)).sort()).toEqual([first, second].sort());
  }));

it("keeps what was saved, and says so, when an old picture's file can't be deleted", () =>
  inside(async () => {
    const { owner } = await shop(),
      broken = new MemoryFileStore(),
      making = makingExtras(broken, owner, clock);
    broken.delete = () => Promise.reject(new TypeError("The bucket is down"));
    const log = spyOn(console, "error").mockImplementation(() => {});
    try {
      const { id } = await making.add({ name: "Frog Island" });
      const first = keyOf((await making.picture({ id }, upload())).picture),
        second = keyOf((await making.picture({ id }, upload())).picture);
      expect(second).not.toBe(first);
      expect(await drafts(owner)).toMatchObject([{ id, pictureKey: second }]);
      expect(await making.change({ id }, { picture: null })).toMatchObject({ id, picture: null });
      const third = keyOf((await making.picture({ id }, upload())).picture);
      await making.remove({ id });
      expect(await making.list()).toEqual([]);
      expect(broken.keys()).toEqual([first, second, third]);
      expect(log.mock.calls).toEqual(
        [first, second, third].map(key => [`${key} is unused and could not be deleted: TypeError`]),
      );
    } finally {
      log.mockRestore();
    }
  }));
