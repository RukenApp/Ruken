import { Temporal } from "@js-temporal/polyfill";
import { afterAll, beforeAll, describe, expect, it, spyOn } from "bun:test";
import { accountsOf, newBrowserValue } from "../../../src/features/accounts/accounts.ts";
import { codeKeys } from "../../../src/features/accounts/codes.ts";
import { POST as gettingIn } from "../../../src/routes/api/accounts/getting-in/+server.ts";
import { chicagoDayOf } from "../../../src/lib/clock.ts";
import { databasePerRequest, type PrismaClient } from "../../../src/lib/server/db.ts";
import { createSinkMailer } from "../../../src/lib/server/mail.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";
import { hashNumber } from "../../../src/features/accounts/phone.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "./database.ts";

// Someone under 14 who signs up as another place and then picks Quebec. An account nobody has used yet goes. Any other stays,
// whatever happens to it at the same moment.

const clock = new TestClock(new Date().toISOString()),
  at = new Date(clock.epochMs()),
  later = new Date(+at + 86400_000);
const texter = createFakeTexter(),
  tasks: Promise<void>[] = [],
  origin = "http://localhost:5173";
const root = {
  auth: { baseURL: origin, secret: "test-secret-long-enough-for-better-auth", production: false },
  mailer: createSinkMailer(),
  texter,
  runInBackground: (task: () => Promise<void>) => tasks.push(task()),
} as unknown as App.Locals["root"];
let database: TestDatabase, db: PrismaClient, service: ReturnType<typeof accountsOf>, gameId: string, pullId: string;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  service = accountsOf(root, db, clock);
  await db.user.create({
    data: { id: "maker", name: "Maker", email: "maker@example.test", countryCode: "US", regionCode: "IL" },
  });
  ({ id: gameId } = await db.game.create({
    data: { publicId: "neworbitab", makerUserId: "maker", slug: "new-orbit", name: "New Orbit" },
  }));
  ({ id: pullId } = await db.gamePull.create({
    data: {
      id: "neworbitpullneworbitpu",
      gameId,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 1,
      connectHosts: [],
      pulledAt: at,
    },
  }));
});
afterAll(async () => {
  await database?.stop();
});

let made = 0;
/** Signs a 13-year-old up from the United States, as the sheets do, up to "About you". */
async function newcomer() {
  const n = made++,
    phone = `+1${String(312 + Math.floor(n / 100))}55501${String(n % 100).padStart(2, "0")}`,
    browser = newBrowserValue(),
    address = `192.0.2.${n + 1}`;
  const { year, month, day } = Temporal.PlainDate.from(chicagoDayOf(clock.epochMs()))
    .subtract({ years: 14 })
    .add({ days: 1 });
  expect(
    await service.beginSignUp({
      country: "US",
      region: null,
      phone,
      birthDate: { year, month, day },
      password: "abcdefgh",
      browser,
      address,
    }),
  ).toBe("sent");
  await Promise.all(tasks);
  const cookies = await service.finishSignUp(phone, browser, texter.last(phone)!.code!, address);
  const { id } = await db.user.findUniqueOrThrow({ where: { phoneNumber: phone } });
  expect((await service.saveName(id, "River", `river${n}`)).status).toBe("saved");
  return { id, phone, headers: new Headers({ cookie: cookies!.map(line => line.split(";")[0]).join("; ") }) };
}
const quebec = (id: string) => service.savePlace(id, "CA", "QC");
const madeAgo = (id: string, hours: number) =>
  db.$executeRaw`UPDATE "User" SET "createdAt" = now() - make_interval(hours => ${hours}) WHERE id = ${id}`;
const whole = (id: string) =>
  db.user.findUnique({
    where: { id },
    include: { accounts: true, sessions: true, makerPage: { include: { links: true, extra: true } } },
  });

