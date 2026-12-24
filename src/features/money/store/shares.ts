import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { heldAt, isAdultOn } from "../../accounts/accounts.ts";
import { monthOf, toMonth, type Day, type Month } from "../calendar.ts";
import {
  bySize, heard, SHARE_CHANGES, typedHandle, type AskedSharer, type AskProblem, type FormShare, type PublicSplit, type ShareAskNow, type ShareAskView, type ShareReply, type SharesOnMoney, type StudioShares, type WantedShare,
} from "../shares.ts";
import { allAgreed, askFor, MOST_PEOPLE, sharesFor, splitStarts, type Share } from "../split.ts";
import { inLedger } from "./ledger.ts";

// Who shares a studio's money: the ask, its answers, and the split the last yes makes. No answer from here holds an amount.
//
// Asking holds the ledger's lock, as a purge does, so an ask never names someone whose purge is running. An answer holds the ask's
// row and not the ledger's lock. So whoever ends an ask for another reason, as a purge does, locks that row before its parts.

type Reads = Prisma.TransactionClient;
const CUSTODIAN = "ruken-custodian";

/** Whether this person may press once more this hour. Asked before the press's own transaction. */
export const takeShareChange = async (userId: string, clock: Clock = systemClock) =>
  (await createRateLimiter(prisma(), clock).hit("api:money:shares:" + userId, SHARE_CHANGES)).allowed;

/** Someone's last day in a split, once they are leaving or gone. */
const leaving = { status: true, moneyLeaving: { select: { lastDay: true } },
  deletionRequests: { where: { purgedAt: { not: null } }, orderBy: { purgedAt: "desc" }, take: 1, select: { purgedAt: true } } } satisfies Prisma.UserSelect;
function lastDayOf({ status, moneyLeaving, deletionRequests: [purge] }: Prisma.UserGetPayload<{ select: typeof leaving }>) {
  if (moneyLeaving) return moneyLeaving.lastDay.toISOString().slice(0, 10);
  // Nobody was owed anything, so nothing kept their last day but the purge.
  return status === "deleted" ? chicagoDayOf(purge?.purgedAt?.getTime() ?? 0) : null;
}

/**
 * Who shares each studio's money in any month. `before` leaves out the splits agreed from that moment on, which is what a split took
 * the place of. A month that is being closed reads it in its own transaction. `leaves` is whoever would leave on a day that isn't
 * written down yet.
 */
export async function splitsOf(makers: readonly string[], db: Reads = prisma(), leaves: readonly { userId: string; lastDay: Day }[] = []): Promise<(makerUserId: string, month: Month, before?: Date) => Share[]> {
  const versions = await db.splitVersion.findMany({ where: { studioUserId: { in: [...makers] } }, select: {
    id: true, studioUserId: true, fromPeriod: true, at: true, shares: { select: { userId: true, percent: true, user: { select: leaving } } },
  } });
  const left = [...leaves, ...versions.flatMap(({ shares }) => shares).flatMap(({ userId, user }) => {
    const lastDay = lastDayOf(user);
    return lastDay ? [{ userId, lastDay }] : [];
  })];
  return (makerUserId, month, before) => sharesFor(makerUserId, month, versions.filter(({ studioUserId, at }) => studioUserId === makerUserId && (!before || at < before))
    .map(({ id, fromPeriod, at, shares }) => ({ id, from: toMonth(fromPeriod), at, shares })), left);
}

/**
 * Asks everyone in the old shares or the new. The maker's own yes is given by asking. Someone new is found by their Ruken address,
 * and can be anyone with a page who is here, not on hold, and hasn't blocked the maker. `instead` is the open ask that the maker
 * changes: it is taken back once nothing is wrong with the new one, so there is never a moment with neither.
 */
