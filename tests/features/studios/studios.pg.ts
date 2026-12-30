// A studio's team in a real database: who can be asked and by whom, who may change what, how someone goes, and what each may open.
import { afterAll, beforeAll, expect, it } from "bun:test";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { teamsOf } from "../../../src/features/accounts/accounts.ts";
import { forMaker, studioInboxCount } from "../../../src/features/gethelp/gethelp.ts";
import { inboxNew, inboxPage } from "../../../src/features/inbox/inbox.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import {
  actingAt,
  answerInvite,
  heldTeam,
  invitationsTo,
  invitationTo,
  invite,
  leaveStudio,
  ownsPaused,
  peopleOn,
  removeMember,
  setRole,
  showMember,
  startStudio,
  studiosOf,
  takeInviteBack,
  teamView,
  workIn,
} from "../../../src/features/studios/studios.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";
import { asRequest } from "../../support/books.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: PrismaClient;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const clock = new TestClock("2026-12-20T12:00:00Z"),
  day = 86_400_000;
const inside = <T>(work: () => Promise<T>) => asRequest(db, work);
let made = 0;
/** Someone with a page, and their id and address. */
async function person(name: string, more: { young?: boolean; listed?: boolean; status?: "pending_deletion" } = {}) {
  const handle = `${name}${++made}`;
  await db.user.create({
    data: {
      id: handle,
      name,
      email: `${handle}@example.test`,
      adultOn: new Date(more.young ? "2030-01-01" : "2020-01-01"),
      status: more.status ?? "active",
      makerPage: { create: { handle, name, listed: more.listed ?? true } },
    },
  });
  return handle;
}
/** Two people who follow each other. */
const befriend = (a: string, b: string) =>
  db.makerFollow.createMany({
    data: [
      { followerId: a, makerId: b },
      { followerId: b, makerId: a },
    ].map(row => ({ ...row, followedAt: new Date(clock.epochMs()) })),
  });
async function studio(owner: string, name = "Pixel Fern") {
  const said = await inside(() =>
    startStudio(owner, name, `${name.replaceAll(" ", "").toLowerCase()}${++made}`, undefined, clock),
  );
  if (!("id" in said)) throw new Error(JSON.stringify(said));
  return said.id;
}
async function join(owner: string, id: string, who: string, role: "owner" | "numbers" = "numbers") {
  expect(await inside(() => invite(owner, id, who, role, clock))).toMatchObject({ done: true });
  clock.advance(1000);
  expect(await inside(() => answerInvite(who, id, true, clock))).toEqual({ done: true });
}
async function game(makerUserId: string, state: "live" | "draft" = "draft") {
  const n = ++made,
    letters = String.fromCharCode(97 + n / 26, 97 + (n % 26)),
    slug = "team-game-" + letters;
  const { id } = await db.game.create({
    data: {
      publicId: "teamgame" + letters,
      slug,
      makerUserId,
      name: "Moss Runner",
      oneLine: "A game about moss.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_3",
    },
  });
  if (state === "live") {
    const pull = await db.gamePull.create({
      data: {
        id: crypto.randomUUID(),
        gameId: id,
        commitSha: "a".repeat(40),
        fileCount: 1,
        totalBytes: 10n,
        connectHosts: [],
        pulledAt: new Date(clock.epochMs()),
      },
    });
    await db.game.update({ where: { id }, data: { state, livePullId: pull.id } });
  }
  return slug;
}
const viewer = (userId: string, ageBand: "adult" | "under18" = "adult") => ({
  userId,
  name: userId,
  handle: userId,
  sessionId: "s",
  isMember: true,
  isStaff: false,
  ageVerified: true,
  ageBand,
});

it("starts a studio with its own page, and its founder works there from then on", async () => {
  const mia = await person("mia"),
    id = await studio(mia);
  expect(await inside(() => teamView(mia, id, clock))).toMatchObject({
    id,
    name: "Pixel Fern",
    role: "owner",
    last: true,
    asked: [],
    people: [{ handle: mia, you: true, role: "owner", shown: true }],
  });
  expect(await inside(() => studiosOf(mia, clock))).toMatchObject([
    { id: null, name: "mia", role: null, now: false },
    { id, name: "Pixel Fern", role: "owner", now: true },
  ]);
  // Nobody can sign in to it.
  expect(await db.account.count({ where: { userId: id } })).toBe(0);
  expect((await db.user.findUniqueOrThrow({ where: { id } })).email).toEndWith("@studio.invalid");
  expect(await inside(() => workIn(mia, null, clock))).toEqual({ done: true });
  expect((await inside(() => studiosOf(mia, clock))).map(row => row.now)).toEqual([true, false]);
  const jo = await person("jo");
  expect(await inside(() => workIn(jo, id, clock))).toEqual({ problem: "gone" });
});

