// Who an account belongs to: what others may know of it, and whether an address or a number is taken.
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "../../../lib/server/db.ts";
import { systemClock } from "../../../lib/clock.ts";
import { NO_MESSAGES } from "../countries.ts";
import { isEmail } from "../email.ts";
import { FACE, faceOf } from "../face.ts";
import { type AccountDatabase, bannedHash, signsInAs, waysIn } from "./rows.ts";

/**
 * better-auth's phone plugin looks people up by `phoneNumber`, and an address goes through it too (auth.ts). So a look for an
 * address there is turned into one for the account that proved it.
 */
export function authAdapter(db: AccountDatabase): ReturnType<typeof prismaAdapter> {
  const make = prismaAdapter(db, { provider: "postgresql" });
  return options => {
    const adapter = make(options);
    return {
      ...adapter,
      findOne: query => {
        const [only, ...others] = query.where;
        const name = query.model === "user" && only?.field === "phoneNumber" && !others.length ? only.value : null;
        return adapter.findOne(
          typeof name !== "string" || !isEmail(name)
            ? query
            : { ...query, where: Object.entries(signsInAs(name)).map(([field, value]) => ({ field, value })) },
        );
      },
    };
  };
}

/**
 * Whether money hangs on an account: they paid, they earned or are owed, a pay of theirs was listed or sent, they saved a way to be paid, or
 * they have a share in someone else's studio. Then a text alone never opens it to a number's new owner. The money feature is above this one
 * and loads it, so its rows are asked for here, and all at once: someone with none of them costs no more than before there were any.
 */
export async function hasMoney(db: AccountDatabase, userId: string) {
  const any = { some: {} };
  return (
    !!(await db.billingCustomer.findUnique({ where: { userId }, select: { id: true } })) ||
    (await db.user.count({
      where: {
        id: userId,
        OR: [
          { journalLines: any },
          { moneyIn: any },
          { studioLines: any },
          { moneyHoldParts: any },
          { payouts: any },
          { payoutWays: any },
          { splitShares: { some: { version: { studioUserId: { not: userId } } } } },
        ],
      },
    })) > 0
  );
}

/** Everyone these people are when nobody may judge their own case: each of them, and every studio whose team they are on, one on hold included. */
export async function selvesOfAll(
  userIds: readonly string[],
  db: Pick<AccountDatabase, "studioMember"> = prisma(),
): Promise<Map<string, readonly string[]>> {
  const teams = await db.studioMember.findMany({
    where: { userId: { in: [...userIds] } },
    select: { userId: true, studioId: true },
  });
  return new Map(
    userIds.map(id => [id, [id, ...teams.filter(({ userId }) => userId === id).map(({ studioId }) => studioId)]]),
  );
}
export const selvesOf = async (userId: string, db?: Pick<AccountDatabase, "studioMember">) =>
  (await selvesOfAll([userId], db)).get(userId)!;

/** The address of each of these people's photos, by id, or null where none shows. For a list that has only their names. */
export async function facesOf(
  userIds: readonly (string | null)[],
  clock = systemClock,
): Promise<(userId: string | null) => string | null> {
  const ids = [...new Set(userIds.filter(id => id !== null))];
  const people = ids.length
    ? await prisma().user.findMany({ where: { id: { in: ids } }, select: { id: true, ...FACE } })
    : [];
  const faces = new Map(people.map(person => [person.id, faceOf(person, clock)]));
  return userId => (userId === null ? null : (faces.get(userId) ?? null));
}

/** Everyone who speaks for a maker: the maker, and whoever is on the team when it is a studio. */
export const voicesOf = async (makerUserId: string, db: Pick<AccountDatabase, "studioMember"> = prisma()) => [
  makerUserId,
  ...(await db.studioMember.findMany({ where: { studioId: makerUserId }, select: { userId: true } })).map(
    ({ userId }) => userId,
  ),
];

/** Someone who lives where nobody sends or gets a private message. */
export const livesQuiet = { countryCode: { in: [...NO_MESSAGES] } };
/** Whether somebody on this studio's team lives there, so nobody on it sends another a note. */
export const quietTeam = async (studioId: string) =>
  (await prisma().studioMember.count({ where: { studioId, user: livesQuiet } })) > 0;
/**
 * Whether nobody can join with this number or address, because an account has it or because it was banned. Nothing says which, so a ban
 * is never given away.
 */
export async function isTaken(db: AccountDatabase, name: string, key: Uint8Array) {
  // Always both, so that how long it takes says nothing either.
  const found = await Promise.all([
    db.user.count({ where: signsInAs(name) }),
    db.bannedPhone.count({ where: { phoneHash: bannedHash(name, key) } }),
  ]);
  return found.some(count => count > 0);
}

/** The account that signs in with this number or address. */
export function accountBy(db: AccountDatabase, name: string) {
  return db.user.findFirst({
    where: signsInAs(name),
    select: { id: true, ...waysIn, paperEmail: true, language: true },
  });
}

/** Who a session belongs to, with every other session of theirs, so a sign-in can be told from one they make every day. */
export function whoSignedIn(db: AccountDatabase, id: string, sessionId: string) {
  return db.user.findUnique({
    where: { id },
    select: {
      ...waysIn,
      paperEmail: true,
      language: true,
      createdAt: true,
      accounts: { where: { providerId: "credential" }, select: { updatedAt: true } },
      sessions: { where: { id: { not: sessionId } }, select: { userAgent: true } },
    },
  });
}

export function recordBirthday(db: AccountDatabase, id: string, adultOn: Date) {
  return db.user.updateMany({ where: { id, adultOn: null }, data: { adultOn } });
}

export function birthdayOf(db: AccountDatabase, id: string) {
  return db.user.findUnique({ where: { id }, select: { adultOn: true, countryCode: true, regionCode: true } });
}

/**
 * The newest moment the person is known to have held the number: their latest session, or the last time a code proved
 * it. An account with neither is as old as the account itself. Someone who can also sign in with an email may have done
 * just that, long after the number went to a stranger, so none of their sessions count.
 */
export async function heldSince(db: AccountDatabase, user: { id: string }): Promise<Date> {
  const [session, row] = await Promise.all([
    db.session.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    db.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { phoneConfirmedAt: true, createdAt: true, emailVerified: true },
    }),
  ]);
  const known = [row.emailVerified ? null : session?.createdAt, row.phoneConfirmedAt].filter(
    (date): date is Date => date != null,
  );
  if (known.length === 0) return row.createdAt;
  return new Date(Math.max(...known.map(date => date.getTime())));
}

/** Whether a parent's yes holds for this person now. */
export async function holdsYes(db: AccountDatabase, teenUserId: string): Promise<boolean> {
  return (await db.parentAsk.count({ where: { teenUserId, answer: "yes", revokedAt: null } })) > 0;
}

export async function staffRolesOf(userId: string, db = prisma()) {
  const rows = await db.staffAssignment.findMany({ where: { userId }, select: { role: true } });
  return rows.map(row => row.role);
}