describe("a new account that picks Quebec first", () => {
  it("is gone with everything sign-up made, and its number, its address and its session with it", async () => {
    const { id, phone, headers } = await newcomer(),
      other = await newcomer(),
      before = await whole(other.id);
    const { handle } = (await whole(id))!.makerPage!;
    expect((await service.session(headers))?.identity?.userId).toBe(id);
    expect(await quebec(id)).toBe("removed");
    expect(await whole(id)).toBeNull();
    for (const count of [
      db.account.count({ where: { userId: id } }),
      db.session.count({ where: { userId: id } }),
      db.makerPage.count({ where: { handle } }),
      db.user.count({ where: { phoneNumber: phone } }),
      db.pendingSignUp.count(),
    ])
      expect(await count).toBe(0);
    expect((await service.session(headers))?.identity ?? null).toBeNull();
    expect(await whole(other.id)).toEqual(before);
  });

  it("goes before it has a name too, and answers the same to a second press", async () => {
    const { id } = await newcomer();
    await db.makerPage.deleteMany({ where: { userId: id } });
    expect(await Promise.all([quebec(id), quebec(id)])).toEqual(["removed", "removed"]);
    expect(await whole(id)).toBeNull();
  });

  it("goes with the look that its name still waits for", async () => {
    const { id } = await newcomer();
    await db.aiLook.create({ data: { kind: "name", thingId: id, personId: id, state: "waiting", dueAt: at, at } });
    expect(await quebec(id)).toBe("removed");
    expect([await whole(id), await db.aiLook.count({ where: { personId: id } })]).toEqual([null, 0]);
  });

  it("has its name looked at once its place is known, also when that look was skipped before", async () => {
    const { id } = await newcomer(),
      about = { kind: "name", thingId: id, personId: id };
    await db.aiLook.create({ data: { ...about, state: "skipped", dueAt: at, at, doneAt: at } });
    expect(await service.savePlace(id, "US", "IL")).toBe("saved");
    expect(await db.aiLook.findFirstOrThrow({ where: about })).toMatchObject({
      state: "waiting",
      round: 2,
      doneAt: null,
    });
  });

  it("goes when it was made 23 hours ago", async () => {
    const { id } = await newcomer();
    await madeAgo(id, 23);
    expect(await quebec(id)).toBe("removed");
    expect(await whole(id)).toBeNull();
  });

  it("leaves no code, no waiting sign-up, no wrong try and no country wish for its number, and nobody else's are touched", async () => {
    const { id, phone } = await newcomer(),
      other = await newcomer(),
      expiresAt = later;
    const { email } = (await whole(id))!,
      stays = [other.phone, other.id];
    await db.verification.createMany({
      data: [
        ...[...codeKeys(phone), email, stays[0]!].map(identifier => ({
          identifier,
          value: "123456",
          expiresAt,
        })),
        ...[id, email, stays[1]!].map(value => ({ identifier: "mail-link", value, expiresAt })),
      ],
    });
    await db.pendingSignUp.createMany({
      data: [phone, other.phone].map(number => ({
        numberHash: hashNumber(number, root.auth.secret),
        browserHash: "b".repeat(64),
        passwordHash: "x",
        adultOn: at,
        expiresAt,
      })),
    });
    await db.signInGuard.createMany({
      data: [phone, other.phone].map(number => ({
        numberHash: hashNumber(number, root.auth.secret),
        failures: 1,
        windowStartedAt: at,
      })),
    });
    await db.countryWaitlist.createMany({
      data: [phone, other.phone].map(phoneNumber => ({ countryCode: "GB", phoneNumber })),
    });
    expect(await quebec(id)).toBe("removed");
    expect(
      (await db.verification.findMany())
        .flatMap(({ identifier, value }) => [identifier, value])
        .filter(word => stays.includes(word))
        .sort(),
    ).toEqual([...stays].sort());
    expect(await db.verification.count()).toBe(2);
    expect(await db.pendingSignUp.findMany({ select: { numberHash: true } })).toEqual([
      { numberHash: hashNumber(other.phone, root.auth.secret) },
    ]);
    expect(await db.signInGuard.findMany({ select: { numberHash: true } })).toEqual([
      { numberHash: hashNumber(other.phone, root.auth.secret) },
    ]);
    expect(await db.countryWaitlist.findMany({ select: { phoneNumber: true } })).toEqual([
      { phoneNumber: other.phone },
    ]);
    await db.verification.deleteMany();
    await db.pendingSignUp.deleteMany();
    await db.signInGuard.deleteMany();
    await db.countryWaitlist.deleteMany();
  });

  it("is counted once in the log, with nothing about whose it was", async () => {
    const said = spyOn(console, "info").mockImplementation(() => {});
    try {
      const { id } = await newcomer(),
        { id: older } = await newcomer();
      await madeAgo(older, 25);
      expect(await Promise.all([quebec(id), quebec(id), quebec(older)])).toEqual(["removed", "removed", "too-young"]);
      expect(await quebec(id)).toBe("removed");
      expect(said.mock.calls).toEqual([["New accounts removed: 1"]]);
    } finally {
      said.mockRestore();
    }
  });

  it("is answered as removed when a press before took it, whatever place is picked now", async () => {
    const { id } = await newcomer();
    expect(await quebec(id)).toBe("removed");
    expect(await service.savePlace(id, "US", "IL")).toBe("removed");
  });

  it("is answered as too young, and signs the browser out", async () => {
    const { id } = await newcomer(),
      taken: unknown[] = [],
      url = new URL("/api/accounts/getting-in", origin);
    const pick = async (userId: string) => {
      const request = new Request(url, {
        method: "POST",
        headers: { origin },
        body: JSON.stringify({ step: "about", country: "CA", region: "QC" }),
      });
      const event = {
        request,
        url,
        cookies: { delete: (...cookie: unknown[]) => taken.push(cookie) },
        getClientAddress: () => "192.0.2.1",
        locals: { root, viewer: { userId, ageBand: "minor" } },
      } as never;
      return (
        await databasePerRequest(
          () => db,
          () => {},
        )({ event: {} as never, resolve: async () => gettingIn(event) })
      ).json();
    };
    const { id: older } = await newcomer();
    expect(await service.savePlace(older, "US", "IL")).toBe("saved");
    expect(await pick(older)).toEqual({ outcome: "too-young", adult: false });
    expect(taken).toEqual([]);
    expect(await pick(id)).toEqual({ outcome: "too-young", removed: true });
    expect(taken).toEqual([["rk_session", { path: "/", httpOnly: true, sameSite: "lax", secure: false }]]);
  });

  it("is saved when the place is one they are old enough for", async () => {
    const { id } = await newcomer();
    expect(await service.savePlace(id, "CA", "ON")).toBe("saved");
    expect(await quebec(id)).toBe("too-young");
    expect(await whole(id)).toMatchObject({ countryCode: "CA", regionCode: "ON" });
  });
});

