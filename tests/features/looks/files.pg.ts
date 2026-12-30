import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { STILLS, unpackStills } from "../../../src/features/childsafety/childsafety.browser.ts";
import {
  clipsOf,
  createGames,
  encodeClips,
  factsKeyOf,
  fileIdOf,
  finishRemovals,
  gamesRepository,
  ladderFolderOf,
  lookFolderOf,
  ownGameOr404,
  picturesOf,
  undoRemoval,
} from "../../../src/features/games/games.ts";
import type { Reason, Word } from "../../../src/features/looks/looks.browser.ts";
import { lookSoon, saidOfFiles, sweepLooks } from "../../../src/features/looks/looks.ts";
import { setAiLimit, type StaffJob } from "../../../src/features/record/record.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import type { Listing, Review } from "../../../src/features/staff/views.ts";
import { makingExtras } from "../../../src/features/store/store.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLooker, type Look, type Looker, type Sound } from "../../../src/lib/server/looker.ts";
import { POST as changeState } from "../../../src/routes/api/make/[game]/state/+server.ts";
import { POST as answerCase } from "../../../src/routes/api/staff/child-safety/[id=id]/+server.ts";
import { POST as decide } from "../../../src/routes/api/staff/games/[slug]/+server.ts";
import { POST as decideExtra } from "../../../src/routes/api/staff/listings/[listing=id]/+server.ts";
import { GET as media } from "../../../src/routes/media/[...key]/+server.ts";
import { load as inCheck } from "../../../src/routes/staff/games/[slug]/+page.server.ts";
import { load as extraWaits } from "../../../src/routes/staff/store/[listing=id]/+page.server.ts";
import { empty } from "../../support/empty.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { markedJpeg, pngFile } from "../../support/picture-files.ts";
import { atWork, played } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// What our AI says of the clips and pictures in a game (AI moderation spec, sections 2, 5 and 6). A person sees each one before players do,
// so its word is advice beside it. run.pg.ts has all else about a look, and game-files.pg.ts what a lock does to a game.
setDefaultTimeout(60_000);
const origin = "https://example.test",
  HOUR = 3600_000,
  PHONE = "Call 312-555-0101 ",
  plain = new Uint8Array([1, 2, 3, 4]);
type Kind = "clip" | "game_picture";
type Game = Awaited<ReturnType<typeof game>>;
type Staff = { userId: string; job: StaffJob };
const rae: Staff = { userId: "rae", job: "checker" },
  ava: Staff = { userId: "ava", job: "owner" };
function faked() {
  const made = createFakeLooker();
  if (made.name === "off") throw new Error("The fake one looks");
  return made;
}
const fake = faked(),
  later: Promise<void>[] = [];
let database: TestDatabase,
  db: TestDatabase["prisma"],
  clock: TestClock,
  files: MemoryFileStore,
  asked: Look[],
  glanced: Look[],
  heard: Sound[],
  games = 0,
  made = 0;

async function inside<T>(work: () => Promise<T>): Promise<T> {
  let answer: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer!;
}
const now = () => new Date(clock.epochMs()),
  noWait = () => Promise.resolve();
/** What somebody does while our AI looks at the next one, once. */
let during: () => Promise<unknown> = noWait;
/** The fake, which keeps what it was sent. Somebody gives their phone number in every clip that anything is said in. */
const watched: Looker = {
  ...fake,
  look: async look => {
    asked.push(look);
    const meanwhile = during;
    during = noWait;
    await meanwhile();
    return fake.look(look);
  },
  glance: look => {
    glanced.push(look);
    return fake.glance(look);
  },
  hear: async sound => {
    heard.push(sound);
    const got = await fake.hear(sound);
    return got.got === "words" ? { ...got, words: PHONE + got.words } : got;
  },
};
const root = () => ({
  looker: watched,
  files,
  looks: { saidKey: new Uint8Array(32), postLockSince: null },
  runInBackground: (task: () => Promise<void>) => {
    later.push(task());
  },
});
const sweep = () => inside(() => sweepLooks(root(), clock, noWait));
const turn = (name: string, off: boolean) => {
  const row = { off, why: "A test", byId: "ava", at: now() };
  return db.staffSwitch.upsert({ where: { name }, create: { name, ...row }, update: row });
};
const limit = (limitMicros: number) =>
  db.$transaction(tx => setAiLimit(tx, { limitMicros, changedById: "ava", now: now() }));