it("starts none for someone under 18, without a name, or on an address that is taken", async () => {
  const mia = await person("mia"),
    kid = await person("kid", { young: true });
  const start = (who: string, name: string, handle: string) =>
    inside(() => startStudio(who, name, handle, undefined, clock));
  expect(await start(kid, "Kid Games", "kidgames")).toEqual({ problem: "young" });
  expect(await start(mia, "  ", "blank")).toEqual({ problem: "name" });
  expect(await start(mia, "x".repeat(41), "long")).toEqual({ problem: "name" });
  expect(await start(mia, "Fern", "no spaces")).toEqual({ problem: "handle" });
  expect(await start(mia, "Fern", mia)).toEqual({ problem: "taken" });
  expect(await start(mia, "Ruken", "ruken")).toEqual({ problem: "taken" });
  expect(await db.studioMember.count({ where: { userId: { in: [mia, kid] } } })).toBe(0);
});

it("asks someone, who sees who asks and for what, and is on the team only once they say yes", async () => {
  const mia = await person("mia"),
    jo = await person("jo"),
    id = await studio(mia);
  expect(await inside(() => invite(mia, id, `https://ruken.io/@${jo}`, "numbers", clock))).toEqual({
    done: true,
    name: "jo",
  });
  expect(await inside(() => invite(mia, id, jo, "owner", clock))).toEqual({ problem: "asked" });
  expect(await inside(() => invitationTo(jo, id, clock))).toMatchObject({
    studio: "Pixel Fern",
    by: "mia",
    role: "numbers",
    people: [{ name: "mia" }],
  });
  const options = { opensAt: null, clock };
  expect((await inside(() => inboxPage(viewer(jo), options))).rows).toMatchObject([
    { kind: "studio_invite", name: "mia", targetId: id, extra: { studio: "Pixel Fern" } },
  ]);
  expect(await inside(() => inboxNew(viewer(jo), options))).toBe(1);
  expect(await inside(() => teamView(jo, id, clock))).toBeNull();
  expect((await inside(() => teamView(mia, id, clock)))?.asked).toMatchObject([{ handle: jo, role: "numbers" }]);
  clock.advance(1000);
  expect(await inside(() => answerInvite(jo, id, true, clock))).toEqual({ done: true });
  expect(await inside(() => answerInvite(jo, id, true, clock))).toEqual({ problem: "gone" });
  expect(await inside(() => invite(mia, id, jo, "numbers", clock))).toEqual({ problem: "member" });
  expect(await inside(() => invitationTo(jo, id, clock))).toBeNull();
  expect((await inside(() => inboxPage(viewer(jo), options))).rows).toEqual([]);
  // The studio is told, once, and never that its founder joined.
  expect((await inside(() => forMaker(id, { clock }))).notices).toMatchObject([
    { kind: "joined", name: "jo", fresh: true },
  ]);
  expect(await inside(() => studioInboxCount(id, clock))).toBe(1);
});

it("takes an invite back, and a no ends it", async () => {
  const mia = await person("mia"),
    jo = await person("jo"),
    id = await studio(mia);
  await inside(() => invite(mia, id, jo, "numbers", clock));
  expect(await inside(() => takeInviteBack(mia, id, jo, clock))).toEqual({ done: true });
  expect(await inside(() => takeInviteBack(mia, id, jo, clock))).toEqual({ problem: "gone" });
  expect(await inside(() => answerInvite(jo, id, true, clock))).toEqual({ problem: "gone" });
  await inside(() => invite(mia, id, jo, "numbers", clock));
  expect(await inside(() => answerInvite(jo, id, false, clock))).toEqual({ done: true });
  expect(await db.studioInvite.count({ where: { studioId: id } })).toBe(0);
  expect(await inside(() => teamView(jo, id, clock))).toBeNull();
});

