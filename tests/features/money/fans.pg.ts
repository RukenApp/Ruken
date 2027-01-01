import { afterAll, beforeAll, expect, it } from "bun:test";
import { membershipRepository } from "../../../src/features/membership/repository.ts";
import { bringing, fansOf } from "../../../src/features/money/store/fans.ts";
import { POST } from "../../../src/routes/api/membership/checkout/+server.ts";
import { load as link } from "../../../src/routes/join/[handle=at]/+page.server.ts";
import { load as settings } from "../../../src/routes/settings/[section]/+page.server.ts";
import { load as page } from "../../../src/routes/studio/money/fans/+page.server.ts";
import { pickProfileWords } from "../../../src/lib/words/profiles/index.ts";
import { asRequest } from "../../support/books.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Bring a fan (spec, 5.3): whose link is whose, who counts for a maker, and what that maker is told.

let database: TestDatabase,
  db: TestDatabase["prisma"],
  made = 0;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  await database?.stop();
});

const origin = "https://test.ruken.invalid",
  root = {
    auth: { production: false, baseURL: origin, secret: "" },
    payments: { webhookSecret: "", apiKey: "", merchantId: "", environment: "" },
  };
async function person() {
  const id = "fans" + String(++made).padStart(3, "0");
  await db.user.create({
    data: {
      id,
      name: "Private name",
      email: id + "@test.ruken.invalid",
      adultOn: new Date("2000-01-01"),
      makerPage: { create: { handle: id, name: "Page of " + id, listed: true } },
    },
  });
  return id;
}
/** Someone with a game, which is out unless it says otherwise. */
async function maker({ out = true } = {}) {
  const makerUserId = await person(),
    publicId = "bringfan" + [Math.floor(made / 16), made % 16].map(digit => "abcdefghijklmnop"[digit]).join("");
  const { id: gameId } = await db.game.create({
    data: {
      publicId,
      slug: publicId,
      makerUserId,
      name: "A game",
      oneLine: "A game about a thing.",
      playsOn: "phone_and_computer",
      repoFullName: "acme/game",
      ageRating: "age_12",
    },
  });
  if (out) {
    const pull = await db.gamePull.create({
      data: {
        id: crypto.randomUUID(),
        gameId,
        commitSha: "a".repeat(40),
        fileCount: 1,
        totalBytes: 10n,
        connectHosts: [],
        pulledAt: new Date("2026-01-01"),
      },
    });
    await db.game.update({ where: { id: gameId }, data: { state: "live", livePullId: pull.id } });
  }
  return makerUserId;
}
const locals = (userId: string | null) => ({ viewer: userId && { userId, isMember: false }, held: null, root });
/** A press on Join free, from this maker's link or from none. */
async function join(userId: string, from?: unknown) {
  const url = new URL("/api/membership/checkout", origin),
    request = new Request(url, {
      method: "POST",
      headers: { origin },
      body: JSON.stringify({ idempotencyKey: crypto.randomUUID(), next: "/feed", from }),
    });
  expect(
    (await asRequest(db, () => Promise.resolve(POST({ request, url, locals: locals(userId) } as never)))).status,
  ).toBe(200);
}
/** The maker kept with each membership someone started, and with each checkout. */
async function kept(userId: string) {
  const select = { broughtByUserId: true, arrivalPath: true, arrivedAt: true },
    where = { userId };
  const starts = await db.membershipStart.findMany({ where, select, orderBy: { startedAt: "asc" } });
  expect(await db.checkoutIntent.findMany({ where, select, orderBy: { createdAt: "asc" } })).toEqual(starts);
  return starts.map(({ broughtByUserId, arrivalPath, arrivedAt }) =>
    broughtByUserId === null
      ? [arrivalPath, arrivedAt].every(said => said === null)
        ? null
        : "half"
      : `${broughtByUserId} ${arrivalPath}`,
  );
}
/** Their membership ends, so that they can join again. */
const lapse = (userId: string) => db.premiumMembership.update({ where: { userId }, data: { state: "ended" } });
/** A maker's link, once a join from it was tried: whether the page names them, and who was kept. */
const tried = async (studio: string, fan: string) => {
  const named = (await open(studio, fan)) !== null;
  await join(fan, studio);
  return [named, await kept(fan)];
};
/** What the link's page says, or the status it answers with instead. */
const open = (handle: string, viewer: string | null = null) =>
  asRequest<unknown>(db, () =>
    Promise.resolve()
      .then(() =>
        link({
          params: { handle: "@" + handle },
          locals: locals(viewer),
          parent: async () => ({ languages: ["en"] }),
          setHeaders: () => {},
        } as never),
      )
      .then(said => (said as { from: unknown }).from),
  );