/** A game that is out, by someone who turned 18 then. */
async function game(adultOn = "2000-01-01") {
  const letter = String.fromCharCode(97 + games++),
    id = "moonhop" + letter,
    maker = "maker-" + letter,
    publicId = "gamefiles" + letter,
    slug = "moon-hop-" + letter;
  await db.user.create({
    data: {
      id: maker,
      name: "Pebble",
      email: maker + "@example.test",
      adultOn: new Date(adultOn),
      countryCode: "US",
      regionCode: "IL",
    },
  });
  await db.game.create({
    data: {
      id,
      publicId,
      slug,
      name: "Moon Hop",
      makerUserId: maker,
      oneLine: "Hop from crater to crater.",
      playsOn: "computer_only",
      repoFullName: "example/moon-hop",
      ageRating: "age_7",
      genres: ["racing"],
    },
  });
  await db.gamePull.create({
    data: {
      id: "pull-" + letter,
      gameId: id,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 3,
      connectHosts: [],
      pulledAt: now(),
    },
  });
  await db.game.update({ where: { id }, data: { state: "live", livePullId: "pull-" + letter, releasedAt: now() } });
  return { id, publicId, slug, maker };
}
/** Puts a clip or a picture in a game as its maker did just now. It shows and says what the marks do, a clip has its sizes, and a silent one `says` null. */
async function put(
  { id: gameId, publicId }: Game,
  kind: Kind,
  shows: string,
  { says = "", waits = false }: { says?: string | null; waits?: boolean } = {},
) {
  const hex = String(++made).padStart(16, "0"),
    row = { gameId, bytes: 4, createdAt: now() };
  if (kind === "clip") {
    const key = `clips/${publicId}/wide-${hex}.mp4`,
      position =
        (await db.gameClip.count({ where: { gameId } })) + (await db.gameHeldClip.count({ where: { gameId } }));
    const data = {
      ...row,
      key,
      position,
      shape: "wide" as const,
      contentType: "video/mp4",
      ladder: [240],
      encodedAt: now(),
    };
    if (waits) await db.gameHeldClip.create({ data });
    else await db.gameClip.create({ data });
    for (const name of [key, ...sizesOf(key)]) await files.put(name, plain);
    await files.put(
      factsKeyOf(key),
      new TextEncoder().encode(
        JSON.stringify({ width: 320, height: 240, durationMs: 2000, hasAudio: says !== null, sizes: [240] }),
      ),
    );
    await files.put(lookFolderOf(key) + "001.jpg", markedJpeg(shows));
    if (says !== null) await files.put(lookFolderOf(key) + "sound.m4a", new TextEncoder().encode(says));
    return { key, id: fileIdOf(key) };
  }
  const key = `pictures/${publicId}/${hex}.jpg`,
    position =
      (await db.gamePicture.count({ where: { gameId } })) + (await db.gameHeldPicture.count({ where: { gameId } }));
  const data = { ...row, key, position, contentType: "image/jpeg", alt: "The moon" };
  if (waits) await db.gameHeldPicture.create({ data });
  else await db.gamePicture.create({ data });
  await files.put(key, markedJpeg(shows));
  return { key, id: fileIdOf(key) };
}
/** Puts a picture on an extra that its maker works on, or on one in the store. */
async function draw({ id: gameId, publicId }: Game, shows: string, { inStore = false, waits = false } = {}) {
  const hex = String(++made).padStart(16, "0"),
    key = `pictures/${publicId}/${hex}.jpg`,
    extra = "extra" + hex.slice(-3);
  const row = {
    id: extra,
    gameId,
    code: extra,
    kind: "keep" as const,
    name: "Moon boots",
    says: "Boots for the moon.",
    priceCents: 299,
    pictureKey: key,
  };
  if (inStore) await db.gameExtra.create({ data: { ...row, version: 1, position: made, acceptedAt: now() } });
  else
    await db.extraDraft.create({
      data: { ...row, updatedAt: now(), ...(waits && { state: "waiting" as const, version: 1, sentAt: now() }) },
    });
  await files.put(key, markedJpeg(shows));
  return { key, id: fileIdOf(key), extra };
}
const sizesOf = (key: string) => ["240.mp4", "poster.jpg"].map(name => ladderFolderOf(key) + name);
const bytesOf = async (key: string) => new Uint8Array(await new Response((await files.get(key))!.body).arrayBuffer());
/** A game with enough in it that a clip or a picture more can be taken out, and nothing left to look at. Nothing else shows the same, as our AI is asked about that once. */
async function full() {
  const from = await game();
  await put(from, "clip", "[gore 1]", { says: null });
  for (let i = 0; i < 3; i++) await put(from, "game_picture", "[gore 1]");
  await sweep();
  [asked, heard] = [[], []];
  return from;
}
/** Its maker takes one out, with the button that undoes that for ten seconds. `undo` presses it, and `timeUp` is what happens after them. */
async function takeOut({ slug, maker }: Game, kind: Kind, key: string) {
  const owner = await ownGameOr404(createGames(gamesRepository(), clock), slug, maker),
    tasks: (() => Promise<void>)[] = [];
  const store = {
    files,
    runInBackground: (task: () => Promise<void>) => {
      tasks.push(task);
    },
  } as never;
  const taken = await (kind === "clip"
    ? clipsOf(store, owner, "wide", clock).remove(key, true)
    : picturesOf(files, owner, clock).remove(key, store));
  return {
    undo: () => undoRemoval(store, owner, taken!.token, clock),
    timeUp: async () => {
      for (const task of tasks.splice(0)) await task();
    },
  };
}
/** Its maker throws a game away that players don't have. */
async function throwAway({ slug, maker }: Game) {
  const request = new Request(origin, {
    method: "POST",
    body: JSON.stringify({ action: "throw-away" }),
    headers: { origin, "content-type": "application/json" },
  });
  expect(
    (
      await changeState({
        request,
        url: new URL(origin),
        params: { game: slug },
        locals: { root: root(), viewer: { userId: maker } },
      } as never)
    ).status,
  ).toBe(204);
}
const casesOf = (subjectId: string) => db.childSafetyCase.findMany({ where: { subjectId } });
/** What our AI says beside each of these. Nothing is one it wasn't asked about. */
async function said(...of: { key: string }[]) {
  const words = await inside(() => saidOfFiles(of.map(({ key }) => key)));
  return of.map(({ key }) => words.get(key));
}
/** What our store has of one, but for a locked copy: the file itself, its sizes, and any note that says it still has to go. */
const left = (key: string) =>
  files
    .keys()
    .filter(
      name =>
        name === key || (key.startsWith("clips/") && name.startsWith(ladderFolderOf(key))) || name.startsWith("undo/"),
    );
