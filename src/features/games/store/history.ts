// A maker's history: writing it down (history.ts), and reading it (history-read.ts).
import { keepsHistory, prisma } from "../../../lib/server/db.ts";
import { Prisma as values } from "../../../lib/server/generated/prisma/browser.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import type { ChangeKind } from "../history-rows.ts";
import { type Line, linesOfGame, linesOfThings, same, type Thing, type ThingKind } from "../history.ts";
import type { Hand, MakerGame } from "../ports.ts";

type Db = Pick<Prisma.TransactionClient, "gameChange">;
type Whose = Pick<MakerGame, "id" | "makerUserId">;
const jsonOf = (value: unknown) => (value === undefined || value === null ? values.DbNull : value);

/** Writes these lines down, by whoever acts now: `hand`, or the maker with a game of their own. */
export async function noteLines(
  db: Db,
  { id: gameId, makerUserId }: Whose,
  hand: Hand | undefined,
  lines: readonly Line[],
  at: Date,
) {
  if (!keepsHistory()) return;
  const who = { byId: hand?.personId ?? makerUserId, helper: hand?.helper ?? null };
  for (const {
    what,
    subjectId = null,
    subject = null,
    before,
    after,
    wasOut = false,
    out = false,
    undoesId,
  } of lines) {
    const last =
      out || undoesId
        ? null
        : await db.gameChange.findFirst({
            where: { gameId, what, subjectId, undoneAt: null },
            orderBy: { id: "desc" },
          });
    if (
      last &&
      !last.outAt &&
      !last.okById &&
      !last.isUndo &&
      last.byId === who.byId &&
      last.helper === who.helper &&
      same(last.after, before)
    ) {
      // Changed back before anybody had it, it is no change any more.
      if (before !== undefined && same(last.before, after)) await db.gameChange.delete({ where: { id: last.id } });
      else await db.gameChange.update({ where: { id: last.id }, data: { after: jsonOf(after), subject, at } });
    } else
      await db.gameChange.create({
        data: {
          gameId,
          what,
          subjectId,
          subject,
          before: jsonOf(before),
          after: jsonOf(after),
          at,
          wasOut,
          outAt: out ? at : null,
          undoesId,
          isUndo: undoesId !== undefined,
          ...who,
        },
      });
  }
}

/** What makes two lines about the same thing: an extra's place in the store stands apart from what it says. */
const aboutLine = (row: { gameId: string; what: string; subjectId: string | null; after: unknown }) =>
  [row.gameId, row.what, row.subjectId, !!row.after && typeof row.after === "object" && "off" in row.after].join();
/**
 * The lines that say what waits in these now. One that somebody wrote over goes nowhere, so nobody said yes to it and nobody checked it. It has
 * its turn again when the line over it is undone, as an undo then says the same.
 */
async function waitingNow(db: Db, gameId: string, which: Prisma.GameChangeWhereInput) {
  const newest = new Map<string, { outAt: Date | null; after: unknown }>(),
    ids: number[] = [];
  for (const line of await db.gameChange.findMany({
    where: { AND: [{ gameId, undoneAt: null }, which] },
    orderBy: { id: "desc" },
    select: { id: true, gameId: true, what: true, subjectId: true, after: true, outAt: true },
  })) {
    const last = newest.get(aboutLine(line)) ?? line;
    newest.set(aboutLine(line), last);
    if (!last.outAt && !line.outAt && same(line.after, last.after)) ids.push(line.id);
  }
  return ids;
}
/** What waited in these was taken back, by whoever. It says so, and there is nothing in it to undo any more. */
export async function noteTakenBack(db: Db, gameId: string, which: Prisma.GameChangeWhereInput, undoneAt: Date) {
  if (!keepsHistory()) return;
  // What was written over before the last that players got was over by then.
  const got = new Set<string>(),
    over: { id: number; isUndo: boolean; undoesId: number | null }[] = [];
  for (const line of await db.gameChange.findMany({
    where: { AND: [{ gameId }, which] },
    orderBy: { id: "desc" },
    select: {
      id: true,
      gameId: true,
      what: true,
      subjectId: true,
      after: true,
      outAt: true,
      undoneAt: true,
      isUndo: true,
      undoesId: true,
    },
  })) {
    if (line.outAt) got.add(aboutLine(line));
    else if (!line.undoneAt && !got.has(aboutLine(line))) over.push(line);
  }
  const undos = over.filter(({ isUndo }) => isUndo),
    kept = undos.flatMap(({ undoesId }) => undoesId ?? []);
  await db.gameChange.deleteMany({ where: { id: { in: undos.map(({ id }) => id) } } });
  await db.gameChange.updateMany({
    where: { id: { in: over.filter(({ isUndo }) => !isUndo).map(({ id }) => id) } },
    data: { undoneAt },
  });
  // Players go on having what such an undo was to take away, so it can be undone again.
  await db.gameChange.updateMany({ where: { id: { in: kept }, outAt: { not: null } }, data: { undoneAt: null } });
}
/** An extra and an achievement are checked by themselves. All else goes out with its game. */
export const ITSELF: ChangeKind[] = ["extra", "achievement"];
const inIt = (subjectId?: string): Prisma.GameChangeWhereInput =>
  subjectId ? { subjectId } : { what: { notIn: ITSELF } };