const play = async (tx: Pick<PrismaClient, "playPass" | "playSession">, userId: string) => {
  const { id: passId } = await tx.playPass.create({
    data: { id: crypto.randomUUID().slice(0, 22), userId, gameId, pullId, madeAt: at, expiresAt: later },
  });
  await tx.playSession.create({
    data: {
      id: crypto.randomUUID(),
      userId,
      gameId,
      pullId,
      passId,
      basis: "free_game",
      tokenHash: "a".repeat(64),
      startedAt: at,
    },
  });
};
const lock = (tx: Pick<PrismaClient, "childSafetyCase">, uploaderId: string) =>
  tx.childSafetyCase.create({
    data: {
      kind: "photo",
      subjectId: crypto.randomUUID(),
      key: "photos/" + uploaderId,
      lockedKey: "locked/" + uploaderId,
      wasUp: true,
      uploaderId,
      facts: { name: "River" },
      lockedAt: at,
      lockedById: "maker",
    },
  });
/** A checkout for a new extra of the maker's game. */
const buying = async (userId: string, paid?: object) => {
  const { id: extraId } = await db.gameExtra.create({
    data: {
      gameId,
      code: "x" + crypto.randomUUID().slice(0, 8),
      kind: "keep",
      name: "Sky levels",
      says: "Ten levels.",
      priceCents: 299,
      version: 1,
      position: 0,
      acceptedAt: at,
    },
  });
  return db.extraCheckout.create({
    data: { userId, extraId, extraVersion: 1, priceCents: 299, provider: "fake", openedAt: at, ...paid },
  });
};
const bought = async (userId: string, makerUserId: string) => {
  const { id: checkoutId, extraId } = await buying(userId, {
    state: "paid",
    paidAt: at,
    providerSessionId: crypto.randomUUID(),
  });
  await db.extraPurchase.create({
    data: {
      userId,
      makerUserId,
      extraId,
      gameId,
      checkoutId,
      provider: "fake",
      providerPaymentId: crypto.randomUUID(),
      priceCents: 299,
      boughtAt: at,
    },
  });
};
/** A studio that isn't theirs. */
const studio = async () => {
  const { id } = await db.user.create({
    data: {
      name: "Fern",
      email: `studio-${crypto.randomUUID()}@studio.invalid`,
      studio: { create: { startedAt: at } },
    },
  });
  return id;
};
const signal = async (kind: "stat" | "event") =>
  (await db.gameSignal.create({ data: { gameId, kind, code: "s" + crypto.randomUUID().slice(0, 8), name: "Frogs" } }))
    .id;