const fans = (userId: string, clock?: TestClock) => asRequest(db, () => fansOf(userId, clock));

it("counts someone whose first membership ever starts from the link, once", async () => {
  const studio = await maker(),
    fan = await person();
  await join(fan, studio);
  expect(await kept(fan)).toEqual([studio + " /join"]);
  // They leave, and join again from another maker's link.
  await lapse(fan);
  const other = await maker();
  await join(fan, other);
  expect(await kept(fan)).toEqual([studio + " /join", null]);
  expect([await fans(studio), await fans(other)]).toMatchObject([{ count: 1 }, { count: 0 }]);
});

it("keeps nobody for someone who was a member already, V1's members too", async () => {
  const studio = await maker(),
    [before, v1] = [await person(), await person()];
  await join(before);
  await lapse(before);
  // A member who came over from V1 has a membership, and no start.
  await db.premiumMembership.create({
    data: {
      userId: v1,
      plan: "monthly",
      state: "ended",
      currentPeriodEnd: new Date(0),
      stripeSubscriptionId: "sub_" + v1,
    },
  });
  for (const who of [before, v1]) await join(who, studio);
  expect([await kept(before), await kept(v1)]).toEqual([[null, null], [null]]);
  expect(await fans(studio)).toMatchObject({ count: 0 });
  expect([await open(studio, before), await open(studio, v1)]).toEqual([null, null]);
});

it("keeps nobody for a lapsed member in the rows themselves, whoever asked for it", async () => {
  // The page and the button look the maker up first. This is the write behind them, asked with a maker all the same.
  const studio = await maker(),
    [before, v1] = [await person(), await person()],
    key = () => crypto.randomUUID();
  await join(before);
  await lapse(before);
  await db.premiumMembership.create({
    data: {
      userId: v1,
      plan: "monthly",
      state: "ended",
      currentPeriodEnd: new Date(0),
      stripeSubscriptionId: "sub_" + v1,
    },
  });
  for (const userId of [before, v1])
    expect(
      await asRequest(db, () =>
        membershipRepository(db).complete(
          {
            userId,
            provider: "beta",
            providerSessionId: key(),
            providerSubscriptionId: key(),
            returnTo: "/feed",
            broughtBy: studio,
          },
          new Date(),
        ),
      ),
    ).toBe("/feed");
  expect([await kept(before), await kept(v1)]).toEqual([[null, null], [null]]);
});

it("counts nobody whose first membership was V1's, also when V1 kept who brought them", async () => {
  const [studio, other, fan] = [await maker(), await maker(), await person()],
    at = new Date("2026-03-05T18:00:00Z");
  await db.membershipStart.create({
    data: {
      checkoutIntentId: "v1-" + fan,
      userId: fan,
      provider: "stripe",
      stripeSubscriptionId: "sub_" + fan,
      plan: "monthly",
      startedAt: at,
      broughtByUserId: studio,
      arrivalPath: "/join",
      arrivedAt: at,
    },
  });
  expect(await fans(studio)).toMatchObject({ count: 0 });
  // They are nobody's when they come back either.
  expect(await open(other, fan)).toBeNull();
  await join(fan, other);
  expect([await fans(studio), await fans(other)]).toMatchObject([{ count: 0 }, { count: 0 }]);
});