it("says the same of everyone who can't be asked", async () => {
  const mia = await person("mia"),
    id = await studio(mia),
    other = await studio(mia, "Other");
  const blocked = await person("blocked"),
    blocker = await person("blocker"),
    hidden = await person("hidden", { listed: false }),
    going = await person("going", { status: "pending_deletion" });
  const kid = await person("kid", { young: true }),
    held = await person("held");
  await db.personLimit.createMany({
    data: [
      { userId: mia, otherId: blocked },
      { userId: blocker, otherId: mia },
    ].map(row => ({ ...row, kind: "block" as const, madeAt: new Date(clock.epochMs()) })),
  });
  await db.accountHold.create({
    data: { userId: held, kind: "for_good", reason: "scam", fromAt: new Date(clock.epochMs()), madeById: mia },
  });
  const otherHandle = (await db.makerPage.findFirstOrThrow({ where: { userId: other } })).handle!;
  for (const who of ["nobody-here", "", blocked, blocker, hidden, going, kid, held, otherHandle])
    expect(await inside(() => invite(mia, id, who, "numbers", clock)), who).toEqual({ problem: "person" });
  // A friend can ask someone under 18, and never as an Owner.
  await befriend(mia, kid);
  expect(await inside(() => invite(mia, id, kid, "owner", clock))).toEqual({ problem: "notOwner" });
  await join(mia, id, kid);
  expect(await inside(() => setRole(mia, id, kid, "owner", clock))).toEqual({ problem: "notOwner" });
  expect((await inside(() => teamView(mia, id, clock)))?.people.find(one => one.handle === kid)).toMatchObject({
    mayOwn: false,
    photo: null,
  });
  // Who only sees numbers isn't told whose age or account keeps them from more.
  const jo = await person("jo");
  await join(mia, id, jo);
  expect((await inside(() => teamView(jo, id, clock)))?.people.some(one => "mayOwn" in one)).toBe(false);
});

it("lets only an Owner change the team, and each person say if they are shown", async () => {
  const mia = await person("mia"),
    jo = await person("jo"),
    sam = await person("sam"),
    stranger = await person("stranger"),
    id = await studio(mia);
  await join(mia, id, jo);
  await join(mia, id, sam);
  for (const who of [jo, stranger]) {
    expect(await inside(() => invite(who, id, stranger, "numbers", clock))).toEqual({ problem: "gone" });
    expect(await inside(() => setRole(who, id, sam, "owner", clock))).toEqual({ problem: "gone" });
    expect(await inside(() => removeMember(who, id, sam, clock))).toEqual({ problem: "gone" });
  }
  expect(await inside(() => showMember(jo, id, false, clock))).toEqual({ done: true });
  expect(await inside(() => showMember(stranger, id, false, clock))).toEqual({ problem: "gone" });
  expect((await inside(() => teamView(jo, id, clock)))?.people[0]).toMatchObject({
    handle: jo,
    you: true,
    shown: false,
  });
  // Nobody changes their own role.
  expect(await inside(() => setRole(mia, id, mia, "numbers", clock))).toEqual({ problem: "gone" });
  expect(await inside(() => removeMember(mia, id, mia, clock))).toEqual({ problem: "gone" });
  expect(await inside(() => setRole(mia, id, jo, "owner", clock))).toEqual({ done: true });
  expect((await inside(() => inboxPage(viewer(jo), { opensAt: null, clock }))).rows).toMatchObject([
    { kind: "studio_owner", targetId: id },
  ]);
  expect(await inside(() => removeMember(jo, id, mia, clock))).toEqual({ done: true });
  expect(await inside(() => teamView(mia, id, clock))).toBeNull();
});

