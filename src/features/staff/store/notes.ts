import { systemClock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter, type RateLimitResult, type RateLimitRule } from "../../../lib/server/rate-limit.ts";
import { appendRecord, blot, type NewLine, type StaffJob } from "../../record/record.ts";
import { heldAt } from "../../accounts/accounts.ts";
import { premiumAccess } from "../../membership/membership.ts";
import { stillOnStaff, type Presser } from "./access.ts";
import type { AccountView, GameFound, GameState, Note, PersonFound, ReportKind } from "../rooms/find.browser.ts";

// What Look up and the account page read and write. A phone number is compared by `findByPhone` and answered by
// `underWhy`, which writes the why first. Nothing else here reads one.

type Tx = Prisma.TransactionClient;
/** Who pressed. */
type By = { userId: string; job: StaffJob };

/** Looks for a member, opening one, and notes. */
const LOOKS: RateLimitRule = { max: 120, windowMs: 60_000 };
/** Personal details opened. */
const DETAILS: RateLimitRule = { max: 60, windowMs: 3_600_000 };
/** Looks for a whole phone number. Few, because each one says whether somebody has it, and the last digits are quick to guess. */
const PHONES: RateLimitRule = { max: 30, windowMs: 3_600_000 };
const MOST = 20;
/** The page says so when an account has more. */
const MOST_NOTES = 100;
/** Owns the games of makers who left. It is nobody's account. */
const CUSTODIAN = "ruken-custodian";

const existing = { status: { not: "deleted" as const }, NOT: { id: CUSTODIAN } };

/** Writes what this person did to an account, in the transaction that does it. A look that found nobody has no account. */
const write = (
  tx: Tx,
  { userId, job }: By,
  subjectId: string | null,
  action: string,
  more: Pick<NewLine, "why" | "detail"> & Partial<Pick<NewLine, "room" | "doneAlone">> = {},
) => {
  const subject = subjectId ? { subjectKind: "account", subjectId } : {};
  return appendRecord(tx, {
    actor: "person",
    actorId: userId,
    job,
    at: new Date(systemClock.epochMs()),
    action,
    room: "find",
    ...subject,
    ...more,
  });
};

/** Counts one look against this person's minute, and one why against their hour. */
export const takeLook = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:look-up:" + userId, LOOKS);
export const takeWhy = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:details:" + userId, DETAILS);
/** The same for whose account played. It is no look at anyone's details, so it isn't counted as one. */
export const takeWhose = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:whose:" + userId, DETAILS);
/** Counts one phone number against this person's hour. */
export const takePhone = (userId: string): Promise<RateLimitResult> =>
  createRateLimiter(prisma(), systemClock).hit("api:staff:look-up-phone:" + userId, PHONES);

/**
 * What was typed, as two patterns: the start of an address, which is in small letters, and the start of a word in some
 * names. The names are joined by a new line, which nobody can type here, and made small once, because every row pays for it.
 */
function patterns(term: string) {
  const starts = term.replace(/[\\%_]/g, "\\$&") + "%";
  return { starts, inNames: "% " + starts };
}

/** Reports nobody has decided yet about these accounts, their games and what they wrote. It never reads who reported. */
export async function reportsAbout(ids: string[]): Promise<{ userId: string; kind: ReportKind; count: number }[]> {
  return prisma().$queryRaw`
    SELECT "userId", kind, count(*)::int AS count FROM (
      SELECT "pageUserId" AS "userId", 'page' AS kind FROM "PageReport" WHERE "pageUserId" = ANY(${ids})
      UNION ALL SELECT g."makerUserId", 'game' FROM "GameReport" r JOIN "Game" g ON g.id = r."gameId" WHERE g."makerUserId" = ANY(${ids})
      UNION ALL SELECT p."userId", 'review' FROM "ReviewReport" r JOIN "PlayerReview" p ON p.id = r."reviewId"
        WHERE NOT r."onAnswer" AND p."userId" = ANY(${ids})
      UNION ALL SELECT a."userId", 'answer' FROM "ReviewReport" r JOIN "ReviewAnswer" a ON a."reviewId" = r."reviewId"
        WHERE r."onAnswer" AND a."userId" = ANY(${ids})
      UNION ALL SELECT t."userId", 'talk' FROM "TalkReport" r JOIN "Talk" t ON t.id = r."talkId" WHERE t."userId" = ANY(${ids})
      UNION ALL SELECT y."userId", 'reply' FROM "TalkReport" r JOIN "TalkReply" y ON y.id = r."replyId" WHERE y."userId" = ANY(${ids})
      UNION ALL SELECT m."userId", CASE WHEN m."fromMaker" THEN 'maker' ELSE 'player' END
        FROM "HelpReport" r JOIN "HelpMessage" m ON m.id = r."messageId" WHERE m."userId" = ANY(${ids})
    ) about GROUP BY "userId", kind ORDER BY kind`;
}

