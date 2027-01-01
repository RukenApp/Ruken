// Joining Ruken: waiting for a country to open, invites, and an account that is only half made.
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { aboutAccount, everNamed } from "../../record/record.ts";
import { codeKeys } from "../codes.ts";
import type { ComputerDeps } from "../computer-keys.ts";
import { isEmail, namesOf } from "../email.ts";
import type { PendingSignUp } from "../pending-sign-up.ts";
import { hashNumber } from "../phone.ts";
import { agreedAt } from "../terms.ts";
import type { AccountDatabase } from "./rows.ts";
import { clearSignInFailures } from "./sign-in.ts";

/** A number that waits for one text, when Ruken opens in that country. */
export interface CountryWaiting {
  countryCode: string;
  phoneNumber: string;
}

/** Takes the one text a number was promised, so nothing else sends it. False when the number isn't waiting for it. */
export async function claimOpeningText(db: AccountDatabase, waiting: CountryWaiting, now: Date): Promise<boolean> {
  return (
    (await db.countryWaitlist.updateMany({ where: { ...waiting, notifiedAt: null }, data: { notifiedAt: now } }))
      .count === 1
  );
}

/** Puts back a text that surely didn't go. */
export async function returnOpeningText(db: AccountDatabase, waiting: CountryWaiting): Promise<void> {
  await db.countryWaitlist.updateMany({ where: waiting, data: { notifiedAt: null } });
}

export async function forgetWaiting(db: AccountDatabase, waiting: CountryWaiting): Promise<void> {
  await db.countryWaitlist.deleteMany({ where: waiting });
}

/** The shape of an invite link's token (Invite_token_check). */
export const INVITE_TOKEN = /^[\w-]{22}$/;

/** Whether someone can still join with this link. */
export async function inviteOpen(db: AccountDatabase, token: string): Promise<boolean> {
  if (!INVITE_TOKEN.test(token)) return false;
  const row = await db.invite.findUnique({ where: { token } });
  return !!row && !row.offAt && row.used < row.places;
}

/** Takes one of the link's places, or answers false. One statement, so two people never get the last one. */
async function takeInvite(db: Pick<AccountDatabase, "$executeRaw">, token: string): Promise<boolean> {
  return (
    INVITE_TOKEN.test(token) &&
    !!(await db.$executeRaw`UPDATE "Invite" SET "used" = "used" + 1 WHERE "token" = ${token} AND "offAt" IS NULL AND "used" < "places"`)
  );
}

/**
 * Lets someone in who waits, and lists their page, which nobody else could open until now. False when they don't wait. The page is
 * locked before the account, the order `saveName` locks them in.
 */
export async function stopWaiting(tx: Prisma.TransactionClient, userId: string): Promise<boolean> {
  await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
  const { count } = await tx.user.updateMany({
    where: { id: userId, status: "active", waitingSince: { not: null } },
    data: { waitingSince: null },
  });
  if (count) await tx.makerPage.updateMany({ where: { userId }, data: { listed: true } });
  return !!count;
}

/** Lets someone who waits in with a link they opened. False when they don't wait, or the link has no place left. */
export const joinWithInvite = (db: AccountDatabase, userId: string, token: string) =>
  db
    .$transaction(async tx => {
      const came = await stopWaiting(tx, userId);
      if (came && !(await takeInvite(tx, token))) throw new NoPlace();
      return came;
    })
    .catch((error: unknown) => {
      if (error instanceof NoPlace) return false;
      throw error;
    });
class NoPlace extends Error {}

/** Whether whoever signs in with this number or address waits to be let in. */
export const isWaiting = async (db: AccountDatabase, name: string) =>
  !!(await db.user.count({
    where: { ...(isEmail(name) ? { email: name } : { phoneNumber: name }), waitingSince: { not: null } },
  }));

export function storePending(
  db: AccountDatabase,
  numberHash: string,
  browserHash: string,
  expiresAt: Date,
  { passwordHash, adultOn }: PendingSignUp,
) {
  return db.pendingSignUp.upsert({
    where: { numberHash_browserHash: { numberHash, browserHash } },
    create: { numberHash, browserHash, passwordHash, adultOn, expiresAt },
    update: { passwordHash, adultOn, expiresAt },
  });
}

export function findPending(db: AccountDatabase, numberHash: string, browserHash: string) {
  return db.pendingSignUp.findUnique({ where: { numberHash_browserHash: { numberHash, browserHash } } });
}

export function dropPending(db: Pick<AccountDatabase, "pendingSignUp">, numberHash: string, browserHash?: string) {
  return db.pendingSignUp.deleteMany({ where: { numberHash, browserHash } });
}

/**
 * A code is kept by the number or address (codes.ts), a mail link by the person's id, so every
 * way is cleared. A sign-up kept for either goes too.
 */
export async function forgetCodes(
  tx: Prisma.TransactionClient,
  person: { userId: string; email: string; phoneNumber: string | null },
  secret: string,
) {
  const { userId, email, phoneNumber } = person;
  const kept: Prisma.VerificationWhereInput[] = [{ value: email }, { value: userId }];
  // A stand-in address has none of these, and looking costs nothing.
  for (const name of namesOf({ phoneNumber, email })) {
    kept.push({ identifier: { in: [name, ...codeKeys(name)] } });
    await dropPending(tx, hashNumber(name, secret));
    await clearSignInFailures({ db: tx, secret }, name);
    await tx.countryWaitlist.deleteMany({ where: isEmail(name) ? { email: name } : { phoneNumber: name } });
  }
  await tx.verification.deleteMany({ where: { OR: kept } });
}