it("opens a studio's games to its team only, and to someone who sees numbers only those", async () => {
  const mia = await person("mia"),
    jo = await person("jo"),
    id = await studio(mia),
    slug = await game(id, "live"),
    own = await game(jo);
  await join(mia, id, jo);
  const act = async (who: string, route: string, method = "GET", at: string | null = null) => {
    const acting = await inside(async () => actingAt(await teamsOf(who, clock), { route, method, slug: at }));
    return acting && typeof acting === "object" ? acting.id : acting;
  };
  expect(await act(mia, "/make/[game]/store", "GET", slug)).toBe(id);
  expect(await act(mia, "/api/make/[game]/state", "POST", slug)).toBe(id);
  expect(await act(mia, "/make/new")).toBe(id);
  expect(await act(mia, "/feed")).toBeNull();
  expect(await act(mia, "/studio/money")).toBeNull();
  for (const [route, method, at] of [
    ["/make", "GET", null],
    ["/make/[game]", "GET", slug],
    ["/make/[game]/numbers", "GET", slug],
    ["/make/[game]/reviews", "HEAD", slug],
    ["/api/v1/games", "GET", null],
  ] as const)
    expect(await act(jo, route, method, at), route).toBe(id);
  for (const [route, method, at] of [
    ["/make", "POST", null],
    ["/make/new", "GET", null],
    ["/make/page", "GET", null],
    ["/make/[game]/store", "GET", slug],
    ["/make/[game]/numbers", "POST", slug],
    ["/make/inbox", "GET", null],
    ["/api/make/[game]/state", "POST", slug],
    ["/api/inbox/studio", "GET", null],
    ["/api/v1/games/[game]", "GET", slug],
    ["/api/v1/games/[game]/files", "PUT", slug],
    ["/api/v1/page", "GET", null],
  ] as const)
    expect(await act(jo, route, method, at), route).toBe("refused");
  // At a game of their own they are themselves, whichever studio they work in.
  expect(await act(jo, "/make/[game]/store", "GET", own)).toBeNull();
  await inside(() => workIn(jo, null, clock));
  expect(await act(jo, "/make/new")).toBeNull();
  expect(await act(jo, "/make/[game]/numbers", "GET", slug)).toBe(id);
  await inside(() => removeMember(mia, id, jo, clock));
  expect(await act(jo, "/make/[game]/numbers", "GET", slug)).toBeNull();
});

it("ends an invite with the say of whoever sent it", async () => {
  const mia = await person("mia"),
    id = await studio(mia),
    rows = (who: string) => inside(async () => (await inboxPage(viewer(who), { opensAt: null, clock })).rows);
  for (const end of [
    (jo: string) => removeMember(mia, id, jo, clock),
    (jo: string) => setRole(mia, id, jo, "numbers", clock),
  ]) {
    const jo = await person("jo"),
      xena = await person("xena");
    await join(mia, id, jo, "owner");
    expect(await inside(() => invite(jo, id, xena, "owner", clock))).toMatchObject({ done: true });
    expect(await rows(xena)).toHaveLength(1);
    expect(await inside(() => end(jo))).toEqual({ done: true });
    expect(await rows(xena)).toEqual([]);
    expect(await inside(() => answerInvite(xena, id, true, clock))).toEqual({ problem: "gone" });
    expect(await inside(() => invite(mia, id, xena, "numbers", clock))).toMatchObject({ done: true });
  }
  // One on hold can't bring anyone in, and what they sent waits for them.
  const jo = await person("jo"),
    xena = await person("xena");
  await join(mia, id, jo, "owner");
  await inside(() => invite(jo, id, xena, "numbers", clock));
  const { id: hold } = await db.accountHold.create({
    data: { userId: jo, kind: "for_good", reason: "scam", fromAt: new Date(clock.epochMs()), madeById: mia },
  });
  expect(await rows(xena)).toEqual([]);
  expect(await inside(() => invitationTo(xena, id, clock))).toBeNull();
  expect(await inside(() => answerInvite(xena, id, true, clock))).toEqual({ problem: "gone" });
  await db.accountHold.update({ where: { id: hold }, data: { liftedAt: new Date(clock.epochMs()), liftedById: mia } });
  expect(await rows(xena)).toHaveLength(1);
});

it("lets someone under 18 say yes only while they are friends still", async () => {
  const mia = await person("mia"),
    kid = await person("kid", { young: true }),
    id = await studio(mia);
  await befriend(mia, kid);
  await inside(() => invite(mia, id, kid, "numbers", clock));
  await db.makerFollow.deleteMany({ where: { followerId: kid } });
  expect(
    (await inside(() => inboxPage(viewer(kid, "under18"), { opensAt: null, clock }))).rows.map(row => row.kind),
  ).not.toContain("studio_invite");
  expect(await inside(() => answerInvite(kid, id, true, clock))).toEqual({ problem: "gone" });
  await db.makerFollow.create({ data: { followerId: kid, makerId: mia, followedAt: new Date(clock.epochMs()) } });
  expect(await inside(() => answerInvite(kid, id, true, clock))).toEqual({ done: true });
});