/** These accounts as a list shows them, in the order they were asked for. */
async function peopleOf(ids: string[]): Promise<PersonFound[]> {
  if (!ids.length) return [];
  const at = new Date(systemClock.epochMs());
  const rows = await prisma().user.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      status: true,
      createdAt: true,
      makerPage: { select: { handle: true } },
      staffMember: { select: { endedAt: true } },
      staffAssignments: { select: { id: true }, take: 1 },
      holds: { where: heldAt(at), select: { kind: true } },
      games: { where: { state: { not: "thrown_away" } }, select: { id: true }, take: 1 },
    },
  });
  const reported = new Set((await reportsAbout(ids)).map(({ userId }) => userId));
  // Someone with a role from before the staff pages is on staff before they set up. After that their job decides.
  const onStaff = ({ staffMember, staffAssignments }: (typeof rows)[number]) =>
    staffMember ? !staffMember.endedAt : staffAssignments.length > 0;
  const people = new Map(
    rows.map(row => [
      row.id,
      {
        id: row.id,
        name: row.name,
        handle: row.makerPage?.handle ?? null,
        since: row.createdAt.toISOString(),
        reported: reported.has(row.id),
        // Nobody can decide about an account that is going, suspended or not, so that comes first, as it does in `lockStanding`.
        state:
          row.status === "pending_deletion"
            ? "leaving"
            : row.holds.some(({ kind }) => kind === "for_good")
              ? "gone"
              : row.holds.length
                ? "paused"
                : onStaff(row)
                  ? "staff"
                  : row.games.length
                    ? "maker"
                    : "member",
      } satisfies PersonFound,
    ]),
  );
  return ids.flatMap(id => people.get(id) ?? []);
}

/**
 * Members and games whose address, or a word of whose name, starts with what was typed in small letters. Null for someone taken
 * off staff while they typed.
 */
export async function findByWords(
  term: string,
  by: Presser,
): Promise<{ people: PersonFound[]; games: GameFound[] } | null> {
  if (!(await stillOnStaff(prisma(), by))) return null;
  const { starts, inNames } = patterns(term);
  const people = await prisma().$queryRaw<{ id: string }[]>`
    SELECT u.id FROM "User" u LEFT JOIN "MakerPage" p ON p."userId" = u.id
    WHERE u.status <> 'deleted' AND u.id <> ${CUSTODIAN}
      AND (p.handle LIKE ${starts} OR lower(' ' || u.name || E'\n ' || coalesce(p.name, '')) LIKE ${inNames})
    ORDER BY (p.handle = ${term}) IS TRUE DESC, (lower(u.name) = ${term}) DESC, lower(u.name), u.id LIMIT ${MOST}`;
  const games = await prisma().$queryRaw<GameFound[]>`
    SELECT g.id, g.name, CASE WHEN m.id = ${CUSTODIAN} THEN 'Ruken' ELSE coalesce(p.name, m.name) END AS maker,
      nullif(m.id, ${CUSTODIAN}) AS "makerId"
    FROM "Game" g JOIN "User" m ON m.id = g."makerUserId" LEFT JOIN "MakerPage" p ON p."userId" = m.id
    WHERE g.state <> 'thrown_away' AND (g.slug LIKE ${starts} OR lower(' ' || g.name) LIKE ${inNames})
    ORDER BY (g.slug = ${term}) DESC, lower(g.name), g.id LIMIT ${MOST}`;
  return { people: await peopleOf(people.map(({ id }) => id)), games };
}

/**
 * The account with this whole number, or nobody. Either way it is a look, so its line is written with the read. A miss
 * names nobody, and no line says what was typed. The query is the same for every number, so a part of one and a whole one
 * nobody has cannot be told apart. Null for someone taken off staff meanwhile.
 */
export async function findByPhone(
  number: string,
  by: Presser,
): Promise<{ people: PersonFound[]; games: GameFound[] } | null> {
  const id = await prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, by))) return null;
    const found = await tx.user.findUnique({ where: { phoneNumber: number, ...existing }, select: { id: true } });
    await write(tx, by, found?.id ?? null, found ? "account.open" : "account.miss", { detail: { by: "phone" } });
    return found?.id ?? "";
  });
  return id === null ? null : { people: await peopleOf(id ? [id] : []), games: [] };
}