export function askForShares(makerUserId: string, wanted: readonly WantedShare[], clock: Clock = systemClock, instead: string | null = null): Promise<{ asked: string } | { problem: AskProblem }> {
  if (wanted.length > MOST_PEOPLE) return Promise.resolve({ problem: "too-many" });
  const lines = wanted.map(({ handle, percent }) => ({ handle: handle === null ? null : typedHandle(handle), percent }));
  return inLedger(async tx => {
    // After the wait for the lock, so the month is the one the ask is written in.
    const now = new Date(clock.epochMs());
    if (!await tx.user.count({ where: { id: makerUserId, status: "active", games: makes } })) return { problem: "missing" };
    // An answer holds this row, so whatever it makes of the ask is there to read once the lock is ours.
    await tx.$queryRaw`SELECT id FROM "ShareAsk" WHERE "studioUserId" = ${makerUserId} AND state = 'open' FOR UPDATE`;
    const open = await tx.shareAsk.findFirst({ where: { studioUserId: makerUserId, state: "open" }, select: { id: true } });
    if ((open?.id ?? null) !== instead) return { problem: "open" };
    const old = (await splitsOf([makerUserId], tx))(makerUserId, splitStarts(now.getTime()));
    const pages = await tx.makerPage.findMany({ select: { handle: true, userId: true }, where: {
      handle: { in: lines.flatMap(({ handle }) => handle === null ? [] : [handle]) },
      OR: [{ userId: { in: [makerUserId, ...old.map(({ userId }) => userId)] } }, { listed: true, userId: { not: CUSTODIAN },
        user: { status: "active", holds: { none: heldAt(now) }, limitsGiven: { none: { otherId: makerUserId, kind: "block" } } } }],
    } });
    const byHandle = new Map(pages.map(({ handle, userId }) => [handle, userId]));
    const next = lines.flatMap(({ handle, percent }) => {
      const userId = handle === null ? makerUserId : byHandle.get(handle);
      return userId ? [{ userId, percent }] : [];
    });
    if (next.length < lines.length) return { problem: "person" };
    const change = askFor(makerUserId, old, next);
    if ("problem" in change) return change;
    if (instead) await takeBack(tx, instead, now);
    const { id } = await tx.shareAsk.create({ select: { id: true }, data: { studioUserId: makerUserId, askedAt: now,
      parts: { create: change.parts.map(({ userId, percent, answer }) => ({ userId, percent, answer, answeredAt: answer && now })) } } });
    return { asked: id };
  });
}

/** Ends an ask whose row is held. What was asked of whom is gone with it. */
async function takeBack(tx: Reads, id: string, endedAt: Date) {
  await tx.sharePart.deleteMany({ where: { askId: id } });
  await tx.shareAsk.update({ where: { id }, data: { state: "taken_back", endedAt } });
}

/**
 * What someone in an ask presses. Two presses take turns on the ask's row, so the last yes is always seen as the last. `seen` is what
 * the asker saw everyone say: asking again wipes every answer, so it doesn't wipe one that they never saw.
 */