/** Players got what waited: all of a game, or one extra or achievement. A person let it in. */
export async function noteOut(db: Db, gameId: string, outAt: Date, subjectId?: string) {
  if (keepsHistory())
    await db.gameChange.updateMany({
      where: { id: { in: await waitingNow(db, gameId, inIt(subjectId)) } },
      data: { outAt, checked: true },
    });
}
/** Someone sends what waits for a check, so they said yes to it, and nothing is written over it from here on. */
export async function noteYes(db: Db, { id: gameId, makerUserId }: Whose, hand: Hand | undefined, subjectId?: string) {
  if (keepsHistory())
    await db.gameChange.updateMany({
      where: { okById: null, id: { in: await waitingNow(db, gameId, inIt(subjectId)) } },
      data: { okById: hand?.personId ?? makerUserId },
    });
}
/** Writes down what differs in a game after one thing was done to it. */
export async function noteGame(
  db: Db,
  was: MakerGame,
  now: MakerGame,
  hand: Hand | undefined,
  at: Date,
  how?: Parameters<typeof linesOfGame>[2],
) {
  if (!keepsHistory()) return;
  const { lines, back } = linesOfGame(was, now, how);
  if (back.length) await noteTakenBack(db, was.id, { what: { in: back } }, at);
  await noteLines(db, was, hand, lines, at);
}
/** The same for a game's updates, extras or achievements. */
export async function noteThings(
  db: Db,
  game: Whose,
  hand: Hand | undefined,
  what: ThingKind,
  was: readonly Thing[],
  now: readonly Thing[],
  at: Date,
  undoesId?: number,
) {
  if (!keepsHistory()) return;
  const { lines, back } = linesOfThings(what, was, now, undoesId);
  if (back.length) await noteTakenBack(db, game.id, { what, subjectId: { in: back } }, at);
  await noteLines(db, game, hand, lines, at);
}
export const undoSelect = {
  id: true,
  what: true,
  subjectId: true,
  before: true,
  after: true,
  wasOut: true,
  outAt: true,
  undoneAt: true,
  isUndo: true,
} as const;

// Reading it (history-read.ts).

const lineBy = {
  select: { id: true, name: true, adultOn: true, makerPage: { select: { name: true, photoKey: true, listed: true } } },
} as const;
const lineChange = {
  what: true,
  subject: true,
  subjectId: true,
  before: true,
  after: true,
  helper: true,
  by: lineBy,
} as const;
const lineSelect = {
  id: true,
  at: true,
  gameId: true,
  wasOut: true,
  outAt: true,
  checked: true,
  undoneAt: true,
  isUndo: true,
  okBy: lineBy,
  ...lineChange,
  undoes: { select: lineChange },
  game: { select: { slug: true, name: true, state: true } },
} as const;

/** One page of a maker's history as it is kept, the newest first, which of its lines are the newest about their thing, and who joined in between. */
export async function historyRows(
  makerId: string,
  most: number,
  { game, before, undoes }: { game?: string; before?: number; undoes: boolean },
) {
  const db = prisma(),
    where = { game: { makerUserId: makerId, slug: game } },
    byTime = [{ at: "desc" as const }, { id: "desc" as const }];
  const from =
    before === undefined
      ? null
      : await db.gameChange.findFirst({ where: { ...where, id: before }, select: { id: true, at: true } });
  if (before !== undefined && !from)
    return { rows: [], joined: [], more: null, newest: new Set<number>(), last: new Set<number>() };
  const older = from && { OR: [{ at: { lt: from.at } }, { at: from.at, id: { lt: from.id } }] };
  const found = await db.gameChange.findMany({
    where: { AND: [where, older ?? {}] },
    orderBy: byTime,
    take: most + 1,
    select: lineSelect,
  });
  const rows = found.slice(0, most),
    more = found.length > rows.length ? rows.at(-1)!.id : null;
  // Only the newest line about one thing can be undone, and only the last one, an undo too, says what waits.
  const newest = new Map<string, number>(),
    last = new Map<string, number>(),
    ids = [...new Set(rows.map(row => row.gameId))];
  if (ids.length)
    for (const row of await db.gameChange.findMany({
      where: { gameId: { in: ids }, id: { gte: Math.min(...rows.map(row => row.id)) }, undoneAt: null },
      orderBy: { id: "asc" },
      select: { id: true, gameId: true, what: true, subjectId: true, after: true, isUndo: true },
    })) {
      last.set(aboutLine(row), row.id);
      if (undoes && !row.isUndo) newest.set(aboutLine(row), row.id);
    }
  const joined = game
    ? []
    : await db.studioMember.findMany({
        where: {
          studioId: makerId,
          joinedAt: { ...(from && { lt: from.at }), ...(more !== null && { gte: rows.at(-1)!.at }) },
        },
        orderBy: { joinedAt: "desc" },
        select: { joinedAt: true, role: true, edits: true, user: lineBy, studio: { select: { startedAt: true } } },
      });
  return { rows, joined, more, newest: new Set(newest.values()), last: new Set(last.values()) };
}

/** Every line older than this many days goes. */
export async function sweepHistory(now: Date, days: number) {
  await prisma().gameChange.deleteMany({ where: { at: { lt: new Date(+now - days * 86_400_000) } } });
}

/** Which game a line of this maker's history is about, and what of it. */
export async function lineIn(makerId: string, id: number) {
  const row = await prisma().gameChange.findFirst({
    where: { id, game: { makerUserId: makerId } },
    select: { id: true, what: true, game: { select: { slug: true } } },
  });
  return row && { id: row.id, what: row.what, slug: row.game.slug };
}