/** Opens an account and writes that it was opened, or null when there is none. */
export async function openAccount(id: string, by: By) {
  const row = await prisma().$transaction(async tx => {
    const found = await tx.user.findUnique({
      where: { id, status: existing.status, NOT: existing.NOT },
      select: {
        premiumMembership: { select: { state: true, currentPeriodEnd: true, isBetaFree: true, pastDueSince: true } },
        makerPage: { select: { listed: true } },
        pageTakedowns: { where: { liftedAt: null }, select: { id: true }, take: 1 },
        games: {
          where: { state: { not: "thrown_away" } },
          orderBy: { createdAt: "desc" },
          select: { id: true, slug: true, name: true, state: true },
        },
      },
    });
    if (found) await write(tx, by, id, "account.open");
    return found;
  });
  const [person] = row ? await peopleOf([id]) : [];
  if (!row || !person) return null;
  const { makerPage, pageTakedowns, games, premiumMembership } = row;
  const page: AccountView["page"] = pageTakedowns.length ? "down" : makerPage && (makerPage.listed ? "up" : "off");
  return {
    ...person,
    page,
    member: premiumAccess(premiumMembership, systemClock.epochMs()),
    games: games.map(game => ({ ...game, state: game.state as GameState })),
    reports: (await reportsAbout([id])).map(({ kind, count }) => ({ kind, count })),
    ...(await notesOn(id)),
  };
}

/**
 * Writes why this person is about to see an account's personal details, then lets `read` read them in the same transaction.
 * A line that cannot be written stops the read. Null when there is no account, or this person was taken off staff meanwhile.
 */
export const underWhy = <T>(
  id: string,
  by: Presser,
  why: Pick<NewLine, "why" | "detail">,
  read: (tx: Tx, phone: string | null, email: string | null) => Promise<T>,
) =>
  prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, by)) || !(await tx.user.count({ where: { AND: [{ id }, existing] } }))) return null;
    await write(tx, by, id, "account.details", why);
    const { phoneNumber, email, emailVerified } = await tx.user.findUniqueOrThrow({
      where: { id },
      select: { phoneNumber: true, email: true, emailVerified: true },
    });
    // An address nobody proved is a stand-in, and says nothing about them.
    return read(tx, phoneNumber, emailVerified ? email : null);
  });

/** Writes why this person is about to see whose account it is, then reads the name in the same transaction. Null as for `underWhy`. */
export const nameUnder = (id: string, by: Presser, why: Pick<NewLine, "why" | "detail" | "room" | "doneAlone">) =>
  prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, by)) || !(await tx.user.count({ where: { AND: [{ id }, existing] } }))) return null;
    await write(tx, by, id, "account.whose", why);
    return (await tx.user.findUniqueOrThrow({ where: { id }, select: { name: true } })).name;
  });

/** The newest notes on one account, and whether there are older ones. */
async function notesOn(id: string): Promise<{ notes: Note[]; olderNotes: boolean }> {
  const notes = await prisma().staffNote.findMany({
    where: { subjectKind: "account", subjectId: id },
    orderBy: [{ at: "desc" }, { id: "desc" }],
    take: MOST_NOTES + 1,
  });
  const people = await prisma().user.findMany({
    where: { id: { in: [...new Set(notes.map(({ byId }) => byId))] }, status: existing.status },
    select: { id: true, name: true },
  });
  const names = new Map(people.map(({ id, name }) => [id, name]));
  return {
    olderNotes: notes.length > MOST_NOTES,
    notes: notes
      .slice(0, MOST_NOTES)
      .map(({ id, words, byId, at }) => ({ id, words, by: names.get(byId) ?? null, at: at.toISOString() })),
  };
}

/**
 * Keeps a note and its line. Everyone on staff reads a note and it outlives the account, so an email address, a phone number
 * or a birthday in it is blotted out first. `id` is the press's own key, so the same press sent twice is one note. Answers
 * the note as it was kept, 404 for no account or for someone taken off staff meanwhile, and 409 for a key that already keeps another note.
 */
export const keepNote = (id: string, about: string, words: string, by: Presser) =>
  prisma().$transaction(async tx => {
    if (!(await stillOnStaff(tx, by)) || !(await tx.user.count({ where: { AND: [{ id: about }, existing] } })))
      return 404;
    const note = { id, subjectKind: "account", subjectId: about, byId: by.userId },
      at = new Date(systemClock.epochMs());
    const { count } = await tx.staffNote.createMany({
      data: { ...note, at, words: blot(words, at) },
      skipDuplicates: true,
    });
    if (count) await write(tx, by, about, "account.note");
    const kept = await tx.staffNote.findFirst({ where: note, select: { words: true, at: true } });
    return kept?.words === blot(words, kept?.at ?? at) ? { words: kept.words, at: kept.at.toISOString() } : 409;
  });