/** The stills and the sounds that are kept now, of any clip. */
const looks = () => files.keys().filter(key => key.includes("/look/"));
const fine: Word = { say: "fine" },
  unsure = (reason: Reason): Word => ({ say: "unsure", reason }),
  bad = (reason: Reason): Word => ({ say: "bad", reason });

/** The request that staff send to an address. */
const event = ({ userId, job }: Staff, params: object, body: object = {}) =>
  ({
    url: new URL(origin),
    params,
    request: new Request(origin, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    }),
    locals: {
      viewer: { userId, name: userId, ageBand: "adult", isStaff: true },
      staff: { userId, job, ticks: [], firstWeek: false, solo: false, sessionId: userId + "-staff" },
      root: {
        ...root(),
        auth: {},
        bans: { phoneKey: new Uint8Array(32) },
        ai: { decisions: createOffDecisions(), writer: createOffWriter() },
        play: {
          siteOrigin: origin,
          gameAddressPattern: "https://{name}.games.test",
          pathHost: "",
          passSecret: "example",
        },
      },
    },
  }) as never;
async function press(
  route: typeof decide | typeof decideExtra | typeof answerCase,
  staff: Staff,
  params: object,
  body: object,
) {
  const status = await inside(async () => (await route(event(staff, params, body))).status);
  await Promise.all(later.splice(0));
  return status;
}
const opened = async ({ slug }: Game) =>
  inside(async () => ((await inCheck(event(rae, { slug }))) as { view: Review }).view);

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  clock = new TestClock("2026-12-23T18:00:00Z");
  files = new MemoryFileStore();
  [asked, glanced, heard, games, during] = [[], [], [], 0, noWait];
  await empty(
    db,
    "User",
    "Game",
    "StaffRecord",
    "ChildSafetyCase",
    "AiCall",
    "AiLook",
    "AiFlag",
    "AiHold",
    "AiBudget",
    "StaffSwitch",
    "RateLimit",
  );
  for (const { userId, job } of [rae, ava]) {
    await db.user.create({ data: { id: userId, name: userId, email: userId + "@example.test" } });
    await db.staffAssignment.createMany({ data: rolesOf(job).map(role => ({ userId, role })) });
    await atWork(db, userId, job);
  }
  await turn("ai_looks", false);
  await limit(25_000_000);
});

it("hears a clip once it has its sizes, looks at its stills with what is said in it, and keeps neither", async () => {
  const from = await game(),
    clip = await put(from, "clip", "[gore 3]", { says: "[scam 70]" }),
    silent = await put(from, "clip", "[sexual 99]", { says: null });
  await db.gameClip.updateMany({ data: { encodedAt: null, ladder: [] } });
  await sweep();
  expect([asked, await said(clip, silent)]).toEqual([[], [undefined, undefined]]);
  await db.gameClip.updateMany({ data: { encodedAt: now(), ladder: [240] } });
  await sweep();
  expect(heard).toEqual([{ bytes: new TextEncoder().encode("[scam 70]"), ms: 2000 }]);
  expect(asked.map(({ stills }) => stills)).toEqual([true, true]);
  expect(asked.find(({ wrote }) => wrote)).toMatchObject({
    wrote: "Call ••• [scam 70]",
    around: { game: "", ages: "7 and up", kinds: "racing" },
    pictures: [{ bytes: markedJpeg("[gore 3]"), contentType: "image/jpeg" }],
  });
  for (const own of ["Moon Hop", "Pebble", from.slug, from.publicId, from.maker])
    expect(JSON.stringify(asked)).not.toContain(own);
  expect(await said(clip, silent)).toEqual([unsure("scam"), bad("sexual")]);
  // Its word is advice: both stay in the game, nobody gets a card, and the maker hears nothing.
  expect([await db.gameClip.count(), await db.aiFlag.count(), await db.moderationNotice.count()]).toEqual([2, 0, 0]);
  const kept = JSON.stringify([await db.aiLook.findMany(), await db.aiCall.findMany()], (_, value: unknown) =>
    typeof value === "bigint" ? String(value) : value,
  );
  for (const word of ["555-0101", "•••", "[scam"]) expect(kept).not.toContain(word);
  expect(
    (await db.aiCall.findMany({ where: { subjectId: clip.id } }))
      .map(({ purpose, answer }) => [purpose, answer])
      .sort(),
  ).toEqual([
    ["look", "scam"],
    ["look_hear", "words"],
  ]);
  expect([looks(), files.keys()]).toEqual([[], expect.arrayContaining([clip.key, ...sizesOf(clip.key)])]);
  // Nobody can change a clip, so it is asked about once.
  clock.advance(HOUR);
  await sweep();
  expect([asked.length, heard.length]).toEqual([2, 1]);
});

it("looks at each picture in a game and at a banner that waits, and never asks whether its maker needs help", async () => {
  await turn("ai_look_care", false);
  const from = await game(),
    up = await put(from, "game_picture", "[gore 97]"),
    waits = await put(from, "game_picture", "[private 60]", { waits: true });
  const banner = { key: `pictures/${from.publicId}/00000000000000b1.jpg` };
  await db.game.update({ where: { id: from.id }, data: { heldBannerKey: banner.key } });
  await files.put(banner.key, markedJpeg("[self_harm 99]"));
  await sweep();
  expect([
    asked.length,
    heard,
    asked.flatMap(({ questions }) => questions).filter(({ name }) => name === "self_harm"),
  ]).toEqual([3, [], []]);
  expect(JSON.stringify(asked)).not.toContain("Moon Hop");
  expect(await said(up, waits, banner)).toEqual([bad("violence"), unsure("private_info"), fine]);
  expect([await db.gamePicture.count(), await db.gameHeldPicture.count(), await db.aiFlag.count()]).toEqual([1, 1, 0]);
  clock.advance(HOUR);
  await sweep();
  expect(asked).toHaveLength(3);
});

