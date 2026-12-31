import pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { purgeDueAccounts, requestDeletion, restoreOnSignIn } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { hashNumber } from "../../../src/features/accounts/phone.ts";
const newPublicId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(10)), byte => "abcdefghijklmnopqrstuvwxyz234567"[byte % 32]).join(
    "",
  );

import type { FileStore } from "../../../src/lib/files/store.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";
import { startTestDatabase, type TestDatabase } from "../../features/accounts/database.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";

// The daily job that finishes a deletion once its 14 days are over.

let database: TestDatabase | undefined;

function db(): PrismaClient {
  if (database === undefined) throw new Error("the database did not start");
  return database.prisma;
}

beforeAll(async () => {
  database = await startTestDatabase();
});

afterAll(async () => {
  await database?.stop();
});

// The test file shares one database, so a deletion an earlier test left waiting would come due in a later test that
// moves the clock on. Each test starts with none waiting.
beforeEach(async () => {
  await db().deletionRequest.updateMany({
    where: { cancelledAt: null, purgedAt: null },
    data: { cancelledAt: new Date(0) },
  });
});

// The bucket a person's photo is kept in.
const files = new MemoryFileStore();

const SECRET = "test-secret-that-is-long-enough";
const DAY_MS = 24 * 60 * 60 * 1000;
const START = "2026-10-14T17:00:00Z";

let made = 0;

/** A person who has everything the purge removes: a password, a session, and a mail link waiting for them. */
async function seedPerson() {
  made += 1;
  const email = `leaving-${String(made)}@example.test`;
  const number = `+1312556${String(made).padStart(4, "0")}`;
  const user = await db().user.create({
    data: {
      name: "Leaving",
      email,
      emailVerified: true,
      phoneNumber: number,
      phoneNumberVerified: true,
      phoneConfirmedAt: new Date("2026-10-01T00:00:00Z"),
      paperEmail: `paid-${String(made)}@example.test`,
      image: "https://example.test/me.png",
      adultOn: new Date("2030-01-01"),
    },
  });
  await db().account.create({
    data: { userId: user.id, accountId: user.id, providerId: "credential", password: "hash" },
  });
  await db().session.create({
    data: { userId: user.id, token: `token-${user.id}`, expiresAt: new Date("2026-12-01T00:00:00Z") },
  });
  // The three ways a mail link is stored: by address, by address in the value, and by the person's id.
  const expiresAt = new Date("2026-12-01T00:00:00Z");
  await db().verification.createMany({
    data: [
      { identifier: email, value: "token-a", expiresAt },
      { identifier: "reset-password:abc", value: user.id, expiresAt },
      { identifier: "email-otp", value: email, expiresAt },
      // A texted code is kept by the number, and a password-reset code by the number and a suffix.
      { identifier: number, value: "123456:0", expiresAt },
      { identifier: `${number}-request-password-reset`, value: "654321:0", expiresAt },
    ],
  });
  // A sign-up this number started and never finished.
  await db().pendingSignUp.create({
    data: {
      numberHash: hashNumber(number, SECRET),
      browserHash: "b".repeat(64),
      passwordHash: "hash",
      adultOn: new Date("2008-01-01"),
      expiresAt,
    },
  });
  // A wrong password, and a wish to hear when a country opens. Both are kept by the number alone.
  await db().signInGuard.create({
    data: { numberHash: hashNumber(number, SECRET), failures: 1, windowStartedAt: expiresAt },
  });
  await db().countryWaitlist.create({ data: { countryCode: "GB", phoneNumber: number } });
  return { id: user.id, email, number };
}

let gamesMade = 0;

/**
 * A game of `makerUserId`'s in `state`, with a pull, an upright video and a file in the bucket. A live game is live on
 * its pull, and a waiting one waits on it.
 */
async function seedGame(
  makerUserId: string,
  state: "draft" | "waiting" | "live" | "sent_back" | "taken_off" | "taken_down" | "thrown_away",
) {
  gamesMade += 1;
  const publicId = newPublicId();
  const answered = state !== "draft";
  const game = await db().game.create({
    data: {
      publicId,
      slug: `purged-maker-game-${String(gamesMade)}`,
      makerUserId,
      name: `Game ${String(gamesMade)}`,
      ...(answered
        ? {
            oneLine: "A game about a thing.",
            playsOn: "phone_and_computer" as const,
            repoFullName: "acme/game",
            ageRating: "age_12" as const,
          }
        : {}),
    },
  });
  const pull = await db().gamePull.create({
    data: {
      id: crypto.randomUUID(),
      gameId: game.id,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 10n,
      connectHosts: [],
      pulledAt: new Date(START),
    },
  });
  await db().game.update({
    where: { id: game.id },
    data: {
      state,
      ...(state === "live" ? { livePullId: pull.id } : {}),
      ...(state === "waiting" ? { pendingPullId: pull.id, pendingSince: new Date(START) } : {}),
    },
  });
  const clipKey = `clips/${publicId}/upright-${"0".repeat(16)}.mp4`;
  await db().gameClip.create({
    data: { gameId: game.id, shape: "upright", key: clipKey, contentType: "video/mp4", bytes: 3 },
  });
  await files.put(clipKey, new Uint8Array([1, 2, 3]));
  await files.put(`files/${publicId}/${pull.id}/index.html`, new Uint8Array([1, 2, 3]));
  const key = `pictures/${publicId}/0123456789abcdef.jpg`;
  await db().gamePicture.create({
    data: { gameId: game.id, key, position: 0, bytes: 1, alt: "Test", contentType: "image/jpeg" },
  });
  await files.put(key, new Uint8Array([1]));
  return { id: game.id, publicId, slug: game.slug, pullId: pull.id };
}

/** The test's bucket, except that deleting the folder `prefix` fails, as a bucket that is down does. */
function brokenFor(prefix: string): FileStore {
  return {
    head: key => files.head(key),
    get: (key, range) => files.get(key, range),
    putStream: (key, body, size) => files.putStream(key, body, size),
    put: (key, bytes) => files.put(key, bytes),
    delete: key => files.delete(key),
    deleteAll: folder =>
      folder === prefix ? Promise.reject(new Error("the bucket is down")) : files.deleteAll(folder),
    hasAny: folder => files.hasAny(folder),
    list: folder => files.list(folder),
    folders: folder => files.folders(folder),
    measure: folder => files.measure(folder),
  };
}