it("takes two yeses at once, and works in one of them", async () => {
  const mia = await person("mia"),
    jo = await person("jo"),
    ids = [await studio(mia, "One"), await studio(mia, "Two"), await studio(mia, "Three")];
  for (const id of ids) await inside(() => invite(mia, id, jo, "numbers", clock));
  expect(await Promise.all(ids.map(id => inside(() => answerInvite(jo, id, true, clock))))).toEqual(
    ids.map(() => ({ done: true })),
  );
  expect(await db.studioMember.count({ where: { userId: jo, working: true } })).toBe(1);
});

it("doesn't count an Owner whose account was closed for good, and waits for one on a shorter hold", async () => {
  await custodian();
  const mia = await person("mia"),
    jo = await person("jo"),
    sam = await person("sam"),
    id = await studio(mia);
  await join(mia, id, jo, "owner");
  const { id: hold } = await db.accountHold.create({
    data: {
      userId: jo,
      kind: "days",
      reason: "scam",
      fromAt: new Date(clock.epochMs()),
      until: new Date(clock.epochMs() + 7 * day),
      madeById: mia,
    },
  });
  expect(await inside(() => teamView(mia, id, clock))).toMatchObject({ last: false });
  await db.accountHold.update({ where: { id: hold }, data: { kind: "for_good", until: null } });
  expect(await inside(() => teamView(mia, id, clock))).toMatchObject({ last: true });
  expect(await inside(() => leaveStudio(mia, id, null, clock))).toEqual({ problem: "last" });
  // The same when an account is deleted: the studio goes to someone who can look after it.
  await join(mia, id, sam);
  await inside(() => requestDeletion({ prisma: db, clock }, mia));
  clock.advance(15 * day);
  await purge();
  expect(await inside(() => teamView(sam, id, clock))).toMatchObject({ role: "owner" });
});

it("lets the only Owner go once they say who takes over, or that the studio closes", async () => {
  const mia = await person("mia"),
    jo = await person("jo"),
    kid = await person("kid", { young: true }),
    id = await studio(mia);
  await befriend(mia, kid);
  await join(mia, id, jo);
  await join(mia, id, kid);
  expect(await inside(() => leaveStudio(mia, id, null, clock))).toEqual({ problem: "last" });
  expect(await inside(() => leaveStudio(mia, id, { to: kid }, clock))).toEqual({ problem: "notOwner" });
  expect(await inside(() => leaveStudio(mia, id, { to: mia }, clock))).toEqual({ problem: "gone" });
  expect(await inside(() => leaveStudio(mia, id, { to: jo }, clock))).toEqual({ done: true });
  expect(await inside(() => teamView(jo, id, clock))).toMatchObject({
    role: "owner",
    last: true,
    people: [{ handle: jo }, { handle: kid }],
  });
  // Anyone else just goes.
  expect(await inside(() => leaveStudio(kid, id, null, clock))).toEqual({ done: true });
  expect(await db.studioMember.count({ where: { studioId: id } })).toBe(1);
});

const purge = () =>
  inside(() =>
    purgeDueAccounts({
      prisma: db,
      clock,
      files: new MemoryFileStore(),
      secret: "test-secret-that-is-long-enough",
      money: leavers(false, clock, db),
    }),
  );
const custodian = () =>
  db.user.upsert({
    where: { id: "ruken-custodian" },
    create: { id: "ruken-custodian", name: "Ruken", email: "custodian@ruken.invalid" },
    update: {},
  });

it("closes a studio: nobody opens it any more, and its live games go to Ruken or off", async () => {
  await custodian();
  for (const [games, maker, state] of [
    ["keep", "ruken-custodian", "live"],
    ["off", null, null],
  ] as const) {
    const mia = await person("mia"),
      id = await studio(mia),
      slug = await game(id, "live");
    expect(await inside(() => leaveStudio(mia, id, games, clock))).toEqual({ done: true });
    expect(await inside(() => teamView(mia, id, clock))).toBeNull();
    expect(await inside(() => studiosOf(mia, clock))).toHaveLength(1);
    expect(await inside(() => teamsOf(mia, clock))).toEqual([]);
    expect(await purge()).toBe(1);
    const after = await db.game.findFirst({ where: { slug } });
    if (maker) expect(after).toMatchObject({ makerUserId: maker, state });
    else expect(after?.state === "live").toBe(false);
    expect(await db.studio.count({ where: { userId: id } })).toBe(0);
  }
});