it("sends nothing while the looks are off or of a maker under 18, and deletes stills that nobody asks for after a day", async () => {
  await turn("ai_looks", true);
  const from = await game(),
    early = await put(from, "clip", "[gore 97]");
  await sweep();
  expect([await said(early), looks().length]).toEqual([[undefined], 2]);
  clock.advance(26 * HOUR);
  await turn("ai_looks", false);
  const young = await game("2030-01-01"),
    clip = await put(young, "clip", "[gore 97]"),
    picture = await put(young, "game_picture", "[gore 97]"),
    waiting = await put(from, "clip", "[checker later]");
  await sweep();
  expect([await said(early, clip, picture, waiting), looks()]).toEqual([
    [undefined, undefined, undefined, null],
    expect.not.arrayContaining([lookFolderOf(early.key) + "001.jpg"]),
  ]);
  expect(files.keys()).toContain(sizesOf(early.key)[0]!);
  // A birthday that was put right while a clip waited counts at once.
  const before = asked.length;
  await db.user.update({ where: { id: from.maker }, data: { adultOn: new Date("2030-01-01") } });
  clock.advance(HOUR);
  await sweep();
  expect([asked.length, asked.every(({ stills }) => stills), glanced]).toEqual([before, true, []]);
});

it("leaves a clip to the hourly job, as one takes longer than there is after an answer", async () => {
  const from = await game();
  await put(from, "clip", "[checker later]");
  await put(from, "game_picture", "[checker later]");
  await sweep();
  clock.advance(2 * HOUR);
  [asked, heard] = [[], []];
  await inside(async () => {
    lookSoon(root(), rae.userId, clock, noWait);
    await Promise.all(later.splice(0));
  });
  expect([asked.length > 0, asked.some(({ stills }) => stills), heard]).toEqual([true, false, []]);
  // So many answers of "later" in a row rest the paid looks for ten minutes.
  clock.advance(HOUR);
  await sweep();
  expect([asked.some(({ stills }) => stills), heard.length]).toEqual([true, 1]);
});

it("has a clip wait up to a day for money, while the free checker looks at pictures", async () => {
  await limit(0);
  const from = await game(),
    clip = await put(from, "clip", "[gore 97]"),
    plainOne = await put(from, "game_picture", ""),
    odd = await put(from, "game_picture", "[sexual 99]");
  await sweep();
  // It can't see harm to a child in a picture, so when it finds nothing that is no answer.
  expect([asked, heard, glanced.length, await said(clip, plainOne, odd)]).toEqual([
    [],
    [],
    2,
    [null, null, unsure("sexual")],
  ]);
  await limit(25_000_000);
  clock.advance(HOUR);
  await sweep();
  expect([heard.length, await said(clip)]).toEqual([1, [bad("violence")]]);
  await limit(0);
  const late = await put(from, "clip", "[gore 96]");
  await sweep();
  expect(looks()).toHaveLength(2);
  clock.advance(26 * HOUR);
  await limit(25_000_000);
  await sweep();
  expect([heard.length, await said(late), looks()]).toEqual([1, [null], []]);
});

it("is never sure of a clip it can't hear, and says nothing of one it can't read or that is past thirty a day", async () => {
  const from = await game(),
    deaf = await put(from, "clip", "", { says: "[sound unread]" }),
    broken = await put(from, "clip", "[gore 97]");
  await files.delete(lookFolderOf(broken.key) + "001.jpg");
  await sweep();
  expect([asked.length, await said(deaf, broken), looks()]).toEqual([1, [unsure("other"), null], []]);
  const many = await game();
  await db.rateLimit.create({
    data: {
      id: "files-of-today",
      key: "api:look:file:2026-12-23:" + many.maker,
      count: 29,
      lastRequest: BigInt(clock.epochMs()),
    },
  });
  const last = [await put(many, "game_picture", ""), await put(many, "clip", "", { says: null })];
  await sweep();
  expect([asked.length, glanced, (await said(...last)).filter(word => word === null), await db.aiFlag.count()]).toEqual(
    [2, [], [null], 0],
  );
});