export async function saveCredential(
  db: AccountDatabase,
  input: PendingSignUp & { userId: string; invite?: string | null },
  numberHash: string,
  now: Date,
) {
  const { userId, passwordHash, adultOn, invite } = input;
  return await db.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    if (await tx.account.count({ where: { userId, providerId: "credential" } }))
      throw new Error("Account already exists");
    await tx.account.create({ data: { userId, providerId: "credential", accountId: userId, password: passwordHash } });
    await tx.user.updateMany({ where: { id: userId, adultOn: null }, data: { adultOn } });
    // The button that sent the code names the Terms.
    await tx.user.update({ where: { id: userId }, data: agreedAt(now) });
    await tx.user.updateMany({ where: { id: userId, phoneNumber: { not: null } }, data: { phoneConfirmedAt: now } });
    await dropPending(tx, numberHash);
    // Last, so that a link used by many is held for as short as can be. A place taken here is free again if the account isn't kept.
    const waits = invite != null && !(await takeInvite(tx, invite));
    if (waits) await tx.user.update({ where: { id: userId }, data: { waitingSince: now } });
    return waits;
  });
}

export async function removeHalfMadeAccount(db: AccountDatabase, userId: string) {
  // A concurrent verification may have finished the same account. Never remove its credentials.
  await db.user.deleteMany({ where: { id: userId, accounts: { none: {} }, adultOn: null } });
}

/**
 * Removes an account that nobody has used yet: it was made in the last 24 hours, it never had a place saved, and it has nothing
 * but what sign-up made, which is its password, its age, its sessions and a page with a name and an address. What is kept by its
 * number goes too. Answers whether it is gone, by this or by a press at the same moment. Any other account is left whole.
 *
 * Almost every table that names a person refuses to let the account go while it holds a row, so the database answers for those,
 * and for one that is added later. The few that would go with the account, or don't say whose they are, are asked here. All of
 * it is under the locks of the page and the account: a write at the same moment is either seen, or finds no account.
 */
export async function removeNewAccount(db: AccountDatabase, userId: string, secret: string): Promise<boolean> {
  const none = { none: {} },
    about = { where: aboutAccount(userId) };
  try {
    const removed = await db.$transaction(async tx => {
      // The page first, as locking one of its pictures does.
      await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = ${userId} FOR UPDATE`;
      const [user] = await tx.$queryRaw<{ email: string; phoneNumber: string | null; isNew: boolean }[]>`
        SELECT email, "phoneNumber", "createdAt" > now() - interval '24 hours' AS "isNew" FROM "User" WHERE id = ${userId} FOR UPDATE`;
      if (!user) return "before";
      const unused =
        user.isNew &&
        (await tx.user.count({
          where: {
            id: userId,
            status: "active",
            countryCode: null,
            paperEmail: null,
            image: null,
            OR: [
              { makerPage: null },
              { makerPage: { oneLine: "", themeId: 0, photoKey: null, extra: null, links: none } },
            ],
            accounts: { every: { providerId: "credential" } },
            ageCheckAttempts: none,
            computerKeys: none,
            computerSignIns: none,
            helperKeys: none,
            helperSignIns: none,
            githubSendsSet: none,
            parentAsks: none,
            playerAchievements: none,
            gameMarks: none,
            studioActs: none,
            studioActsOn: none,
            feedTastes: none,
            feedTastesOfMe: none,
            goodPicksAsked: none,
            hiddenPlayerReviews: none,
            hiddenReviewAnswers: none,
            hiddenTalks: none,
            hiddenTalkReplies: none,
            hiddenHelpMessages: none,
            rukenChatsTaken: none,
            rukenChatsClosed: none,
            rukenChatAnswers: none,
          },
        }));
      if (
        !unused ||
        (await tx.childSafetyCase.count({ where: { uploaderId: userId } })) ||
        (await tx.staffNote.count(about)) ||
        (await tx.staffAsk.count(about)) ||
        (await everNamed(tx, userId))
      )
        return false;
      await forgetCodes(tx, { userId, ...user }, secret);
      await tx.makerPage.deleteMany({ where: { userId } });
      // The look that their name waits for goes with them. One that found possible harm to a child keeps the account, and so does a card.
      await tx.$executeRaw`DELETE FROM "AiLook" WHERE "personId" = ${userId} AND ("scores" -> 'harm') IS NULL`;
      await tx.user.delete({ where: { id: userId } });
      return "now";
    });
    // A count and nothing about whose it was.
    if (removed === "now") console.info("New accounts removed: 1");
    return !!removed;
  } catch (error) {
    // Prisma's error for a row that another still names.
    if (error instanceof Error && "code" in error && error.code === "P2003") return false;
    throw error;
  }
}

export async function deleteOldestExpired(deps: ComputerDeps, count: number): Promise<void> {
  const old = await deps.prisma.computerSignIn.findMany({
    where: { expiresAt: { lte: new Date(deps.clock.epochMs()) } },
    orderBy: { expiresAt: "asc" },
    take: count,
    select: { id: true },
  });
  if (old.length > 0) {
    await deps.prisma.computerSignIn.deleteMany({ where: { id: { in: old.map(row => row.id) } } });
  }
}