const page = (userId: string, data: object) => db.makerPage.update({ where: { userId }, data });
const about = (subjectId: string, subjectKind = "account") => ({ subjectKind, subjectId, at });

describe("an account that isn't new", () => {
  it.each<[string, (userId: string) => Promise<unknown>]>([
    ["had a place saved", userId => service.savePlace(userId, "US", "TX")],
    ["was made 25 hours ago", id => madeAgo(id, 25)],
    ["played a game", userId => play(db, userId)],
    [
      "made a play pass",
      userId =>
        db.playPass.create({
          data: { id: crypto.randomUUID().slice(0, 22), userId, gameId, pullId, madeAt: at, expiresAt: later },
        }),
    ],
    [
      "wrote a post",
      userId => db.talk.create({ data: { userId, gameId, title: "Hello", body: "Hi", madeAt: at, changedAt: at } }),
    ],
    [
      "joined",
      userId =>
        db.premiumMembership.create({
          data: {
            userId,
            plan: "monthly",
            state: "active",
            currentPeriodEnd: later,
            providerSubscriptionId: "beta-new",
          },
        }),
    ],
    [
      "made a game",
      userId =>
        db.game.create({ data: { publicId: "ownorbitab", makerUserId: userId, slug: "own-orbit", name: "Own Orbit" } }),
    ],
    ["liked a game", userId => db.gameMark.create({ data: { userId, gameId, kind: "like", madeAt: at } })],
    ["put a game on its wishlist", userId => db.wishlist.create({ data: { userId, gameId, addedAt: at } })],
    [
      "follows someone",
      userId => db.makerFollow.create({ data: { followerId: userId, makerId: "maker", followedAt: at } }),
    ],
    [
      "is followed",
      userId => db.makerFollow.create({ data: { followerId: "maker", makerId: userId, followedAt: at } }),
    ],
    [
      "chose what it likes",
      userId =>
        db.feedTaste.create({ data: { userId, direction: "more", kind: "genre", value: "puzzle", createdAt: at } }),
    ],
    [
      "asked a parent",
      userId =>
        db.parentAsk.create({
          data: { teenUserId: userId, phoneHash: "a".repeat(64), tokenHash: "b".repeat(64), askedAt: at },
        }),
    ],
    ["began an age check", userId => service.startAgeCheck(userId, origin)],
    ["has a computer", userId => db.computerKey.create({ data: { userId, name: "Mac", keyHash: "c".repeat(64) } })],
    ["wrote on its page", userId => page(userId, { oneLine: "I make games" })],
    ["picked its page's colours", userId => page(userId, { themeId: 7 })],
    ["has a photo", userId => page(userId, { photoKey: "photos/new" })],
    [
      "has a link",
      userId =>
        page(userId, { links: { create: { kind: "link", title: "Mine", url: "https://example.com", position: 0 } } }),
    ],
    ["laid its page out", userId => page(userId, { extra: { create: { changedAt: at } } })],
    [
      "has a picture that is held",
      ownerId => db.mediaCheck.create({ data: { ownerId, kind: "photo", key: "photos/held", state: "held", at } }),
    ],
    ["has a child-safety case, even with nothing else left", userId => lock(db, userId)],
    [
      "is suspended",
      userId =>
        db.accountHold.create({ data: { userId, kind: "for_good", reason: "scam", fromAt: at, madeById: "maker" } }),
    ],
    [
      "is in a staff note",
      userId => db.staffNote.create({ data: { ...about(userId), words: "Asked us", byId: "maker" } }),
    ],
    [
      "is in the staff record",
      userId =>
        db.staffRecord.create({
          data: { ...about(userId), actor: "person", actorId: "maker", action: "account.look", room: "safety" },
        }),
    ],
    [
      "has a page in the staff record",
      userId =>
        db.staffRecord.create({
          data: { ...about(userId, "page"), actor: "system", action: "report.page.leave_up", room: "reports" },
        }),
    ],
    [
      "is something staff were asked about",
      userId =>
        db.staffAsk.create({
          data: { subjectKind: "account", subjectId: userId, kind: "ban", why: "x", askedById: "maker", askedAt: at },
        }),
    ],
    [
      "is something the AI was asked about",
      userId => db.aiCall.create({ data: { ...about(userId), port: "decisions", adapter: "fake", purpose: "x" } }),
    ],
    [
      "has a page the AI was asked about",
      userId =>
        db.aiCall.create({ data: { ...about(userId, "page"), port: "decisions", adapter: "fake", purpose: "report" } }),
    ],
    [
      "has a name that staff are to look at",
      personId =>
        db.aiFlag.create({ data: { kind: "name", thingId: personId, personId, reason: "scam", wouldHide: false, at } }),
    ],
    [
      "has a name that could harm a child",
      personId =>
        db.aiLook.create({
          data: { kind: "name", thingId: personId, personId, state: "waiting", dueAt: at, at, scores: { harm: [] } },
        }),
    ],
    ["was buying an extra", userId => buying(userId)],
    ["bought an extra", userId => bought(userId, "maker")],
    ["sold an extra", userId => bought("maker", userId)],
    [
      "has a best score",
      async userId => db.playerStat.create({ data: { userId, signalId: await signal("stat"), best: 7, at } }),
    ],
    [
      "did something its game counts",
      async userId => db.playerEvent.create({ data: { userId, signalId: await signal("event"), day: at } }),
    ],
    [
      "paid for membership",
      userId =>
        db.membershipCharge.create({
          data: {
            userId,
            provider: "fake",
            providerPaymentId: crypto.randomUUID(),
            cents: 499,
            periodStart: at,
            periodEnd: later,
            paidAt: at,
          },
        }),
    ],
    [
      "did something as a studio",
      async byId =>
        db.studioAct.create({
          data: { studioId: await studio(), byId, what: "follow", on: true, makerId: "maker", at },
        }),
    ],
    [
      "was followed as a studio",
      async makerId =>
        db.studioAct.create({ data: { studioId: await studio(), what: "follow", on: true, makerId, at } }),
    ],
    ["asked Ruken something", userId => db.rukenChat.create({ data: { userId, madeAt: at, lastAt: at } })],
    ["asked to be deleted", async userId => service.requestDeletion(userId, null)],
  ])("stays whole when it %s", async (_, use) => {
    const { id } = await newcomer();
    await use(id);
    const before = await whole(id);
    expect(await quebec(id)).toBe("too-young");
    expect(await whole(id)).toEqual(before);
    expect(before!.accounts).toHaveLength(1);
  });

  it("is asked for every kind of row that would go with it, so one added later is thought about here", async () => {
    // Anything else that names an account stops it from going, by itself.
    const gone = await db.$queryRaw<{ name: string }[]>`
      SELECT c.conrelid::regclass::text || '.' || a.attname AS name FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
      WHERE c.contype = 'f' AND c.confrelid IN ('"User"'::regclass, '"MakerPage"'::regclass) AND c.confdeltype NOT IN ('r', 'a')`;
    expect(gone.map(({ name }) => name.replaceAll('"', "")).sort()).toEqual([
      "Account.userId",
      "AgeCheckAttempt.userId",
      "ComputerKey.userId",
      "ComputerSignIn.helperOfId",
      "ComputerSignIn.makerId",
      "ComputerSignIn.userId",
      "FeedTaste.makerUserId",
      "FeedTaste.userId",
      "GameChange.byId",
      "GameChange.okById",
      "GameMark.userId",
      "GitHubSend.byId",
      "GitHubSend.makerId",
      "GoodPickAsked.userId",
      "HelpMessage.hiddenById",
      "HelperKey.makerId",
      "HelperKey.userId",
      "PageExtra.pageId",
      "PageLink.pageId",
      "ParentAsk.teenUserId",
      "PlayerAchievement.userId",
      "PlayerReview.hiddenById",
      "ReviewAnswer.hiddenById",
      "RukenChat.closedById",
      "RukenChat.takenById",
      "RukenChatMessage.byId",
      "Session.userId",
      "StudioAct.byId",
      "StudioAct.makerId",
      "Talk.hiddenById",
      "TalkReply.hiddenById",
    ]);
  });

  it("is looked for in every column that holds an id the database doesn't check, so one added later is thought about here", async () => {
    // An id an outside service made, or the id of an AI call, names no account, and neither does a date or one of a few set words, so those columns are left out.
    const loose = await db.$queryRaw<{ name: string }[]>`
      SELECT c.table_name || '.' || c.column_name AS name FROM information_schema.columns c
      WHERE c.table_schema = current_schema() AND c.column_name ~ '((^|_)(ids?|by)|Ids?|By)$' AND c.column_name !~* 'provider|stripe|transaction|aiCall|delivery'
        AND c.data_type NOT LIKE 'timestamp%' AND c.data_type <> 'USER-DEFINED' AND NOT (c.column_name = 'id') AND NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = ANY (k.conkey)
          WHERE k.contype = 'f' AND k.conrelid = format('%I', c.table_name)::regclass AND a.attname = c.column_name)`;
    // These can name someone who only joined, and `removeNewAccount` asks for each. A credential's own id goes with its account.
    const asked = [
      "Account.accountId",
      "AiCall.subjectId",
      "ChildSafetyCase.uploaderId",
      "StaffAsk.subjectId",
      "StaffNote.subjectId",
      "StaffRecord.subjectId",
    ];
    // These name staff, who pressed something. A staff account has a row that keeps it.
    const staff = [
      "AccountHold.liftedById",
      "AccountHold.madeById",
      "AccountStrike.givenById",
      "AccountStrike.liftedById",
      "AiBudget.changedById",
      "AiCall.askedById",
      "AiFlag.decidedById",
      "AiSpotCheck.checkedById",
      "Appeal.decidedById",
      "Appeal.firstCallById",
      "ChildSafetyCase.lockedById",
      "ChildSafetyCase.notHarmById",
      "ChildSafetyCase.reportedById",
      "GameStoreOff.byId",
      "HeldPost.decidedById",
      "Letter.answeredById",
      "ListingCheck.byId",
      "MediaCheck.decidedById",
      "MonthCheck.byId",
      "PageTakedown.byId",
      "PageTakedown.liftedById",
      "StaffAsk.answeredById",
      "StaffAsk.askedById",
      "StaffAway.coverId",
      "StaffHowTo.changedById",
      "StaffHowToSuggestion.decidedById",
      "StaffLookOver.byId",
      "StaffMember.addedById",
      "StaffNote.byId",
      "StaffRecord.actorId",
      "StaffSwitch.byId",
      "StaffTick.givenById",
      "StatementQuestion.answeredById",
      "MoneyHold.byId",
      "PayRun.createdById",
      "RukenReserve.byId",
      "RukenWay.byId",
      "CreatorPost.downById",
      "StreamsStopped.endedById",
      "CreatorQuestion.answeredById",
    ];
    // These name something else: a game, a theme, a post, a maker's update, extra or achievement, a checkout, a payment, a session, a staff ask, a way to be paid, somebody's number at Twitch or Kick, or what someone's appeal is about, which names them by a key.
    // A look at someone's name, or a card about it, has their own id for the thing, and says whose it is in a column the database checks.
    const others = [
      "AiFlag.thingId",
      "AiLook.thingId",
      "Appeal.subjectId",
      "ChildSafetyCase.subjectId",
      "ChildSafetyTold.caseId",
      "Game.publicId",
      "GameChange.subjectId",
      "GitHubInstallation.installationId",
      "HeldPost.postId",
      "ListingCheck.listingId",
      "MakerPage.themeId",
      "MembershipStart.checkoutIntentId",
      "MoneyBack.refId",
      "MoneyIn.paymentId",
      "MoneyIn.sourceId",
      "StaffLookOver.recordId",
      "StaffSession.memberSessionId",
      "StripeFeeRow.incurredBy",
      "StudioLine.refId",
      "MoneyHold.askId",
      "PayRun.askId",
      "Payout.wayId",
      "PlayerBrought.postId",
      "PlayerCounted.postId",
      "CreatorLine.refId",
      "ChannelAsk.sessionId",
      "CreatorChannel.placeUserId",
    ];
    expect(loose.map(({ name }) => name).sort()).toEqual([...asked, ...staff, ...others].sort());
  });
});