it("hands a studio to the grown-up who was there longest when its only Owner's account goes, and closes it without one", async () => {
  await custodian();
  const mia = await person("mia"),
    kid = await person("kid", { young: true }),
    jo = await person("jo"),
    sam = await person("sam"),
    id = await studio(mia),
    alone = await studio(mia, "Alone");
  await befriend(mia, kid);
  for (const who of [kid, jo, sam]) await join(mia, id, who);
  const slug = await game(alone, "live");
  await inside(() => requestDeletion({ prisma: db, clock }, mia));
  clock.advance(15 * day);
  await purge();
  expect(await inside(() => teamView(jo, id, clock))).toMatchObject({
    role: "owner",
    people: [{ handle: jo }, { handle: kid }, { handle: sam, role: "numbers" }],
  });
  expect(await db.studioMember.count({ where: { userId: mia } })).toBe(0);
  // The other had nobody else, so it goes as well.
  await purge();
  expect(await db.studio.count({ where: { userId: alone } })).toBe(0);
  expect((await db.game.findFirstOrThrow({ where: { slug } })).makerUserId).toBe("ruken-custodian");
});

/** Ruken pauses a studio, for a week or for good. */
const pause = (
  userId: string,
  until: Date | null = new Date(clock.epochMs() + 7 * day),
  reason: "copied" | "child_safety" = "copied",
) =>
  db.accountHold.create({
    data: {
      userId,
      kind: until ? "days" : "for_good",
      reason,
      fromAt: new Date(clock.epochMs()),
      until,
      madeById: "staffer",
    },
  });

it("tells a team that Ruken paused their studio, and only its Owners why", async () => {
  await db.user.create({ data: { id: "staffer", name: "Ava", email: "staffer@example.test" } });
  const mia = await person("mia"),
    jo = await person("jo"),
    xena = await person("xena"),
    id = await studio(mia);
  await join(mia, id, jo);
  await inside(() => invite(mia, id, xena, "numbers", clock));
  expect(await inside(() => heldTeam(mia, id, clock))).toBeNull();
  await pause(id);
  expect(await inside(() => teamView(mia, id, clock))).toBeNull();
  expect(await inside(() => heldTeam(mia, id, clock))).toMatchObject({
    name: "Pixel Fern",
    reason: "copied",
    last: true,
  });
  expect(await inside(() => heldTeam(jo, id, clock))).toMatchObject({ name: "Pixel Fern", reason: null, last: false });
  expect(await inside(() => heldTeam(xena, id, clock))).toBeNull();
  expect(await Promise.all([mia, jo, xena].map(who => inside(() => ownsPaused(who, id, clock))))).toEqual([
    true,
    false,
    false,
  ]);
  // It is on their list and nobody works there, and nothing about it changes but who goes.
  expect(await inside(() => studiosOf(jo, clock))).toMatchObject([
    { id: null, now: true },
    { id, now: false, paused: true },
  ]);
  expect(await inside(() => workIn(mia, id, clock))).toEqual({ problem: "gone" });
  expect(await inside(() => removeMember(mia, id, jo, clock))).toEqual({ problem: "gone" });
  expect(await inside(() => leaveStudio(mia, id, null, clock))).toEqual({ problem: "last" });
  for (const next of ["keep", "off", { to: jo }] as const)
    expect(await inside(() => leaveStudio(mia, id, next, clock))).toEqual({ problem: "gone" });
  expect(await inside(() => leaveStudio(jo, id, null, clock))).toEqual({ done: true });
  // What harm to a child is called is never said.
  await db.accountHold.updateMany({ where: { userId: id }, data: { reason: "child_safety" } });
  expect(await inside(() => heldTeam(mia, id, clock))).toMatchObject({ reason: "other" });
  await db.accountHold.updateMany({ where: { userId: id }, data: { liftedAt: new Date(clock.epochMs()) } });
  expect(await inside(() => heldTeam(mia, id, clock))).toBeNull();
  expect(await inside(() => teamView(mia, id, clock))).not.toBeNull();
});