/** A person's account status. */
async function statusOf(userId: string): Promise<string> {
  return (await db().user.findUniqueOrThrow({ where: { id: userId }, select: { status: true } })).status;
}

/** Where a game stands, and the address and pulls that go with it. */
function stateOf(gameId: string) {
  return db().game.findUniqueOrThrow({
    where: { id: gameId },
    select: { state: true, slug: true, livePullId: true, pendingPullId: true },
  });
}

/** Asks to be deleted at START, with a clock the test can move on. */
async function askToBeDeleted(userId: string) {
  const clock = new TestClock(START);
  await requestDeletion({ prisma: db(), clock }, userId);
  return clock;
}

describe("purgeDueAccounts", () => {
  it("leaves an account alone until its 14 days are over", async () => {
    const { id } = await seedPerson();
    const clock = await askToBeDeleted(id);

    clock.advance(13 * DAY_MS);

    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    const user = await db().user.findUniqueOrThrow({ where: { id } });
    expect(user.status).toBe("pending_deletion");
    expect(user.name).toBe("Leaving");
    expect(await db().account.count({ where: { userId: id } })).toBe(1);
  });

  it("removes the email, the number, the password and the sessions, keeps the row, and marks the request done", async () => {
    const { id, email, number } = await seedPerson();
    const clock = await askToBeDeleted(id);
    await db().session.create({
      data: { userId: id, token: `late-${id}`, expiresAt: new Date("2026-12-01T00:00:00Z") },
    });

    clock.advance(15 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);

    expect(await db().user.findUniqueOrThrow({ where: { id } })).toMatchObject({
      status: "deleted",
      email: `deleted-${id}@deleted.invalid`,
      name: "Deleted",
      emailVerified: false,
      phoneNumber: null,
      phoneNumberVerified: false,
      phoneConfirmedAt: null,
      paperEmail: null,
      image: null,
      adultOn: null,
    });
    expect(
      await db().verification.count({
        where: { identifier: { in: [number, `${number}-request-password-reset`] } },
      }),
    ).toBe(0);
    expect(await db().pendingSignUp.count({ where: { numberHash: hashNumber(number, SECRET) } })).toBe(0);
    expect(await db().signInGuard.count({ where: { numberHash: hashNumber(number, SECRET) } })).toBe(0);
    expect(await db().countryWaitlist.count({ where: { phoneNumber: number } })).toBe(0);
    expect(await db().account.count({ where: { userId: id } })).toBe(0);
    expect(await db().session.count({ where: { userId: id } })).toBe(0);
    expect(
      await db().verification.count({
        where: { OR: [{ identifier: email }, { value: email }, { value: id }] },
      }),
    ).toBe(0);
    expect((await db().deletionRequest.findFirstOrThrow({ where: { userId: id } })).purgedAt).toEqual(
      new Date(clock.epochMs()),
    );
  });

  it("does nothing the second time", async () => {
    const { id } = await seedPerson();
    const clock = await askToBeDeleted(id);
    clock.advance(15 * DAY_MS);
    await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) });

    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
  });

  it("skips a request that signing in cancelled", async () => {
    const { id } = await seedPerson();
    const clock = await askToBeDeleted(id);
    clock.advance(3 * DAY_MS);
    expect(await restoreOnSignIn(db(), clock, id)).toBe(true);

    clock.advance(12 * DAY_MS);

    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    const user = await db().user.findUniqueOrThrow({ where: { id } });
    expect(user.status).toBe("active");
    expect(user.name).toBe("Leaving");
  });

  it("lets the same number and address sign up again afterwards", async () => {
    const { id, email, number } = await seedPerson();
    const clock = await askToBeDeleted(id);
    clock.advance(15 * DAY_MS);
    await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) });

    const again = await db().user.create({ data: { name: "Back", email, phoneNumber: number } });

    expect(again.id).not.toBe(id);
  });

  // The GitHub connection is a person's data (slice 2): what GitHub said they can reach goes with them.
  it("removes the person's GitHub installations and repositories, and no one else's", async () => {
    const leaving = await seedPerson();
    const staying = await seedPerson();
    for (const [userId, installationId, fullName] of [
      [leaving.id, 11n, "leaving/game"],
      [staying.id, 12n, "staying/game"],
    ] as const) {
      await db().gitHubInstallation.create({
        data: {
          userId,
          installationId,
          accountLogin: "someone",
          repositories: { create: [{ fullName, defaultBranch: "main" }] },
        },
      });
    }
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(15 * DAY_MS);
    await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) });

    expect(await db().gitHubInstallation.count({ where: { userId: leaving.id } })).toBe(0);
    expect(await db().gitHubRepository.count({ where: { fullName: "leaving/game" } })).toBe(0);
    expect(await db().gitHubInstallation.count({ where: { userId: staying.id } })).toBe(1);
    expect(await db().gitHubRepository.count({ where: { fullName: "staying/game" } })).toBe(1);
  });

  // A maker's page is a person's data (slice 3): it stays up while the 14 days run, and goes with the person.
  it("keeps a person's page up for the 14 days, then removes it and its links, and frees the address", async () => {
    const leaving = await seedPerson();
    const staying = await seedPerson();
    for (const [userId, handle] of [
      [leaving.id, "leaving-maker"],
      [staying.id, "staying-maker"],
    ] as const) {
      await db().makerPage.create({
        data: {
          userId,
          handle,
          name: "A maker",
          links: {
            create: [
              { kind: "link", title: "One", url: "https://example.com/1", position: 0 },
              { kind: "link", title: "Two", url: "https://example.com/2", position: 1 },
            ],
          },
        },
      });
    }
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(13 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    expect(await db().makerPage.count({ where: { userId: leaving.id } })).toBe(1);
    expect(await db().pageLink.count({ where: { page: { userId: leaving.id } } })).toBe(2);

    clock.advance(2 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);

    expect(await db().makerPage.count({ where: { userId: leaving.id } })).toBe(0);
    expect(await db().pageLink.count({ where: { page: { handle: "leaving-maker" } } })).toBe(0);
    expect((await db().user.findUniqueOrThrow({ where: { id: leaving.id } })).status).toBe("deleted");
    // Another account can take the address at once.
    expect(
      await db().makerPage.create({
        data: { userId: (await seedPerson()).id, handle: "leaving-maker", name: "New" },
      }),
    ).toMatchObject({ handle: "leaving-maker" });
    // Nobody else's page is touched.
    expect(await db().makerPage.count({ where: { userId: staying.id } })).toBe(1);
    expect(await db().pageLink.count({ where: { page: { userId: staying.id } } })).toBe(2);
  });

  // A photo is a person's data too, and is public by its address until it is deleted.
  it("removes a person's photo from the store with their page, and leaves everyone else's", async () => {
    const leaving = await seedPerson();
    const staying = await seedPerson();
    const keys = {
      leaving: "photos/00000000000000a1.png",
      staying: "photos/00000000000000b2.png",
    };
    for (const [userId, handle, photoKey] of [
      [leaving.id, "leaving-with-photo", keys.leaving],
      [staying.id, "staying-with-photo", keys.staying],
    ] as const) {
      await db().makerPage.create({ data: { userId, handle, name: "A maker", photoKey } });
      await files.put(photoKey, new Uint8Array([1, 2, 3]));
    }
    // A leaving person with no photo is no trouble either.
    const without = await seedPerson();
    await db().makerPage.create({
      data: { userId: without.id, handle: "leaving-no-photo", name: "A maker" },
    });
    const clock = await askToBeDeleted(leaving.id);
    await requestDeletion({ prisma: db(), clock }, without.id);

    clock.advance(15 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(2);

    expect(await files.head(keys.leaving)).toBeNull();
    expect(await files.head(keys.staying)).not.toBeNull();
    expect(await db().makerPage.count({ where: { userId: leaving.id } })).toBe(0);
  });

  // The games a person wanted are theirs (the wishlist, before launch). The launch email's row holds only an id and a
  // time, and is add-only, so it stays.
  it("keeps a person's wishlist for the 14 days, then removes it, and keeps the launch email's row", async () => {
    const leaving = await seedPerson();
    const staying = await seedPerson();
    const maker = await seedPerson();
    const game = await db().game.create({
      data: {
        publicId: newPublicId(),
        slug: "wanted-game",
        makerUserId: maker.id,
        name: "A game",
        oneLine: "A game about a thing.",
        playsOn: "phone_and_computer",
        repoFullName: "acme/game",
      },
    });
    for (const userId of [leaving.id, staying.id]) {
      await db().wishlist.create({ data: { userId, gameId: game.id, addedAt: new Date(START) } });
    }
    await db().wishlistMail.create({ data: { userId: leaving.id, sentAt: new Date(START) } });
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(13 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    expect(await db().wishlist.count({ where: { userId: leaving.id } })).toBe(1);
    expect(await db().wishlist.count({ where: { gameId: game.id } })).toBe(2);

    clock.advance(2 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);

    expect(await db().wishlist.count({ where: { userId: leaving.id } })).toBe(0);
    expect(await db().wishlist.count({ where: { gameId: game.id } })).toBe(1);
    expect(await db().wishlistMail.count({ where: { userId: leaving.id } })).toBe(1);
    // Nobody else's list is touched.
    expect(await db().wishlist.count({ where: { userId: staying.id } })).toBe(1);
  });

  // What a person told Ruken about games is theirs (report-a-game spec): it goes with the account, after the 14 days.
  it("removes a person's reports after the 14 days, and leaves everyone else's", async () => {
    const leaving = await seedPerson();
    const staying = await seedPerson();
    const maker = await seedPerson();
    const game = await db().game.create({
      data: { publicId: newPublicId(), slug: "reported-game", makerUserId: maker.id, name: "A game" },
    });
    for (const userId of [leaving.id, staying.id]) {
      await db().gameReport.create({
        data: { userId, gameId: game.id, reason: "ads", madeAt: new Date(START), changedAt: new Date(START) },
      });
    }
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(13 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    expect(await db().gameReport.count({ where: { userId: leaving.id } })).toBe(1);

    clock.advance(2 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(await db().gameReport.count({ where: { userId: leaving.id } })).toBe(0);
    expect(await db().gameReport.count({ where: { userId: staying.id } })).toBe(1);
  });

  it("can create the custodian without taking an existing maker's address", async () => {
    const staying = await seedPerson();
    await db().makerPage.create({ data: { userId: staying.id, name: "Existing", handle: "ruken" } });
    const leaving = await seedPerson();
    const game = await seedGame(leaving.id, "live");
    const clock = await askToBeDeleted(leaving.id);
    clock.advance(14 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(await db().makerPage.findUnique({ where: { handle: "ruken" } })).toMatchObject({ userId: staying.id });
    const id = "ruken-custodian";
    expect(await db().makerPage.findUnique({ where: { userId: id } })).toMatchObject({ name: "Ruken", listed: false });
    expect(await db().game.findUnique({ where: { id: game.id } })).toMatchObject({ makerUserId: id, state: "live" });
  });

  // Slice 9, section 9.1: a sale can never be changed, so it says who made the game when it was sold.
  it("deletes a maker who has sold an extra, and the sale still names them", async () => {
    const leaving = await seedPerson(),
      buyer = await seedPerson();
    const game = await seedGame(leaving.id, "live"),
      at = new Date(START);
    const extra = await db().gameExtra.create({
      data: {
        gameId: game.id,
        code: "red-hat",
        kind: "keep",
        name: "Red hat",
        says: "A hat.",
        priceCents: 299,
        version: 1,
        position: 0,
        acceptedAt: at,
      },
    });
    const sold = { userId: buyer.id, extraId: extra.id, provider: "fake", priceCents: 299 };
    const checkout = await db().extraCheckout.create({
      data: { ...sold, extraVersion: 1, providerSessionId: "sold", state: "paid", openedAt: at, paidAt: at },
    });
    const sale = await db().extraPurchase.create({
      data: {
        ...sold,
        gameId: game.id,
        makerUserId: leaving.id,
        checkoutId: checkout.id,
        providerPaymentId: "sold",
        boughtAt: at,
      },
    });
    const clock = await askToBeDeleted(leaving.id);
    clock.advance(14 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(await db().user.findUnique({ where: { id: leaving.id } })).toMatchObject({ status: "deleted" });
    expect(await db().game.findUnique({ where: { id: game.id } })).toMatchObject({ makerUserId: "ruken-custodian" });
    expect(await db().extraPurchase.findUnique({ where: { id: sale.id } })).toEqual(sale);
  });

  // Your feed (learned feed spec, unit D): a person's chips and Good pick answers go with them, and so does every other
  // player's chip for them or one of their games.
  it("removes a person's feed chips and Good pick answers, and others' chips for them, after the 14 days", async () => {
    const leaving = await seedPerson();
    const staying = await seedPerson();
    const theirGame = await seedGame(leaving.id, "live");
    const otherGame = await seedGame(staying.id, "live");
    const at = new Date(START);
    await db().feedTaste.createMany({
      data: [
        { userId: leaving.id, direction: "more", kind: "mood", value: "cosy", createdAt: at },
        { userId: staying.id, direction: "more", kind: "mood", value: "cosy", createdAt: at },
        {
          userId: staying.id,
          direction: "more",
          kind: "maker",
          value: leaving.id,
          makerUserId: leaving.id,
          createdAt: at,
        },
        {
          userId: staying.id,
          direction: "less",
          kind: "game",
          value: theirGame.id,
          gameId: theirGame.id,
          createdAt: at,
        },
        {
          userId: staying.id,
          direction: "more",
          kind: "game",
          value: otherGame.id,
          gameId: otherGame.id,
          createdAt: at,
        },
      ],
    });
    await db().goodPickAsked.createMany({
      data: [
        { userId: leaving.id, gameId: otherGame.id, askedAt: at },
        { userId: staying.id, gameId: otherGame.id, askedAt: at },
      ],
    });
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(13 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    expect(await db().feedTaste.count()).toBeGreaterThanOrEqual(5);

    clock.advance(2 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(await db().feedTaste.count({ where: { userId: leaving.id } })).toBe(0);
    expect(await db().goodPickAsked.count({ where: { userId: leaving.id } })).toBe(0);
    const left = await db().feedTaste.findMany({
      where: { userId: staying.id },
      select: { kind: true, value: true },
    });
    expect(left).toEqual(
      expect.arrayContaining([
        { kind: "mood", value: "cosy" },
        { kind: "game", value: otherGame.id },
        { kind: "game", value: theirGame.id },
      ]),
    );
    expect(left).toHaveLength(3);
    expect(await db().goodPickAsked.count({ where: { userId: staying.id } })).toBe(1);
  });

  // A parent's yes (learned feed spec, unit I): a teen's asks, answered or not, go with the teen.
  it("removes a teen's asks for a parent's yes after the 14 days, and nobody else's", async () => {
    const leaving = await seedPerson();
    const staying = await seedPerson();
    const at = new Date(START);
    await db().parentAsk.createMany({
      data: [
        {
          teenUserId: leaving.id,
          phoneHash: "a",
          tokenHash: `${leaving.id}-1`,
          askedAt: at,
          answer: "yes",
          answeredAt: at,
        },
        { teenUserId: leaving.id, phoneHash: "a", tokenHash: `${leaving.id}-2`, askedAt: at },
        { teenUserId: staying.id, phoneHash: "b", tokenHash: `${staying.id}-1`, askedAt: at },
      ],
    });
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(13 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    expect(await db().parentAsk.count({ where: { teenUserId: leaving.id } })).toBe(2);

    clock.advance(2 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(await db().parentAsk.count({ where: { teenUserId: leaving.id } })).toBe(0);
    expect(await db().parentAsk.count({ where: { teenUserId: staying.id } })).toBe(1);
  });

  // Both sides of a follow name an account (maker-credit-and-follow spec): whom the person followed and who followed
  // them both go with the account, after the 14 days, and nobody else's follows are touched.
  it("removes the follows a person made and the follows of them after the 14 days", async () => {
    const leaving = await seedPerson();
    const fan = await seedPerson();
    const maker = await seedPerson();
    const at = new Date(START);
    await db().makerFollow.createMany({
      data: [
        { followerId: leaving.id, makerId: maker.id, followedAt: at },
        { followerId: fan.id, makerId: leaving.id, followedAt: at },
        { followerId: fan.id, makerId: maker.id, followedAt: at },
      ],
    });
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(13 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    expect(await db().makerFollow.count({ where: { followerId: { in: [leaving.id, fan.id] } } })).toBe(3);

    clock.advance(2 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(await db().makerFollow.count({ where: { OR: [{ followerId: leaving.id }, { makerId: leaving.id }] } })).toBe(
      0,
    );
    expect(
      await db().makerFollow.findMany({
        where: { followerId: { in: [leaving.id, fan.id] } },
        select: { followerId: true, makerId: true },
      }),
    ).toEqual([{ followerId: fan.id, makerId: maker.id }]);
  });

  // Every Your turn row names two accounts (games-sent-to-you brief, "What is kept"): the games a person sent and was
  // sent go with the account both ways; nobody else's rows are touched.
  it("removes the games a person sent and was sent, both ways, after the 14 days", async () => {
    const leaving = await seedPerson();
    const friend = await seedPerson();
    const other = await seedPerson();
    const game = await seedGame(other.id, "live");
    const at = new Date(START);
    await db().gameSend.createMany({
      data: [
        { fromId: leaving.id, toId: friend.id, gameId: game.id, sentAt: at },
        { fromId: friend.id, toId: leaving.id, gameId: game.id, sentAt: at },
        { fromId: friend.id, toId: other.id, gameId: game.id, sentAt: at },
      ],
    });
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(13 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    expect(await db().gameSend.count({ where: { gameId: game.id } })).toBe(3);

    clock.advance(2 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(await db().gameSend.findMany({ where: { gameId: game.id }, select: { fromId: true, toId: true } })).toEqual([
      { fromId: friend.id, toId: other.id },
    ]);
  });

  // Playtesting (playtesting spec, "What is kept"): a person's own rows go, and so do every row and the invite link of a
  // leaving maker's games; nobody else's are touched.
  it("removes a person's playtest rows, and their games' rows and link, after the 14 days", async () => {
    const leaving = await seedPerson();
    const player = await seedPerson();
    const maker = await seedPerson();
    const others = await seedGame(maker.id, "live");
    const theirs = await db().game.create({
      data: {
        publicId: newPublicId(),
        slug: "leaving-makers-playtest",
        makerUserId: leaving.id,
        name: "A game",
      },
    });
    const at = new Date(START);
    await db().playtester.createMany({
      data: [
        { gameId: others.id, userId: leaving.id, state: "asked", via: "ask", askedAt: at },
        { gameId: others.id, userId: player.id, state: "in", via: "invite", decidedAt: at },
        { gameId: theirs.id, userId: player.id, state: "in", via: "link", decidedAt: at },
      ],
    });
    await db().playtestLink.createMany({
      data: [
        { gameId: theirs.id, token: "a".repeat(22), madeAt: at },
        { gameId: others.id, token: "b".repeat(22), madeAt: at },
      ],
    });
    await db().playtestOldLink.createMany({
      data: [
        { token: "c".repeat(22), gameId: theirs.id, replacedAt: at },
        { token: "d".repeat(22), gameId: others.id, replacedAt: at },
      ],
    });
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(13 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    expect(await db().playtester.count({ where: { gameId: { in: [others.id, theirs.id] } } })).toBe(3);

    clock.advance(2 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(
      await db().playtester.findMany({
        where: { gameId: { in: [others.id, theirs.id] } },
        select: { gameId: true, userId: true },
      }),
    ).toEqual([{ gameId: others.id, userId: player.id }]);
    expect(
      await db().playtestLink.findMany({
        where: { gameId: { in: [others.id, theirs.id] } },
        select: { gameId: true },
      }),
    ).toEqual([{ gameId: others.id }]);
    expect(
      await db().playtestOldLink.findMany({
        where: { gameId: { in: [others.id, theirs.id] } },
        select: { gameId: true },
      }),
    ).toEqual([{ gameId: others.id }]);
  });

  // What a person liked, saved and reposted is theirs (learned-feed spec, unit G), and every mark on a leaving maker's
  // games goes with the games, for every player.
  it("removes a person's marks and every mark on their games after the 14 days, and leaves everyone else's", async () => {
    const leaving = await seedPerson();
    const staying = await seedPerson();
    const maker = await seedPerson();
    const others = await db().game.create({
      data: { publicId: newPublicId(), slug: "marked-game", makerUserId: maker.id, name: "A game" },
    });
    const theirs = await db().game.create({
      data: { publicId: newPublicId(), slug: "leaving-makers-game", makerUserId: leaving.id, name: "A game" },
    });
    for (const kind of ["like", "save", "repost"] as const) {
      await db().gameMark.create({
        data: { userId: leaving.id, gameId: others.id, kind, madeAt: new Date(START) },
      });
      await db().gameMark.create({
        data: { userId: staying.id, gameId: others.id, kind, madeAt: new Date(START) },
      });
      await db().gameMark.create({
        data: { userId: staying.id, gameId: theirs.id, kind, madeAt: new Date(START) },
      });
    }
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(13 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    expect(await db().gameMark.count({ where: { userId: leaving.id } })).toBe(3);
    expect(await db().gameMark.count({ where: { gameId: theirs.id } })).toBe(3);

    clock.advance(2 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(await db().gameMark.count({ where: { userId: leaving.id } })).toBe(0);
    expect(await db().gameMark.count({ where: { gameId: theirs.id } })).toBe(0);
    expect(await db().gameMark.count({ where: { userId: staying.id, gameId: others.id } })).toBe(3);
  });

  it("hands live games to Ruken and removes assets for every non-live game", async () => {
    const leaving = await seedPerson();
    const staying = await seedPerson();
    const made = {
      live: await seedGame(leaving.id, "live"),
      waiting: await seedGame(leaving.id, "waiting"),
      sentBack: await seedGame(leaving.id, "sent_back"),
      draft: await seedGame(leaving.id, "draft"),
      takenOff: await seedGame(leaving.id, "taken_off"),
      takenDown: await seedGame(leaving.id, "taken_down"),
      thrownAway: await seedGame(leaving.id, "thrown_away"),
      others: await seedGame(staying.id, "live"),
    };
    const removed = [made.waiting, made.sentBack, made.draft, made.takenOff, made.takenDown, made.thrownAway];
    async function addUpdate(game: typeof made.live) {
      const pictureKey = `pictures/${game.publicId}/fedcba9876543210.jpg`;
      await db().gameUpdate.create({
        data: {
          gameId: game.id,
          title: "New level",
          body: "Level two is ready.",
          pictureKey,
          publishedAt: new Date(START),
        },
      });
      await files.put(pictureKey, new Uint8Array([2]));
      return pictureKey;
    }
    const livePicture = await addUpdate(made.live);
    const removedPicture = await addUpdate(made.takenOff);
    const play = { gameId: made.live.id, pullId: made.live.pullId, userId: staying.id };
    const pass = await db().playPass.create({
      data: {
        ...play,
        id: "p".repeat(22),
        madeAt: new Date(START),
        expiresAt: new Date(Date.parse(START) + DAY_MS),
      },
    });
    const session = await db().playSession.create({
      data: {
        ...play,
        id: crypto.randomUUID(),
        passId: pass.id,
        basis: "free_game",
        tokenHash: "a".repeat(64),
        startedAt: new Date(START),
      },
    });
    const clock = await askToBeDeleted(leaving.id);

    // Still up during the 14 days, so changing their mind loses nothing.
    clock.advance(13 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(0);
    expect(await stateOf(made.live.id)).toMatchObject({ state: "live" });

    clock.advance(2 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);

    for (const game of [made.waiting])
      expect(await stateOf(game.id)).toEqual({
        state: "taken_off",
        slug: game.slug,
        livePullId: null,
        pendingPullId: null,
      });
    for (const game of [made.sentBack, made.draft])
      expect(await stateOf(game.id)).toEqual({
        state: "thrown_away",
        slug: `x-${game.publicId}`,
        livePullId: null,
        pendingPullId: null,
      });
    expect(await stateOf(made.takenOff.id)).toMatchObject({ state: "taken_off", slug: made.takenOff.slug });
    for (const game of removed) {
      expect(await files.hasAny(`files/${game.publicId}/`)).toBe(false);
      expect(await files.hasAny(`pictures/${game.publicId}/`)).toBe(false);
      expect(await db().gamePicture.count({ where: { gameId: game.id } })).toBe(0);
      expect(await files.hasAny(`clips/${game.publicId}/`)).toBe(false);
      expect(await db().gameClip.count({ where: { gameId: game.id } })).toBe(0);
    }
    expect(await files.head(removedPicture)).toBeNull();
    expect(await files.head(livePicture)).not.toBeNull();
    // The rows stay, since money and records may point at them.
    expect(await db().game.count({ where: { makerUserId: leaving.id } })).toBe(removed.length);
    expect(await db().playPass.findUnique({ where: { id: pass.id } })).toEqual(pass);
    expect(await db().playSession.findUnique({ where: { id: session.id } })).toEqual(session);
    expect(await db().game.findUnique({ where: { id: made.live.id } })).toMatchObject({
      makerUserId: "ruken-custodian",
      state: "live",
    });
    expect(await files.hasAny(`clips/${made.live.publicId}/`)).toBe(true);
    expect(await files.hasAny(`pictures/${made.live.publicId}/`)).toBe(true);
    expect(await db().gamePicture.count({ where: { gameId: made.live.id } })).toBe(1);
    expect(await files.hasAny(`files/${made.live.publicId}/`)).toBe(true);

    // Someone else's game is untouched.
    expect(await stateOf(made.others.id)).toMatchObject({ state: "live", slug: made.others.slug });
    expect(await files.hasAny(`files/${made.others.publicId}/`)).toBe(true);
    expect(await files.hasAny(`clips/${made.others.publicId}/`)).toBe(true);
    expect(await db().gameClip.count({ where: { gameId: made.others.id } })).toBe(1);
  });

  // A clip's stream is served only while its ready mark is there (spec 2026-11-28-stream-feed-videos-design.md,
  // criterion 7), so the marks go before any other file of the clips folder, and nothing of the stream is left.
  it("removes each of the person's clip streams with the game, ready marks first, and leaves everyone else's", async () => {
    const leaving = await seedPerson();
    const staying = await seedPerson();
    const mine = await seedGame(leaving.id, "waiting");
    const others = await seedGame(staying.id, "live");
    const streamOf = (publicId: string) => {
      const folder = `clips/${publicId}/hls/upright-${"0".repeat(16)}/`;
      return [
        `${folder}main.m3u8`,
        `${folder}240/index.m3u8`,
        `${folder}240/init_0.mp4`,
        `${folder}240/0.m4s`,
        `${folder}ready`,
      ];
    };
    for (const game of [mine, others])
      for (const key of streamOf(game.publicId)) await files.put(key, new Uint8Array([1]));
    const order: string[] = [];
    const watched: FileStore = {
      ...brokenFor("no-folder-is-broken/"),
      delete: key => (order.push(key), files.delete(key)),
      deleteAll: folder => (order.push(folder), files.deleteAll(folder)),
    };
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(15 * DAY_MS);
    expect(
      await purgeDueAccounts({
        prisma: db(),
        clock,
        files: watched,
        secret: SECRET,
        money: leavers(false, clock, db()),
      }),
    ).toBe(1);

    expect(order.indexOf(`clips/${mine.publicId}/hls/upright-${"0".repeat(16)}/ready`)).toBeGreaterThanOrEqual(0);
    expect(order.indexOf(`clips/${mine.publicId}/hls/upright-${"0".repeat(16)}/ready`)).toBeLessThan(
      order.indexOf(`clips/${mine.publicId}/`),
    );
    expect(files.keys().filter(key => key.startsWith(`clips/${mine.publicId}/`))).toEqual([]);
    for (const key of streamOf(others.publicId)) expect(await files.head(key)).not.toBeNull();
  });

  // A live game's change that waits for a yes goes with the game (unit A): the database holds such a change to a live
  // game, so the purge must clear it in the same write that hands the game over, or it could not finish.
  it("clears a pending change and keeps the live game and its files", async () => {
    const leaving = await seedPerson();
    const live = await seedGame(leaving.id, "live");
    const heldKey = `clips/${live.publicId}/wide-${"1".repeat(16)}.mp4`;
    await files.put(heldKey, new Uint8Array([4, 5, 6]));
    await db().gameHeldClip.create({
      data: { gameId: live.id, shape: "wide", key: heldKey, contentType: "video/mp4", bytes: 3 },
    });
    const picture = (n: number) => `pictures/${live.publicId}/${String(n).repeat(16)}.jpg`;
    const poster = `clips/${live.publicId}/mp4/wide-${"1".repeat(16)}/poster.jpg`;
    const keys = [poster, picture(2), picture(3), picture(4), picture(5)];
    for (const key of keys) await files.put(key, new Uint8Array([1]));
    const update = { gameId: live.id, title: "Old", body: "Still here", publishedAt: new Date(START) };
    await db().gameUpdate.createMany({
      data: [
        { ...update, waiting: true, pictureKey: picture(4) },
        { ...update, heldTitle: "New", heldBody: "Change", heldPictureKey: picture(5) },
      ],
    });
    await db().gameHeldPicture.create({
      data: { gameId: live.id, key: picture(3), position: 1, contentType: "image/jpeg", bytes: 1, alt: "Game" },
    });
    await db().game.update({
      where: { id: live.id },
      data: {
        heldAgeRating: "age_18",
        heldContentMarks: ["gore"],
        heldAnswers: { about: "New" },
        heldBannerKey: picture(2),
      },
    });
    const clock = await askToBeDeleted(leaving.id);

    clock.advance(15 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);

    expect(await stateOf(live.id)).toMatchObject({ state: "live" });
    expect(await db().gameHeldClip.count({ where: { gameId: live.id } })).toBe(0);
    expect(await db().game.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({
      heldAgeRating: null,
      heldContentMarks: [],
    });
    expect(await db().game.findUniqueOrThrow({ where: { id: live.id } })).toMatchObject({
      makerUserId: "ruken-custodian",
      heldAnswers: null,
      heldBannerKey: null,
    });
    expect(await db().gameHeldPicture.count({ where: { gameId: live.id } })).toBe(0);
    expect(await db().gameUpdate.findMany({ where: { gameId: live.id } })).toMatchObject([
      { ...update, waiting: false, heldTitle: null, heldBody: null, heldPictureKey: null },
    ]);
    for (const key of [heldKey, ...keys]) expect(await files.head(key)).toBeNull();
    expect(await files.hasAny(`clips/${live.publicId}/`)).toBe(true);
  });

  it("stops showing how many play a game that passes to Ruken, and leaves every other game's switch", async () => {
    const leaving = await seedPerson(),
      staying = await seedPerson();
    const [passes, stays] = [await seedGame(leaving.id, "live"), await seedGame(staying.id, "live")];
    await db().gamePulse.createMany({ data: [passes, stays].map(({ id }) => ({ gameId: id, at: new Date(START) })) });
    const clock = await askToBeDeleted(leaving.id),
      on = async () =>
        (
          await db().gamePulse.findMany({ where: { gameId: { in: [passes.id, stays.id] } }, select: { gameId: true } })
        ).map(({ gameId }) => gameId);
    // They can still come back, so nothing changes yet.
    expect((await on()).sort()).toEqual([passes.id, stays.id].sort());

    clock.advance(15 * DAY_MS);
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(await db().game.findUniqueOrThrow({ where: { id: passes.id } })).toMatchObject({
      state: "live",
      makerUserId: "ruken-custodian",
    });
    expect(await on()).toEqual([stays.id]);
  });

  // Staff's yes locks the game and then its held rows. The purge takes them in the same order, so a yes that is being
  // made while a maker's account is deleted finishes first and neither waits on the other (a deadlock Postgres ends by
  // cancelling one of them).
  it("does not deadlock with a yes that is being made on the leaving maker's game", async () => {
    const leaving = await seedPerson();
    const live = await seedGame(leaving.id, "live");
    const heldKey = `clips/${live.publicId}/wide-${"2".repeat(16)}.mp4`;
    await files.put(heldKey, new Uint8Array([4, 5, 6]));
    const held = await db().gameHeldClip.create({
      data: { gameId: live.id, shape: "wide", key: heldKey, contentType: "video/mp4", bytes: 3 },
    });
    const clock = await askToBeDeleted(leaving.id);
    clock.advance(15 * DAY_MS);
    if (database === undefined) throw new Error("the database did not start");
    // A connection of its own, so the yes holds the game while the purge runs on the client's.
    const staff = new pg.Client({ connectionString: database.url });
    await staff.connect();
    try {
      await staff.query("BEGIN");
      await staff.query('SELECT "id" FROM "Game" WHERE "id" = $1 FOR UPDATE', [live.id]);
      const purge = purgeDueAccounts({
        prisma: db(),
        clock,
        files,
        secret: SECRET,
        money: leavers(false, clock, db()),
      });
      purge.catch(() => undefined);
      // Readiness, not a guess: the purge is stuck on the game's lock when the server shows it.
      for (let tries = 0; ; tries += 1) {
        const waiting = await staff.query<{ n: string }>(
          "SELECT count(*) AS n FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND datname = current_database()",
        );
        if (Number(waiting.rows[0]?.n ?? 0) > 0) break;
        if (tries > 400) throw new Error("the purge is not waiting for the game's lock");
        await new Promise(resolve => setTimeout(resolve, 25));
      }
      // What a yes does to the held row it made live.
      await staff.query('DELETE FROM "GameHeldClip" WHERE "id" = $1', [held.id]);
      await staff.query("COMMIT");
      expect(await purge).toBe(1);
    } finally {
      await staff.end();
    }

    expect(await stateOf(live.id)).toMatchObject({ state: "live" });
    expect(await db().gameHeldClip.count({ where: { gameId: live.id } })).toBe(0);
  });

  // One account the bucket fails on must not stop everyone else's deletion, today or on any later day.
  it("finishes the other accounts when one fails, reports the failure, and finishes that one on the next run", async () => {
    const failing = await seedPerson();
    const fine = await seedPerson();
    const failingGame = await seedGame(failing.id, "waiting");
    const fineGame = await seedGame(fine.id, "waiting");
    const clock = await askToBeDeleted(failing.id);
    await requestDeletion({ prisma: db(), clock }, fine.id);
    clock.advance(15 * DAY_MS);

    const broken = brokenFor(`files/${failingGame.publicId}/`);
    await expect(
      purgeDueAccounts({ prisma: db(), clock, files: broken, secret: SECRET, money: leavers(false, clock, db()) }),
    ).rejects.toThrow("1 account(s) could not be deleted; 1 were.");
    expect(await statusOf(fine.id)).toBe("deleted");
    expect(await stateOf(fineGame.id)).toMatchObject({ state: "taken_off" });
    expect(await statusOf(failing.id)).toBe("pending_deletion");
    expect(await stateOf(failingGame.id)).toMatchObject({ state: "waiting" });
    expect(await db().deletionRequest.count({ where: { userId: failing.id, purgedAt: null, cancelledAt: null } })).toBe(
      1,
    );

    // The next run, with the bucket working, finishes it.
    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(await statusOf(failing.id)).toBe("deleted");
    expect(await stateOf(failingGame.id)).toMatchObject({ state: "taken_off" });
    expect(await files.hasAny(`files/${failingGame.publicId}/`)).toBe(false);
  });

  // The money rows are the ledger, so they outlive the person's details. The purge only
  // turns the user row into a tombstone; these rows point at it and must all still be there, unchanged.
  it("leaves the payment, the membership start and the membership rows as they were", async () => {
    const { id } = await seedPerson();
    const paidAt = new Date("2026-10-14T17:00:00Z");
    await db().billingCustomer.create({ data: { userId: id, stripeCustomerId: `cus_${id}` } });
    await db().premiumMembership.create({
      data: {
        userId: id,
        stripeSubscriptionId: `sub_${id}`,
        plan: "monthly",
        state: "active",
        currentPeriodEnd: new Date("2026-11-14T17:00:00Z"),
      },
    });
    await db().membershipPayment.create({
      data: {
        stripeInvoiceId: `in_${id}`,
        userId: id,
        stripeSubscriptionId: `sub_${id}`,
        plan: "monthly",
        periodStart: paidAt,
        paidAt,
        grossCents: 999n,
        taxCents: 0n,
        cardFeeCents: 59n,
      },
    });
    await db().membershipStart.create({
      data: {
        checkoutIntentId: `intent_${id}`,
        userId: id,
        stripeSubscriptionId: `sub_${id}`,
        plan: "monthly",
        startedAt: paidAt,
      },
    });
    const before = await moneyRowsOf(id);
    const clock = await askToBeDeleted(id);

    clock.advance(15 * DAY_MS);

    expect(
      await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
    ).toBe(1);
    expect(await moneyRowsOf(id)).toEqual(before);
    expect(before.payments).toHaveLength(1);
    expect(before.starts).toHaveLength(1);
    expect(before.memberships).toHaveLength(1);
    expect(before.customers).toHaveLength(1);
  });
});

/** Every money row that names the person, as stored, so a test can compare before and after. */
async function moneyRowsOf(userId: string) {
  return {
    customers: await db().billingCustomer.findMany({ where: { userId } }),
    memberships: await db().premiumMembership.findMany({ where: { userId } }),
    payments: await db().membershipPayment.findMany({ where: { userId } }),
    starts: await db().membershipStart.findMany({ where: { userId } }),
  };
}

it("erases age and achievement history while preserving other players' achievements on the handed-off game", async () => {
  const { id: userId } = await seedPerson();
  const other = await seedPerson();
  const game = await seedGame(userId, "live");
  await db().ageCheckAttempt.create({ data: { userId, provider: "fake", providerSessionId: "attempt", tier: "face" } });
  await db().user.update({
    where: { id: userId },
    data: {
      countryCode: "US",
      regionCode: "IL",
      ageVerifiedAt: new Date(START),
      ageCheckTier: "face",
    },
  });
  const achievement = await db().gameAchievement.create({
    data: {
      code: "first",
      gameId: game.id,
      title: "First",
      description: "First win",
      position: 0,
      players: { create: [{ userId }, { userId: other.id }] },
    },
  });
  const clock = await askToBeDeleted(userId);
  clock.advance(15 * DAY_MS);
  expect(
    await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
  ).toBe(1);
  expect(await db().user.findUnique({ where: { id: userId } })).toMatchObject({
    status: "deleted",
    countryCode: null,
    regionCode: null,
    ageVerifiedAt: null,
    ageCheckTier: null,
  });
  expect(await db().ageCheckAttempt.count({ where: { userId } })).toBe(0);
  expect(
    await db().playerAchievement.findMany({ where: { achievementId: achievement.id }, select: { userId: true } }),
  ).toEqual([{ userId: other.id }]);
});

it.each(["reporter", "owner"])("purging the page %s deletes their report and leaves unrelated reports", async side => {
  const reporter = await seedPerson();
  const owner = await seedPerson();
  const other = await seedPerson();
  const changedAt = new Date(START);
  await db().makerPage.create({ data: { userId: owner.id, name: "Maker", handle: "maker-" + side } });
  const report = await db().pageReport.create({
    data: {
      userId: reporter.id,
      pageUserId: owner.id,
      reason: "scam",
      changedAt,
    },
  });
  const kept = await db().pageReport.create({
    data: {
      userId: other.id,
      pageUserId: side === "owner" ? reporter.id : owner.id,
      reason: "other",
      changedAt,
    },
  });
  const clock = await askToBeDeleted(side === "owner" ? owner.id : reporter.id);
  clock.advance(15 * DAY_MS);
  expect(
    await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
  ).toBe(1);
  expect(await db().pageReport.findUnique({ where: { id: report.id } })).toBeNull();
  expect(await db().pageReport.findUnique({ where: { id: kept.id } })).toEqual(kept);
});

it("purges a player's places and a removed game's roster, current link, replaced links and try link", async () => {
  const maker = await seedPerson(),
    player = await seedPerson(),
    other = await seedPerson();
  const removed = await seedGame(maker.id, "taken_off"),
    live = await seedGame(other.id, "live");
  const gameId = removed.id;
  await db().playtester.createMany({
    data: [
      { gameId, userId: other.id, state: "asked", via: "ask", askedAt: new Date(START) },
      { gameId: live.id, userId: player.id, state: "in", via: "link", decidedAt: new Date(START) },
    ],
  });
  await db().playtestLink.create({ data: { gameId, madeAt: new Date(START), token: "a".repeat(22) } });
  await db().playtestOldLink.create({ data: { gameId, replacedAt: new Date(START), token: "b".repeat(22) } });
  await db().tryLink.createMany({
    data: [
      { gameId, madeAt: new Date(START), token: "a".repeat(10) },
      { gameId: live.id, madeAt: new Date(START), token: "b".repeat(10) },
    ],
  });
  const clock = await askToBeDeleted(maker.id);
  await askToBeDeleted(player.id);
  clock.advance(15 * DAY_MS);
  expect(
    await purgeDueAccounts({ prisma: db(), clock, files, secret: SECRET, money: leavers(false, clock, db()) }),
  ).toBe(2);
  expect(await db().playtester.count({ where: { userId: player.id } })).toBe(0);
  expect(await db().playtester.count({ where: { gameId } })).toBe(0);
  expect(await db().playtestLink.count({ where: { gameId } })).toBe(0);
  expect(await db().playtestOldLink.count({ where: { gameId } })).toBe(0);
  expect(
    await db().tryLink.findMany({ where: { gameId: { in: [gameId, live.id] } }, select: { gameId: true } }),
  ).toEqual([{ gameId: live.id }]);
});