it.each<[string, Kind, { shows?: string; says?: string; waits?: boolean }, Word]>([
  ["a clip that shows it", "clip", { shows: "[child 90][gore 70]" }, unsure("violence")],
  ["a clip where it is said", "clip", { says: "[child 90]" }, fine],
  ["a clip whose words it refuses", "clip", { says: "[sound refused]", waits: true }, unsure("other")],
  ["a picture", "game_picture", { shows: "[child 90]" }, fine],
  ["a picture that waits", "game_picture", { shows: "[child refused]", waits: true }, fine],
])(
  "locks %s when it could harm a child, for the Owner alone, and doesn't ask again once they say that it isn't",
  async (_, kind, { shows = "", ...more }, rest) => {
    const from = await game(),
      { key, id } = await put(from, kind, shows, more),
      up = !more.waits;
    const served = async () => {
      const found = new Set<number>();
      for (const one of kind === "clip" ? [key, ...sizesOf(key)] : [key])
        found.add(
          await inside(
            async () =>
              (
                await media({
                  params: { key: one },
                  locals: (event(rae, {}) as { locals: object }).locals,
                  request: new Request(origin),
                } as never)
              ).status,
          ),
        );
      return [...found];
    };
    await sweep();
    const found = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } }),
      before = asked.length + heard.length;
    expect(found).toMatchObject({
      kind,
      key,
      wasUp: up,
      uploaderId: from.maker,
      lockedById: "ai",
      settledAt: expect.any(Date),
      reportedAt: null,
    });
    expect([await served(), files.keys()]).toEqual([[404], [found.lockedKey]]);
    expect(
      await db.game.findUniqueOrThrow({
        where: { id: from.id },
        include: { clips: true, heldClips: true, pictures: true, heldPictures: true },
      }),
    ).toMatchObject({ state: "live", clips: [], heldClips: [], pictures: [], heldPictures: [] });
    expect([
      await db.aiFlag.count(),
      (await db.moderationNotice.findMany()).map(({ userId, kind }) => [userId, kind]),
    ]).toEqual([0, up ? [[from.maker, "post_hidden"]] : []]);
    expect(await press(answerCase, ava, { id: found.id }, { do: "show" })).toBe(200);
    expect(await press(answerCase, ava, { id: found.id }, { do: "not-harm", gone: false })).toBe(200);
    // It gets new sizes, as any clip does.
    for (const table of [db.gameClip, db.gameHeldClip] as { updateMany(change: object): Promise<unknown> }[])
      await table.updateMany({ data: { encodedAt: now(), ladder: [240] } });
    clock.advance(HOUR);
    await sweep();
    expect([asked.length + heard.length, await db.childSafetyCase.count(), await said({ key })]).toEqual([
      before,
      1,
      [rest],
    ]);
  },
);

it.each(["clip", "game_picture"] as const)(
  "gives the Owner a %s that could harm a child and was taken out while our AI looked, and its maker can't undo that",
  async kind => {
    const from = await full(),
      { key, id } = await put(from, kind, "[child 90]", { says: null }),
      before = await bytesOf(key);
    let taken: Awaited<ReturnType<typeof takeOut>> | undefined;
    during = async () => {
      taken = await takeOut(from, kind, key);
    };
    await sweep();
    const [found, ...more] = await casesOf(id);
    expect([more, found]).toMatchObject([
      [],
      {
        kind,
        key,
        lockedKey: `locked/taken/${kind}/${id}.${key.split(".").at(-1)}`,
        uploaderId: from.maker,
        wasUp: true,
        lockedById: "ai",
        sentAt: now(),
        settledAt: expect.any(Date),
        notHarmAt: null,
        facts: { taken: "kept", post: { game: "Moon Hop", address: "/g/" + from.slug } },
      },
    ]);
    expect([
      await bytesOf(found!.lockedKey),
      files.keys().filter(name => name === key || name.startsWith(ladderFolderOf(key))),
    ]).toEqual([before, []]);
    await expect(inside(() => taken!.undo())).rejects.toMatchObject({ status: 409 });
    await inside(() => taken!.timeUp());
    expect(files.keys()).toContain(found!.lockedKey);
    // It never goes back into the game by itself, not after a wrong call either. Its maker hears nothing, as they took it out.
    expect(await press(answerCase, ava, { id: found!.id }, { do: "show" })).toBe(200);
    expect(await press(answerCase, ava, { id: found!.id }, { do: "not-harm", gone: false })).toBe(409);
    expect(await press(answerCase, ava, { id: found!.id }, { do: "not-harm", gone: true })).toBe(200);
    clock.advance(HOUR);
    await sweep();
    expect([
      asked.length,
      (await casesOf(id)).length,
      files.keys().includes(found!.lockedKey),
      await db.moderationNotice.count(),
    ]).toEqual([1, 1, true, 0]);
    expect([await db.gameClip.count({ where: { key } }), await db.gamePicture.count({ where: { key } })]).toEqual([
      0, 0,
    ]);
  },
);