it("puts what Ruken decided about a studio in its Owners' inboxes, from the day each became one", async () => {
  const mia = await person("mia"),
    jo = await person("jo"),
    sam = await person("sam"),
    id = await studio(mia);
  await join(mia, id, jo);
  await join(mia, id, sam);
  const tell = (kind: "hold" | "strike" | "hold_lifted" | "picture_refused", more = {}) => {
    clock.advance(1000);
    return db.moderationNotice.create({ data: { userId: id, kind, at: new Date(clock.epochMs()), ...more } });
  };
  const rows = (who: string) =>
    inside(async () =>
      (await inboxPage(viewer(who), { opensAt: null, clock })).rows.filter(row => row.kind === "moderation"),
    );
  await tell("strike", { reason: "copied" });
  await tell("hold", { reason: "copied" });
  // One about their games is in the studio's own inbox.
  await tell("picture_refused", { studio: true });
  clock.advance(1000);
  expect(await rows(mia)).toMatchObject([
    { targetId: id, extra: { told: "hold", reason: "copied", studio: "Pixel Fern" } },
    { targetId: id, extra: { told: "strike" } },
  ]);
  expect([await rows(jo), await rows(sam)]).toEqual([[], []]);
  await inside(() => setRole(mia, id, jo, "owner", clock));
  await tell("hold_lifted");
  expect((await rows(jo)).map(row => row.extra.told)).toEqual(["hold_lifted"]);
  expect(await rows(mia)).toHaveLength(3);
});

it("offers an invite in the inbox, on its page and in the terminal at the same times", async () => {
  const mia = await person("mia"),
    jo = await person("jo"),
    id = await studio(mia),
    when = (epoch: number) => new Date(epoch);
  await inside(() => invite(mia, id, jo, "numbers", clock));
  const all = async () => [
    (await inside(() => inboxPage(viewer(jo), { opensAt: null, clock }))).rows.some(
      row => row.kind === "studio_invite",
    ),
    !!(await inside(() => invitationTo(jo, id, clock))),
    (await inside(() => invitationsTo(jo, clock))).length === 1,
  ];
  expect(await all()).toEqual([true, true, true]);
  for (const userId of [id, mia]) {
    const { id: hold } = await db.accountHold.create({
      data: { userId, kind: "for_good", reason: "scam", fromAt: when(clock.epochMs()), madeById: jo },
    });
    expect(await all()).toEqual([false, false, false]);
    await db.accountHold.update({ where: { id: hold }, data: { liftedAt: when(clock.epochMs()), liftedById: jo } });
  }
  await db.studioMember.update({
    where: { studioId_userId: { studioId: id, userId: mia } },
    data: { role: "numbers" },
  });
  expect(await all()).toEqual([false, false, false]);
  await db.studioMember.update({ where: { studioId_userId: { studioId: id, userId: mia } }, data: { role: "owner" } });
  expect(await inside(() => invitationsTo(jo, clock))).toMatchObject([
    { studio: "Pixel Fern", by: "mia", role: "numbers", young: false },
  ]);
});

it("shows on a studio's page only grown-ups who show themselves there and have a page that is up", async () => {
  const mia = await person("mia"),
    jo = await person("jo"),
    kid = await person("kid", { young: true }),
    looker = await person("looker"),
    id = await studio(mia);
  const { handle } = await db.makerPage.findUniqueOrThrow({ where: { userId: id } });
  await befriend(mia, kid);
  await join(mia, id, jo);
  await join(mia, id, kid);
  const seen = async (who: string | null = null) =>
    (await inside(() => peopleOn(handle, who, clock))).map(person => person.handle);
  expect(await seen()).toEqual([mia, jo]);
  // The team reads that someone under 18 isn't there, and only they read why.
  expect((await inside(() => teamView(kid, id, clock)))?.people).toMatchObject([
    { handle: kid, shown: false, young: true },
    { handle: mia, shown: true },
    { shown: true },
  ]);
  const row = (await inside(() => teamView(mia, id, clock)))?.people.find(person => person.handle === kid);
  expect(row).toMatchObject({ shown: false });
  expect(row).not.toHaveProperty("young");
  await inside(() => showMember(jo, id, false, clock));
  expect(await seen()).toEqual([mia]);
  await inside(() => showMember(jo, id, true, clock));
  await db.makerPage.update({ where: { userId: jo }, data: { listed: false } });
  expect(await seen()).toEqual([mia]);
  await db.makerPage.update({ where: { userId: jo }, data: { listed: true } });
  await db.personLimit.create({ data: { userId: jo, otherId: looker, kind: "block", madeAt: new Date() } });
  expect([await seen(looker), await seen()]).toEqual([[mia], [mia, jo]]);
  await pause(id);
  expect(await seen()).toEqual([]);
  // A person's own page has no team.
  expect(await inside(() => peopleOn(mia, null, clock))).toEqual([]);
});