it("keeps one maker for someone who joins from two makers' links at once", async () => {
  const [one, two, fan] = [await maker(), await maker(), await person()];
  await Promise.all([join(fan, one), join(fan, two)]);
  const said = await kept(fan);
  expect(said).toHaveLength(1);
  expect([one + " /join", two + " /join"]).toContain(said[0]!);
  expect([await fans(one), await fans(two)].map(all => all!.count).sort()).toEqual([0, 1]);
});

it("lets two makers join from each other's links at once", async () => {
  for (let round = 0; round < 5; round++) {
    const [one, two] = [await maker(), await maker()];
    await Promise.all([join(one, two), join(two, one)]);
    expect([await kept(one), await kept(two)]).toEqual([[two + " /join"], [one + " /join"]]);
  }
});

it("brings fans to a maker under 18 as to anyone", async () => {
  const studio = await maker(),
    fan = await person();
  await db.user.update({ where: { id: studio }, data: { adultOn: new Date("2035-01-01") } });
  expect(await tried(studio, fan)).toEqual([true, [studio + " /join"]]);
  expect(await fans(studio)).toMatchObject({ handle: studio, count: 1 });
});

it("shows the plain join page and keeps nobody while the maker is banned or suspended, and works again after it", async () => {
  const hold = { reason: "scam", madeById: "staff", fromAt: new Date("2026-01-01") } as const,
    over = new Date("2026-02-01"),
    later = new Date(Date.now() + 864e5);
  for (const now of [{ kind: "for_good" }, { kind: "days", until: later }] as const) {
    const studio = await maker();
    const { id } = await db.accountHold.create({ data: { ...hold, ...now, userId: studio } });
    expect(await tried(studio, await person()), now.kind).toEqual([false, [null]]);
    expect(await fans(studio), now.kind).toMatchObject({ handle: null, count: 0 });
    await db.accountHold.update({ where: { id }, data: { liftedAt: new Date(), liftedById: "staff" } });
    expect(await tried(studio, await person()), now.kind).toEqual([true, [studio + " /join"]]);
  }
  const back = await maker();
  await db.accountHold.create({ data: { ...hold, kind: "days", until: over, userId: back } });
  expect(await tried(back, await person())).toEqual([true, [back + " /join"]]);
});

it("keeps nobody for the maker's own link, or an address that brings nobody", async () => {
  const studio = await maker(),
    quiet = await maker({ out: false }),
    down = await maker(),
    gone = await maker(),
    blocked = await maker(),
    fan = await person();
  await db.makerPage.update({ where: { userId: down }, data: { listed: false } });
  await db.user.update({ where: { id: gone }, data: { status: "pending_deletion" } });
  await db.personLimit.create({ data: { userId: blocked, otherId: fan, kind: "block", madeAt: new Date() } });
  await join(studio, studio);
  expect(await kept(studio)).toEqual([null]);
  for (const from of [
    "nobody-here",
    quiet,
    down,
    gone,
    blocked,
    "@" + studio,
    "a\u0000b",
    "x".repeat(400),
    7,
    { handle: studio },
  ]) {
    const who = from === blocked ? fan : await person();
    await join(who, from);
    expect(await kept(who), String(from)).toEqual([null]);
  }
});