it.each(["clip", "game_picture"] as const)(
  "keeps a %s that could harm a child whole for the Owner when its game is thrown away meanwhile",
  async kind => {
    // Its maker's press goes by the real time.
    clock.set(new Date().toISOString());
    const from = await game(),
      { key, id } = await put(from, kind, "[child 90]", { says: null }),
      before = await bytesOf(key);
    await db.game.update({ where: { id: from.id }, data: { state: "taken_off" } });
    let meanwhile: string[] = [];
    during = async () => {
      await throwAway(from);
      meanwhile = left(key);
    };
    await sweep();
    const [found, ...more] = await casesOf(id);
    expect([more, found]).toMatchObject([
      [],
      {
        kind,
        key,
        lockedKey: `locked/taken/${kind}/${id}.${key.split(".").at(-1)}`,
        uploaderId: from.maker,
        wasUp: false,
        settledAt: expect.any(Date),
        facts: { taken: "kept" },
      },
    ]);
    // The sizes of a clip go at once, as anyone is served those.
    expect(meanwhile).toEqual([key, expect.stringMatching(/^undo\/later\//)]);
    expect([await bytesOf(found!.lockedKey), files.keys()]).toEqual([before, [found!.lockedKey]]);
    expect(await press(answerCase, ava, { id: found!.id }, { do: "show" })).toBe(200);
  },
);

it.each<[Kind, "takes it out" | "throws its game away"]>([
  ["clip", "takes it out"],
  ["clip", "throws its game away"],
  ["game_picture", "takes it out"],
  ["game_picture", "throws its game away"],
])("never deletes a %s that could harm a child and has no case yet when its maker %s", async (kind, how) => {
  const from = await full(),
    { key, id } = await put(from, kind, "[child 90]", { says: null }),
    before = await bytesOf(key);
  // The run stops once the answer is written down, before the case is.
  await db.$executeRaw`ALTER TABLE "ChildSafetyCase" ADD CONSTRAINT stopped CHECK (false) NOT VALID`;
  try {
    await sweep();
  } finally {
    await db.$executeRaw`ALTER TABLE "ChildSafetyCase" DROP CONSTRAINT stopped`;
  }
  expect([await casesOf(id), files.keys().includes(key)]).toEqual([[], true]);
  if (how === "takes it out") await inside(async () => (await takeOut(from, kind, key)).timeUp());
  else {
    await db.game.update({ where: { id: from.id }, data: { state: "taken_off" } });
    await inside(() => throwAway(from));
  }
  expect(left(key)).toEqual([key, expect.stringMatching(/^undo\/later\//)]);
  // Nor does it get new sizes, which anyone would be served.
  const sized: string[] = [],
    encoder = {
      stream: async (one: string) => {
        sized.push(one);
      },
    };
  await inside(() =>
    encodeClips({ files, encoder, auth: { production: true }, runInBackground: () => {} } as never, clock),
  );
  expect(sized).toEqual([]);
  clock.advance(HOUR);
  await sweep();
  const [found, ...more] = await casesOf(id);
  expect([more, found]).toMatchObject([
    [],
    {
      kind,
      key,
      lockedKey: `locked/taken/${kind}/${id}.${key.split(".").at(-1)}`,
      uploaderId: from.maker,
      settledAt: expect.any(Date),
      facts: { taken: "kept" },
    },
  ]);
  expect([await bytesOf(found!.lockedKey), left(key)]).toEqual([before, []]);
});

it.each(["clip", "game_picture"] as const)(
  "clears a copy of a taken %s that has no case, but never while its harm hasn't reached the Owner",
  async kind => {
    const from = await full(),
      { key, id } = await put(from, kind, "[child 90]", { says: null }),
      before = await bytesOf(key);
    const copy = `locked/taken/${kind}/${id}.${key.split(".").at(-1)}`,
      copies = () => files.keys().filter(name => name.startsWith("locked/"));
    await files.put(`locked/taken/${kind}/${fileIdOf(`clips/${from.publicId}/wide-00000000000000ff.mp4`)}.jpg`, plain);
    during = async () => {
      await (await takeOut(from, kind, key)).timeUp();
    };
    // Each run stops once the copy is made, before the case is.
    await db.$executeRaw`ALTER TABLE "ChildSafetyCase" ADD CONSTRAINT stopped CHECK (false) NOT VALID`;
    try {
      for (let runs = 0; runs < 2; runs++) {
        await sweep();
        expect([copies(), await casesOf(id)]).toEqual([[copy], []]);
        clock.advance(HOUR);
      }
    } finally {
      await db.$executeRaw`ALTER TABLE "ChildSafetyCase" DROP CONSTRAINT stopped`;
    }
    await sweep();
    const [found, ...more] = await casesOf(id);
    expect([more, found]).toMatchObject([
      [],
      { kind, key, lockedKey: copy, uploaderId: from.maker, facts: { taken: "kept" } },
    ]);
    expect([await bytesOf(copy), copies(), left(key)]).toEqual([before, [copy], []]);
  },
);

it.each(["clip", "game_picture"] as const)(
  "deletes a %s that was taken out while our AI looked, once it finds nothing",
  async kind => {
    const from = await full(),
      { key, id } = await put(from, kind, "", { says: null });
    let meanwhile: string[] = [];
    during = async () => {
      await (await takeOut(from, kind, key)).timeUp();
      meanwhile = left(key);
    };
    await sweep();
    expect([meanwhile, left(key), await casesOf(id)]).toEqual([[key, expect.stringMatching(/^undo\/later\//)], [], []]);
  },
);

it("makes no sizes of a clip that is taken out while the encoder lists what to do, and deletes those it had begun by then", async () => {
  const from = await full(),
    { key } = await put(from, "clip", "", { says: null }),
    sized: string[] = [],
    seen: string[][] = [],
    list = files.list.bind(files);
  const encoder = {
      stream: async (one: string) => {
        sized.push(one);
      },
    },
    note = expect.stringMatching(/^undo\/later\//);
  during = async () => {
    await files.delete(factsKeyOf(key));
    // The encoder has its list, and then its maker takes the clip out.
    files.list = async folder => {
      const found = await list(folder);
      if (folder !== "clips/") return found;
      files.list = list;
      await (await takeOut(from, "clip", key)).timeUp();
      return found;
    };
    await encodeClips({ files, encoder, auth: { production: true }, runInBackground: () => {} } as never, clock);
    seen.push(left(key));
    // An encoder that had begun before stores its sizes now. The file itself still stays, as our AI looks at it.
    for (const name of sizesOf(key)) await files.put(name, plain);
    await finishRemovals(files, clock);
    seen.push(left(key));
  };
  await sweep();
  expect([sized, seen, left(key)]).toEqual([
    [],
    [
      [key, note],
      [key, note],
    ],
    [],
  ]);
});

it.each(["clip", "game_picture"] as const)(
  "keeps for the Owner what it was sent of a %s that could harm a child, once the file itself is gone",
  async kind => {
    const from = await game(),
      { key, id } = await put(from, kind, "[child 90]", { says: null });
    await db.game.update({ where: { id: from.id }, data: { state: "taken_off" } });
    during = async () => {
      await throwAway(from);
      await files.delete(key);
    };
    await sweep();
    const [found, ...more] = await casesOf(id);
    expect([more, found]).toMatchObject([
      [],
      {
        kind,
        key,
        lockedKey: `locked/taken/${kind}/${id}.${kind === "clip" ? STILLS : "jpg"}`,
        uploaderId: from.maker,
        wasUp: false,
        settledAt: expect.any(Date),
        facts: { taken: "kept" },
      },
    ]);
    const kept = await bytesOf(found!.lockedKey);
    expect(kind === "clip" ? unpackStills(kept.buffer) : [kept]).toEqual([markedJpeg("[child 90]")]);
    expect(files.keys()).toEqual([found!.lockedKey]);
    expect(await press(answerCase, ava, { id: found!.id }, { do: "show" })).toBe(200);
  },
);

it("still tells the Owner who and when once nothing is left of a clip that could harm a child", async () => {
  const from = await game(),
    { key, id } = await put(from, "clip", "[child 90]", { says: null }),
    sentAt = now(),
    store = files.put.bind(files);
  await db.game.update({ where: { id: from.id }, data: { state: "taken_off" } });
  // Our store is down when it answers, so what it was sent is gone with that run.
  during = async () => {
    await throwAway(from);
    await files.delete(key);
    files.put = () => Promise.reject(new Error("The store is down"));
  };
  await sweep();
  expect(await casesOf(id)).toEqual([]);
  files.put = store;
  clock.advance(HOUR);
  await sweep();
  const [found, ...more] = await casesOf(id);
  expect([more, found]).toMatchObject([
    [],
    {
      kind: "clip",
      key,
      uploaderId: from.maker,
      sentAt,
      lockedAt: now(),
      settledAt: now(),
      facts: { taken: "lost", post: { game: "Moon Hop" } },
    },
  ]);
  expect([asked.length, files.keys()]).toEqual([1, []]);
  // There is nothing to open first.
  expect(await press(answerCase, ava, { id: found!.id }, { do: "not-harm", gone: true })).toBe(200);
});

it("locks a clip that was taken out and put back while our AI looked as it does any other", async () => {
  const from = await full(),
    { key, id } = await put(from, "clip", "[child 90]", { says: null });
  during = async () => {
    await (await takeOut(from, "clip", key)).undo();
  };
  await sweep();
  const [found, ...more] = await casesOf(id);
  expect([more, found]).toMatchObject([
    [],
    { kind: "clip", key, wasUp: true, settledAt: expect.any(Date), facts: { from: { gameId: from.id } } },
  ]);
  expect(found!.facts).not.toHaveProperty("taken");
  expect([
    await db.gameClip.count({ where: { key } }),
    files.keys().includes(key),
    (await db.moderationNotice.findMany()).map(({ userId, kind }) => [userId, kind]),
  ]).toEqual([0, false, [[from.maker, "post_hidden"]]]);
});

it("looks once at a picture that only news has, and at a banner that was let in before the hourly job ran", async () => {
  const from = await game(),
    news = { key: `pictures/${from.publicId}/00000000000000c1.jpg` },
    banner = { key: `pictures/${from.publicId}/00000000000000c2.jpg` };
  await db.gameUpdate.create({
    data: { gameId: from.id, title: "Night pond", body: "A new pond.", pictureKey: news.key, publishedAt: now() },
  });
  await db.game.update({ where: { id: from.id }, data: { bannerKey: banner.key } });
  await files.put(news.key, markedJpeg("[gore 97]"));
  await files.put(banner.key, markedJpeg("[private 60]"));
  await sweep();
  expect([asked.length, await said(news, banner)]).toEqual([2, [bad("violence"), unsure("private_info")]]);
  clock.advance(HOUR);
  await sweep();
  expect(asked).toHaveLength(2);
});

it("stands beside each one for whoever checks the game, which can be let in with no answer", async () => {
  const from = await game(),
    up = await put(from, "game_picture", "[sexual 99]"),
    clip = await put(from, "clip", "", { waits: true }),
    late = await put(from, "clip", "[checker later]", { waits: true });
  await db.gamePull.create({
    data: {
      id: "pull-new",
      gameId: from.id,
      commitSha: "b".repeat(40),
      fileCount: 1,
      totalBytes: 3,
      connectHosts: [],
      pulledAt: now(),
    },
  });
  await db.game.update({ where: { id: from.id }, data: { pendingPullId: "pull-new", pendingSince: now() } });
  const beside = async () => {
    const { clips, pictures } = await opened(from);
    return [clip, late, up].map(({ key }) => [...clips, ...pictures].find(one => one.key === key)!.ai);
  };
  expect(await beside()).toEqual([undefined, undefined, undefined]);
  await sweep();
  expect(await beside()).toEqual([fine, null, bad("sexual")]);
  await played(db, { kind: "game", id: from.id }, [rae.userId], now());
  expect(await press(decide, rae, { slug: from.slug }, { do: "accept", version: (await opened(from)).version })).toBe(
    200,
  );
  expect(
    (await db.gameClip.findMany({ where: { gameId: from.id }, orderBy: { position: "asc" } })).map(({ key }) => key),
  ).toEqual([clip.key, late.key]);
  // The answer still comes after that, when there is one.
  await files.put(lookFolderOf(late.key) + "001.jpg", markedJpeg("[gore 97]"));
  clock.advance(HOUR);
  await sweep();
  expect(await beside()).toEqual([fine, bad("violence"), bad("sexual")]);
  // Whoever may not lock what is in a game, as it is their own, reads nothing of what our AI says of it.
  await db.game.update({ where: { id: from.id }, data: { makerUserId: rae.userId } });
  expect(await beside()).toEqual([undefined, undefined, undefined]);
});

it("looks once at the picture of an extra, on what its maker works on and in the store, and never at one by a maker under 18", async () => {
  await turn("ai_looks", true);
  const from = await game(),
    drawn = await draw(from, "[gore 97]"),
    sold = await draw(from, "[private 60]", { inStore: true }),
    young = await draw(await game("2030-01-01"), "[gore 97]");
  await sweep();
  expect([asked, await said(drawn, sold, young)]).toEqual([[], [undefined, undefined, undefined]]);
  await turn("ai_looks", false);
  await sweep();
  expect([asked.length, await said(drawn, sold, young)]).toEqual([
    2,
    [bad("violence"), unsure("private_info"), undefined],
  ]);
  // A person reads its name and what players get, so neither is sent.
  for (const words of ["Moon Hop", "Moon boots", "Boots for the moon"])
    expect(JSON.stringify(asked)).not.toContain(words);
  expect([
    await db.aiFlag.count(),
    await db.extraDraft.count({ where: { pictureKey: drawn.key } }),
    await db.gameExtra.count({ where: { pictureKey: sold.key } }),
  ]).toEqual([0, 1, 1]);
  clock.advance(HOUR);
  await sweep();
  expect(asked).toHaveLength(2);
});

type Lets = "puts another in its place" | "takes it away" | "deletes the extra";
/** What a maker does with the picture of an extra that they work on. */
const letGo: Record<Lets, (making: ReturnType<typeof makingExtras>, id: string) => Promise<unknown>> = {
  "puts another in its place": (making, id) => {
    const png = pngFile();
    return making.picture(
      { id },
      new Request(origin, { method: "PUT", body: png as BodyInit, headers: { "content-length": String(png.length) } }),
    );
  },
  "takes it away": (making, id) => making.change({ id }, { picture: null }),
  "deletes the extra": (making, id) => making.remove({ id }),
};
it.each<[Lets, "" | "[child 90]"]>([
  ["puts another in its place", "[child 90]"],
  ["takes it away", "[child 90]"],
  ["deletes the extra", "[child 90]"],
  ["puts another in its place", ""],
  ["takes it away", ""],
  ["deletes the extra", ""],
])(
  "keeps the picture of an extra while our AI looks when its maker %s, and after that for the Owner alone when it could harm a child: %p",
  async (how, shows) => {
    const from = await game(),
      { key, id, extra } = await draw(from, shows),
      before = await bytesOf(key);
    let meanwhile: string[] = [];
    during = async () => {
      await letGo[how](
        makingExtras(files, await ownGameOr404(createGames(gamesRepository(), clock), from.slug, from.maker), clock),
        extra,
      );
      meanwhile = left(key);
    };
    await sweep();
    expect(meanwhile).toEqual([key, expect.stringMatching(/^undo\/later\//)]);
    expect([
      left(key),
      await db.extraDraft.count({ where: { pictureKey: key } }),
      await db.moderationNotice.count(),
    ]).toEqual([[], 0, 0]);
    const cases = await casesOf(id);
    expect(cases).toMatchObject(
      !shows
        ? []
        : [
            {
              kind: "game_picture",
              key,
              lockedKey: `locked/taken/game_picture/${id}.jpg`,
              uploaderId: from.maker,
              wasUp: false,
              lockedById: "ai",
              settledAt: expect.any(Date),
              facts: { taken: "kept", post: { game: "Moon Hop" } },
            },
          ],
    );
    for (const { lockedKey } of cases) expect(await bytesOf(lockedKey)).toEqual(before);
  },
);

it("stands beside the picture of an extra that waits, which can be let in with no answer, and locks one in the store that could harm a child", async () => {
  const from = await game(),
    late = await draw(from, "[checker later]", { waits: true }),
    seen = await draw(from, "[gore 97]", { waits: true });
  const beside = ({ extra }: typeof late) =>
    inside(async () =>
      ((await extraWaits(event(rae, { listing: extra }))) as { view: Listing }).view.pictures.map(({ key, ai }) => [
        key,
        ai,
      ]),
    );
  expect(await beside(late)).toEqual([[late.key, undefined]]);
  await sweep();
  expect([await beside(late), await beside(seen)]).toEqual([[[late.key, null]], [[seen.key, bad("violence")]]]);
  await played(db, { kind: "extra", id: late.extra }, [rae.userId], now());
  expect(await press(decideExtra, rae, { listing: late.extra }, { version: 1, decision: "accepted" })).toBe(200);
  expect(
    await press(
      decideExtra,
      rae,
      { listing: seen.extra },
      { version: 1, decision: "sent_back", reasons: ["something_else"], note: "Use a picture of the boots." },
    ),
  ).toBe(200);
  expect((await db.gameExtra.findUniqueOrThrow({ where: { id: late.extra } })).pictureKey).toBe(late.key);
  // The answer comes after that, and players have it by then.
  await files.put(late.key, markedJpeg("[child 90]"));
  clock.advance(HOUR);
  await sweep();
  expect(await casesOf(late.id)).toMatchObject([
    {
      kind: "game_picture",
      key: late.key,
      wasUp: true,
      lockedById: "ai",
      settledAt: expect.any(Date),
      facts: { from: { gameId: from.id, places: [{ as: "extra", id: late.extra, up: true }] } },
    },
  ]);
  expect([
    await db.gameExtra.findUniqueOrThrow({ where: { id: late.extra } }),
    files.keys().includes(late.key),
  ]).toMatchObject([{ pictureKey: null, offAt: null, name: "Moon boots" }, false]);
  expect(
    (await db.moderationNotice.findMany()).filter(({ kind }) => kind === "post_hidden").map(({ userId }) => userId),
  ).toEqual([from.maker]);
});