describe("something else at the same moment", () => {
  /** Resolves once `count` more statements wait for a lock in this database. */
  async function waiting(count: number) {
    for (let tries = 0; tries < 500; tries++) {
      const [row] = await db.$queryRaw<
        { n: number }[]
      >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      if (row!.n >= count) return;
      await Bun.sleep(10);
    }
    throw new Error("Nothing waited");
  }
  type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];
  const others: [string, (tx: Tx, id: string) => Promise<unknown>][] = [
    [
      "a place saved in another tab",
      (tx, id) =>
        tx.user.updateMany({ where: { id, status: "active" }, data: { countryCode: "US", regionCode: "TX" } }),
    ],
    ["a play", (tx, id) => play(tx as unknown as PrismaClient, id)],
    ["a like", (tx, userId) => tx.gameMark.create({ data: { userId, gameId, kind: "like", madeAt: at } })],
  ];

  it.each([
    ...others,
    [
      "a child-safety lock",
      async (tx: Tx, id: string) => {
        await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${id} FOR UPDATE`;
        await lock(tx as unknown as PrismaClient, id);
      },
    ] as (typeof others)[number],
  ])("%s that came first keeps the account", async (_, write) => {
    const { id } = await newcomer();
    let answer: ReturnType<typeof quebec>;
    await db.$transaction(async tx => {
      await write(tx, id);
      answer = quebec(id);
      await waiting(1);
    });
    expect(await answer!).toBe("too-young");
    expect(await whole(id)).toMatchObject({
      id,
      accounts: [{ providerId: "credential" }],
      makerPage: { name: "River" },
    });
  });

  it.each(others)("%s that came second finds no account", async (name, write) => {
    const { id } = await newcomer();
    let answer: ReturnType<typeof quebec>, second: Promise<unknown>;
    await db.$transaction(async tx => {
      // The removal takes its locks and then waits for this session, which goes with the account.
      await tx.$queryRaw`SELECT id FROM "Session" WHERE "userId" = ${id} FOR UPDATE`;
      answer = quebec(id);
      await waiting(1);
      second = name.startsWith("a place")
        ? service.savePlace(id, "US", "TX")
        : db.$transaction(other => write(other, id)).catch((error: { code: string }) => error.code);
      await waiting(2);
    });
    expect(await answer!).toBe("removed");
    expect(await second!).toBe(name.startsWith("a place") ? "failed" : "P2003");
    expect(await whole(id)).toBeNull();
  });
});