it("names the maker on the page only when joining from there counts for them", async () => {
  const studio = await maker(),
    quiet = await maker({ out: false }),
    fan = await person(),
    name = "Page of " + studio;
  const says = {
    handle: studio,
    line: `You're joining from ${name}'s link.`,
    pays: `Once you pay for a membership, half of what you add to the makers' pool goes to ${name} for 12 months. It costs you nothing extra.`,
  };
  // The whole of it, so an id or a private name could not slip in.
  expect([await open(studio), await open(studio, fan)]).toEqual([says, says]);
  expect([await open(studio, studio), await open(quiet), await open("nobody-here")]).toEqual([null, null, null]);
  await db.personLimit.create({ data: { userId: fan, otherId: studio, kind: "block", madeAt: new Date() } });
  expect([await open(studio, fan), await asRequest(db, () => bringing(studio, fan))]).toEqual([null, null]);
});

it("tells the maker how many, and never who", async () => {
  const studio = await maker(),
    pay = (userId: string, at: string) =>
      db.membershipCharge.create({
        data: {
          userId,
          provider: "fake",
          providerPaymentId: userId + at,
          cents: 999,
          paidAt: new Date(at),
          periodStart: new Date(at),
          periodEnd: new Date(+new Date(at) + 30 * 864e5),
        },
      });
  const [first, second, free] = [await person(), await person(), await person()];
  for (const who of [first, second, free]) await join(who, studio);
  expect(await fans(studio)).toEqual({
    studio: "Page of " + studio,
    handle: studio,
    count: 3,
    months: [],
    ends: null,
    ended: 0,
  });
  // Just after midnight UTC it is still the day before in Chicago.
  await pay(first, "2026-08-05T03:00:00Z");
  await pay(first, "2026-09-05T03:00:00Z");
  await pay(second, "2026-10-20T18:00:00Z");
  // What they brought is in `final.pg.ts`, from the statements. Here no month has one.
  const at = (day: string) => fans(studio, new TestClock(day + "T18:00:00Z"));
  expect(await at("2026-12-10")).toEqual({
    studio: "Page of " + studio,
    handle: studio,
    count: 3,
    months: [],
    ends: "2027-08-04",
    ended: 0,
  });
  expect([await at("2027-08-03"), await at("2027-08-04"), await at("2028-01-01")]).toMatchObject([
    { ends: "2027-08-04", ended: 0 },
    { ends: "2027-10-20", ended: 1 },
    { ends: null, ended: 2 },
  ]);
});

it("says in Settings what a new address does to the old one, and to a maker's fan link only for a maker", async () => {
  const says = async (userId: string) => {
    const at = {
      ...locals(userId),
      consent: { errors: false, analytics: false },
      root: { ...root, placeOf: () => ({ country: "US" }) },
    };
    const said = await asRequest(db, () =>
      Promise.resolve(
        settings({
          params: { section: "name" },
          locals: at,
          request: new Request(origin),
          parent: async () => ({ languages: ["en"] }),
          setHeaders: () => {},
        } as never),
      ),
    );
    return (said as { settings: { addressNote?: string } }).settings.addressNote;
  };
  const { oldAddress, fanLink } = pickProfileWords("en").pageEditor;
  expect([await says(await maker()), await says(await person())]).toEqual([`${oldAddress} ${fanLink}`, oldAddress]);
});

it("has a page for whoever makes games, with a link that works once a game is out", async () => {
  const studio = await maker(),
    quiet = await maker({ out: false }),
    other = await person();
  const see = (userId: string | null) =>
    asRequest<unknown>(db, () =>
      Promise.resolve()
        .then(() =>
          page({
            url: new URL("/studio/money/fans", origin),
            request: new Request(origin),
            setHeaders: () => {},
            locals: locals(userId),
          } as never),
        )
        .catch((thrown: { status?: number; location?: string }) => {
          if (!thrown.status) throw thrown;
          return thrown.location ?? thrown.status;
        }),
    );
  expect(await see(studio)).toMatchObject({ fans: { handle: studio, count: 0 }, paid: true });
  expect(await see(quiet)).toMatchObject({ fans: { handle: null } });
  expect([await see(other), await see(null)]).toEqual([
    404,
    "/sign-in?next=" + encodeURIComponent("/studio/money/fans"),
  ]);
});