export async function answerShares(askId: string, userId: string, reply: ShareReply, clock: Clock = systemClock, seen?: readonly AskedSharer["says"][]): Promise<ShareAskNow> {
  // A stranger never waits for the row, or makes anyone else wait.
  if (!await prisma().shareAsk.count({ where: { id: askId, OR: [{ studioUserId: userId }, { parts: { some: { userId } } }] } })) return "missing";
  return prisma().$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "ShareAsk" WHERE id = ${askId} FOR UPDATE`;
    // Read after the wait, and so is the clock: a press that waited past the month's end counts from the month after.
    const now = new Date(clock.epochMs());
    const { studioUserId, state, parts } = await tx.shareAsk.findUniqueOrThrow({ where: { id: askId }, select: {
      studioUserId: true, state: true, parts: { select: { userId: true, percent: true, answer: true } } } });
    // The same press twice is one press. Any other comes too late.
    if (state !== "open") return state === "agreed" && reply === "yes" || state === "taken_back" && reply === "take_back" ? state : "over";

    if (reply === "again" || reply === "take_back") {
      if (userId !== studioUserId) return "missing";
      if (reply === "take_back") {
        await takeBack(tx, askId, now);
        return "taken_back";
      }
      if (seen && seen.join() !== parts.toSorted(bySize).map(({ answer }) => heard(answer, true)).join()) return "changed";
      await tx.sharePart.updateMany({ where: { askId, userId: { not: userId } }, data: { answer: null, answeredAt: null } });
      await tx.sharePart.updateMany({ where: { askId, userId }, data: { answer: "yes", answeredAt: now } });
      return "open";
    }

    const own = parts.find(part => part.userId === userId);
    // The asker said yes by asking. Instead of a no, they take the ask back.
    if (!own || reply === "no" && userId === studioUserId) return "missing";
    if (own.answer !== reply) await tx.sharePart.update({ where: { askId_userId: { askId, userId } }, data: { answer: reply, answeredAt: now } });
    if (!allAgreed(parts.map(part => part === own ? { answer: reply } : part))) return "open";
    await tx.splitVersion.create({ data: { studioUserId, askId, fromPeriod: splitStarts(now.getTime()), at: now,
      shares: { create: parts.filter(({ percent }) => percent > 0).map(part => ({ userId: part.userId, percent: part.percent })) } } });
    await tx.shareAsk.update({ where: { id: askId }, data: { state: "agreed", endedAt: now } });
    return "agreed";
  });
}

const named = { id: true, name: true, status: true, makerPage: { select: { name: true, handle: true } } } satisfies Prisma.UserSelect;
type Named = Prisma.UserGetPayload<{ select: typeof named }>;
/** A person's page name, and none for someone who left or whose account is closed. */
const nameOf = (person?: Named) => person?.status !== "active" ? null : person.makerPage?.name || person.name;
const peopleOf = async (ids: readonly string[]) =>
  new Map((await prisma().user.findMany({ where: { id: { in: [...ids] } }, select: named })).map(person => [person.id, person]));
/** What a screen that shows all of these people calls each of them. Two with one name are told apart by their Ruken address. */
function called(people: Iterable<Named>): Map<string, string | null> {
  const all = [...new Map([...people].map(person => [person.id, person])).values()], plain = (person: Named) => nameOf(person)?.trim().toLowerCase();
  const count = Map.groupBy(all, plain);
  return new Map(all.map(person => {
    const name = nameOf(person), handle = person.makerPage?.handle;
    return [person.id, name && handle && count.get(plain(person))!.length > 1 ? `${name} · @${handle}` : name];
  }));
}
/** The same of these people, by their ids. */
export const namesOf = async (ids: readonly string[]) => called((await peopleOf(ids)).values());

/** Whether there is such an ask at all. It tells nothing else, so it can be asked for someone who is signed out. */
export const isShareAsk = async (askId: string) => !!await prisma().shareAsk.count({ where: { id: askId } });

/** One ask, for its maker and everyone in it. Null for anyone else, as if there were none. */
export async function shareAskFor(askId: string, viewerId: string, clock: Clock = systemClock): Promise<ShareAskView | null> {
  const ask = await prisma().shareAsk.findFirst({ where: { id: askId, OR: [{ studioUserId: viewerId }, { parts: { some: { userId: viewerId } } }] }, select: {
    id: true, state: true, studioUserId: true, studio: { select: named }, split: { select: { fromPeriod: true, at: true } },
    parts: { select: { userId: true, percent: true, answer: true, user: { select: named } } },
  } });
  if (!ask) return null;
  const { studioUserId: maker, split } = ask, yours = maker === viewerId;
  const from = split ? toMonth(split.fromPeriod) : splitStarts(clock.epochMs());
  const had = new Map((await splitsOf([maker]))(maker, from, split?.at).map(({ userId, percent }) => [userId, percent]));
  const month = monthOf(clock.epochMs()), names = called([ask.studio, ...ask.parts.map(({ user }) => user)]);
  // Until the month a newer split starts in, these still count.
  const replaced = !!split && !!await prisma().splitVersion.count({ where: { studioUserId: maker, at: { gt: split.at }, fromPeriod: { lte: from > month ? from : month } } });
  return { id: ask.id, state: ask.state, asker: names.get(maker) ?? null, yours, replaced, from, people: ask.parts.toSorted(bySize).map(({ userId, percent, answer }) => ({
    name: names.get(userId) ?? null, you: userId === viewerId, asker: userId === maker, had: had.get(userId) ?? 0, percent, says: heard(answer, yours || userId === viewerId),
  })) };
}

const makes = { some: { state: { not: "thrown_away" } } } satisfies Prisma.GameListRelationFilter;
const partsOf = { orderBy: { userId: "asc" }, select: { userId: true, percent: true, answer: true } } satisfies Prisma.ShareAsk$partsArgs;
/** How long the maker's card says that their last ask is over. */
const SAID_FOR = 30 * 24 * 60 * 60_000;

/** Who shares a studio's money now and from next month on, and who its open ask waits for. Only for its maker and for those with a share now or then. */
export const studioShares = async (makerUserId: string, viewerId: string, clock: Clock = systemClock): Promise<StudioShares | null> => (await sharersOf(makerUserId, viewerId, clock))?.shares ?? null;
/** The same, and whose each line is. */
async function sharersOf(makerUserId: string, viewerId: string, clock: Clock): Promise<{ ids: string[]; shares: StudioShares } | null> {
  const db = prisma(), next = splitStarts(clock.epochMs()), yours = viewerId === makerUserId, splits = await splitsOf([makerUserId]);
  const [now, later] = [monthOf(clock.epochMs()), next].map(month => new Map(splits(makerUserId, month).map(({ userId, percent }) => [userId, percent]))) as [Map<string, number>, Map<string, number>];
  const ids = [...new Set([...now.keys(), ...later.keys()])], changes = ids.some(id => now.get(id) !== later.get(id));
  if (!yours && !ids.includes(viewerId)) return null;
  // An ask that ended because someone in it closed their account ends like one that was taken back, so the maker is told of both.
  const last = await db.shareAsk.findFirst({ where: yours ? { studioUserId: makerUserId } : { studioUserId: makerUserId, state: "open", parts: { some: { userId: viewerId } } },
    orderBy: [{ askedAt: "desc" }, { state: "asc" }], select: { id: true, state: true, endedAt: true, parts: partsOf } });
  const ask = last?.state === "open" ? last : null, waits = ask?.parts.filter(({ answer }) => answer !== "yes").map(({ userId }) => userId) ?? [];
  const names = called((await peopleOf([...ids, ...waits])).values()), lines = ids.map(userId => ({ userId, percent: (changes ? later : now).get(userId) ?? 0 })).sort(bySize).map(({ userId }) => userId);
  return { ids: lines, shares: {
    people: lines.map(userId => ({ name: names.get(userId) ?? null, you: userId === viewerId, percent: now.get(userId) ?? 0, next: later.get(userId) ?? 0 })),
    from: changes ? next : null, ask: ask && { id: ask.id, waitsFor: waits.map(userId => names.get(userId) ?? null) },
    ended: last?.state === "taken_back" && !!last.endedAt && clock.epochMs() - last.endedAt.getTime() < SAID_FOR,
  } };
}

/** What the maker's form for new shares starts from: their open ask, or else the shares from next month on. Null for someone who makes no games. */
export async function shareForm(makerUserId: string, clock: Clock = systemClock): Promise<{ studio: string; lines: FormShare[]; instead: string | null } | null> {
  const db = prisma(), maker = await db.user.findFirst({ where: { id: makerUserId, status: "active", games: makes }, select: named });
  if (!maker) return null;
  const ask = await db.shareAsk.findFirst({ where: { studioUserId: makerUserId, state: "open" }, select: { id: true, parts: partsOf } }), splits = await splitsOf([makerUserId]);
  const had = new Map(splits(makerUserId, monthOf(clock.epochMs())).map(({ userId, percent }) => [userId, percent]));
  const shares = (ask?.parts.filter(({ percent }) => percent > 0) ?? splits(makerUserId, splitStarts(clock.epochMs()))).toSorted(bySize);
  const people = await peopleOf([makerUserId, ...shares.map(({ userId }) => userId)]), names = called(people.values());
  // Someone who left has no address to ask at, so they can't be in the next shares.
  const lines = shares.flatMap(({ userId, percent }): FormShare[] => {
    const name = names.get(userId), handle = userId === makerUserId ? null : people.get(userId)?.makerPage?.handle;
    return name && handle !== undefined ? [{ handle, name, had: had.get(userId) ?? 0, percent }] : [];
  });
  return { studio: names.get(makerUserId) ?? maker.name, lines, instead: ask?.id ?? null };
}

/** The other studios whose money someone shares, now or from next month on, and the open asks of others that name them. */
export async function sharedWith(userId: string, clock: Clock = systemClock) {
  const db = prisma(), next = splitStarts(clock.epochMs()), month = monthOf(clock.epochMs());
  const ever = await db.splitVersion.findMany({ where: { studioUserId: { not: userId }, shares: { some: { userId } } }, distinct: ["studioUserId"], select: { studioUserId: true } });
  const makers = ever.map(({ studioUserId }) => studioUserId), splits = await splitsOf(makers);
  const asks = await db.sharePart.findMany({ where: { userId, ask: { state: "open", studioUserId: { not: userId } } }, orderBy: { ask: { askedAt: "asc" } },
    select: { askId: true, answer: true, ask: { select: { studio: { select: named } } } } });
  const names = called(asks.map(({ ask }) => ask.studio));
  return {
    studios: makers.filter(maker => [month, next].some(at => splits(maker, at).some(share => share.userId === userId))),
    asks: asks.map(({ askId, answer, ask: { studio } }) => ({ id: askId, asker: names.get(studio.id) ?? null, answer })),
  };
}

/**
 * All that Money says about shares to one person. `open` is the gate: while it is shut no studio has a public page. `idsOf` says whose
 * each line of a studio is, by the studio's id. It is for the server, so no page is given it.
 */
export async function sharesOnMoney(userId: string, open: boolean, clock: Clock = systemClock): Promise<SharesOnMoney & { idsOf: Map<string, string[]> }> {
  const db = prisma(), { studios: shared, asks } = await sharedWith(userId, clock);
  const makers = await db.user.findMany({ where: { OR: [{ id: userId, games: makes }, { id: { in: shared } }] }, select: named });
  const out = open ? await db.user.findMany({ where: { ...hasSplitPage(clock), id: { in: makers.map(({ id }) => id) } }, select: { id: true } }) : [];
  const names = called(makers), first = (id: string) => id === userId ? 0 : 1, idsOf = new Map<string, string[]>();
  const studios = await Promise.all(makers.toSorted((a, b) => first(a.id) - first(b.id) || (a.id < b.id ? -1 : 1)).map(async ({ id, makerPage }) => {
    const seen = await sharersOf(id, userId, clock);
    if (seen) idsOf.set(id, seen.ids);
    return seen && { id, name: names.get(id) ?? null, yours: id === userId, page: makerPage && out.some(maker => maker.id === id) ? `/@${makerPage.handle}/money` : null, ...seen.shares };
  }));
  return { asks: asks.toSorted((a, b) => Number(!!a.answer) - Number(!!b.answer)), studios: studios.filter(studio => studio !== null), idsOf };
}

/** A maker with a game out, whose page is up. */
const hasSplitPage = (clock: Clock) => ({ status: "active", makerPage: { listed: true },
  games: { some: { state: "live", OR: [{ releasedAt: null }, { releasedAt: { lte: new Date(clock.epochMs()) } }] } } }) satisfies Prisma.UserWhereInput;

/**
 * A studio's shares as anyone may see them: percents and never an amount or an id. Null without a game out. A name is there only
 * for the maker, and for an adult whose page is up and who isn't blocked by the reader or blocking them. Whether the reader may see
 * the maker at all is for the profile's own rules to say first.
 */
export async function publicSplit(makerUserId: string, viewerId: string | null, clock: Clock = systemClock): Promise<PublicSplit | null> {
  const db = prisma(), now = new Date(clock.epochMs());
  const maker = await db.user.findFirst({ where: { ...hasSplitPage(clock), id: makerUserId }, select: named });
  if (!maker) return null;
  const shares = (await splitsOf([makerUserId]))(makerUserId, monthOf(now.getTime()));
  const open = await db.user.findMany({ where: { id: { in: shares.map(({ userId }) => userId) }, status: "active", makerPage: { listed: true }, holds: { none: heldAt(now) },
    ...(viewerId !== null && { limitsGiven: { none: { otherId: viewerId, kind: "block" } }, limitsReceived: { none: { userId: viewerId, kind: "block" } } }),
  }, select: { ...named, adultOn: true } });
  const names = called([maker, ...open.filter(({ adultOn }) => isAdultOn(adultOn, clock))]);
  return { studio: names.get(makerUserId) ?? maker.name, shares: shares.toSorted(bySize).map(({ userId, percent }) => ({ name: names.get(userId) ?? null, percent })) };
}
