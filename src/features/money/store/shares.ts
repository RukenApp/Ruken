import { chicagoDayOf, systemClock, type Clock } from "../../../lib/clock.ts";
import { prisma } from "../../../lib/server/db.ts";
import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
import { createRateLimiter } from "../../../lib/server/rate-limit.ts";
import { heldAt, isAdultOn } from "../../accounts/accounts.ts";
import { notApart } from "../../people/people.ts";
import { addDays, monthOf, startOf, toMonth, type Day, type Month } from "../calendar.ts";
import {
  bySize,
  FRESH_A_DAY,
  heard,
  SHARE_CHANGES,
  typedHandle,
  type AskAnswer,
  type AskedSharer,
  type FormShare,
  type PageSeen,
  type PublicSplit,
  type ShareAskNow,
  type ShareAskView,
  type ShareForm,
  type ShareReply,
  type SharesOnMoney,
  type StudioShares,
  type WantedShare,
} from "../shares.ts";
import { allAgreed, askFor, MOST_PEOPLE, sharesFor, splitStarts, type Share } from "../split.ts";
import { inLedger } from "./ledger.ts";

// Who shares a studio's money: the ask, its answers, and the split the last yes makes. No answer from here holds an amount.
//
// Asking holds the ledger's lock, as a purge does, so an ask never names someone whose purge is running. An answer holds the ask's
// row and not the ledger's lock. So whoever ends an ask for another reason, as a purge does, locks that row before its parts.
//
// An ask that was taken back keeps its parts for some days, and no reader may show them to anyone. They hold who said no and who was
// asked today, which is what keeps a maker from asking someone again and again.

type Reads = Prisma.TransactionClient;
const CUSTODIAN = "ruken-custodian";

/** Whether this person may press once more this hour. Asked before the press's own transaction. */
export const takeShareChange = async (userId: string, clock: Clock = systemClock) =>
  createRateLimiter(prisma(), clock).hit("api:money:shares:" + userId, SHARE_CHANGES);

/** How many whole days pass after a no before the same maker can ask that person again: none for someone who shares already, so one no doesn't hold everyone's shares still. About the pool for creators they pass for everyone. */
const QUIET_DAYS = 7;
/**
 * Deletes who was asked, and what they said, in asks that were taken back, as soon as it counts for nothing any more: a no after its
 * quiet days, and the rest after the day of the ask. Someone who shares now can lose that share, so their no is kept as long. Questions
 * about the pool for creators go by the same days.
 */
export async function forgetAsks(clock: Clock = systemClock): Promise<number> {
  const now = new Date(clock.epochMs()),
    today = chicagoDayOf(now.getTime()),
    old = { no: startOf(addDays(today, -QUIET_DAYS)), rest: startOf(today) },
    ended = { state: "taken_back" } as const;
  const { count } = await prisma().sharePart.deleteMany({
    where: {
      OR: [
        { answer: "no", answeredAt: { lt: old.no }, ask: ended },
        { OR: [{ answer: null }, { answer: "yes" }], ask: { ...ended, askedAt: { lt: old.rest } } },
      ],
    },
  });
  return count + (await forgetPoolAsks(now, old));
}
/**
 * The same for questions about the pool. One that is still open ends by itself when the day it was asked is 7 whole days past, whatever was
 * answered, so its end tells nobody that someone said no. A no is never older than its question, so an open one never holds a no that may
 * not be kept any longer. A later no keeps its own days after the end. All their rows are locked first and by their ids, as a purge does,
 * because deleting an answer locks its question too.
 */
const forgetPoolAsks = (now: Date, old: { no: Date; rest: Date }): Promise<number> =>
  prisma().$transaction(async tx => {
    const asks = await tx.$queryRaw<
      { id: string }[]
    >`SELECT a.id FROM "PoolAsk" a WHERE a.state = 'open' AND a."askedAt" < ${old.no} OR a.state = 'taken_back' AND EXISTS (SELECT 1 FROM "PoolAnswer" p
    WHERE p."askId" = a.id AND (p.answer = 'no' AND p."answeredAt" < ${old.no} OR p.answer IS DISTINCT FROM 'no' AND a."askedAt" < ${old.rest})) ORDER BY a.id FOR UPDATE OF a`;
    if (!asks.length) return 0;
    // The last yes may have come while this waited. Postgres looks at each row again once it has the lock, and leaves that one out.
    const which = { in: asks.map(({ id }) => id) },
      no = { answer: "no", answeredAt: { lt: old.no } } as const;
    await tx.poolAsk.updateMany({ where: { id: which, state: "open" }, data: { state: "taken_back", endedAt: now } });
    return (
      await tx.poolAnswer.deleteMany({
        where: {
          askId: which,
          ask: { state: "taken_back" },
          OR: [no, { OR: [{ answer: null }, { answer: "yes" }], ask: { askedAt: { lt: old.rest } } }],
        },
      })
    ).count;
  });

/** The day all of these can be asked again, in Chicago, or null when they can now. `sharing` are those who share the studio's money already. */
export function againFrom(
  parts: readonly { userId: string; answer: string | null; answeredAt: Date | null }[],
  sharing: readonly string[],
  now: Date,
): Day | null {
  const from = parts
    .flatMap(({ userId, answer, answeredAt }) =>
      answer === "no"
        ? [addDays(chicagoDayOf(answeredAt!.getTime()), sharing.includes(userId) ? 1 : QUIET_DAYS + 1)]
        : [],
    )
    .sort()
    .at(-1);
  return from && from > chicagoDayOf(now.getTime()) ? from : null;
}
/** Those who share a studio's money from next month on, which is what a new ask changes. */
const sharersOf = async (db: Reads, makerUserId: string, now: Date) =>
  (await splitsOf([makerUserId], db))(makerUserId, splitStarts(now.getTime())).map(({ userId }) => userId);

/** Both follow each other. For a person's row, as someone else sees it. */
const friendsWith = (userId: string) =>
  ({
    followers: { where: { followerId: userId }, select: { id: true } },
    follows: { where: { makerId: userId }, select: { id: true } },
  }) satisfies Prisma.UserSelect;
const isFriend = ({ followers, follows }: { followers: unknown[]; follows: unknown[] }) =>
  followers.length > 0 && follows.length > 0;

/** Those of `others` who share some studio's money with this person. */
async function sharingWith(tx: Reads, userId: string, others: readonly string[], month: Month): Promise<string[]> {
  const both = await tx.splitVersion.findMany({
    where: { AND: [{ shares: { some: { userId } } }, { shares: { some: { userId: { in: [...others] } } } }] },
    distinct: ["studioUserId"],
    select: { studioUserId: true },
  });
  const studios = both.map(({ studioUserId }) => studioUserId),
    splits = await splitsOf(studios, tx);
  const together = studios
    .map(studio => splits(studio, month).map(share => share.userId))
    .filter(people => people.includes(userId));
  return others.filter(other => together.some(people => people.includes(other)));
}

/** Those in an ask who don't share the studio's money yet. */
async function freshIn(
  tx: Reads,
  makerUserId: string,
  parts: readonly { userId: string }[],
  now: Date,
): Promise<string[]> {
  const sharing = await sharersOf(tx, makerUserId, now);
  return parts.map(({ userId }) => userId).filter(userId => userId !== makerUserId && !sharing.includes(userId));
}
/**
 * The pages of those a maker may ask. Someone new is here and not on hold, with their page up and no block between the two. Under 18
 * they are also a friend, or share money with the maker. `sharing` may be asked whatever has changed since.
 */
async function askable(
  tx: Reads,
  makerUserId: string,
  which: Prisma.MakerPageWhereInput,
  sharing: readonly string[],
  now: Date,
  clock: Clock,
): Promise<{ handle: string; userId: string }[]> {
  const pages = await tx.makerPage.findMany({
    select: { handle: true, userId: true, user: { select: { adultOn: true, ...friendsWith(makerUserId) } } },
    where: {
      AND: [
        which,
        {
          OR: [
            { userId: { in: [...sharing] } },
            {
              listed: true,
              userId: { not: CUSTODIAN },
              user: { status: "active", holds: { none: heldAt(now) }, ...notApart(makerUserId) },
            },
          ],
        },
      ],
    },
  });
  const young = pages
    .filter(({ userId, user }) => !sharing.includes(userId) && !isAdultOn(user.adultOn, clock) && !isFriend(user))
    .map(({ userId }) => userId);
  const known = young.length ? await sharingWith(tx, makerUserId, young, splitStarts(now.getTime())) : [];
  return pages.filter(({ userId }) => !young.includes(userId) || known.includes(userId));
}

/** Whether a block stands between the maker and someone in their ask who doesn't share the studio's money yet. Such an ask is over. */
async function apart(
  tx: Reads,
  makerUserId: string,
  parts: readonly { userId: string }[],
  now: Date,
): Promise<boolean> {
  const fresh = await freshIn(tx, makerUserId, parts, now);
  return !!(await tx.user.count({ where: { id: { in: fresh }, NOT: notApart(makerUserId) } }));
}

/** Someone's last day in a split, once they are leaving or gone. */
const leaving = {
  status: true,
  moneyLeaving: { select: { lastDay: true } },
  deletionRequests: {
    where: { purgedAt: { not: null } },
    orderBy: { purgedAt: "desc" },
    take: 1,
    select: { purgedAt: true },
  },
} satisfies Prisma.UserSelect;
function lastDayOf({
  status,
  moneyLeaving,
  deletionRequests: [purge],
}: Prisma.UserGetPayload<{ select: typeof leaving }>) {
  if (moneyLeaving) return moneyLeaving.lastDay.toISOString().slice(0, 10);
  // Nobody was owed anything, so nothing kept their last day but the purge.
  return status === "deleted" ? chicagoDayOf(purge?.purgedAt?.getTime() ?? 0) : null;
}

/**
 * Who shares each studio's money in any month. `before` leaves out the splits agreed from that moment on, which is what a split took
 * the place of. A month that is being closed reads it in its own transaction. `leaves` is whoever would leave on a day that isn't
 * written down yet.
 */
export async function splitsOf(
  makers: readonly string[],
  db: Reads = prisma(),
  leaves: readonly { userId: string; lastDay: Day }[] = [],
): Promise<(makerUserId: string, month: Month, before?: Date) => Share[]> {
  const versions = await db.splitVersion.findMany({
    where: { studioUserId: { in: [...makers] } },
    select: {
      id: true,
      studioUserId: true,
      fromPeriod: true,
      at: true,
      shares: { select: { userId: true, percent: true, user: { select: leaving } } },
    },
  });
  const left = [
    ...leaves,
    ...versions
      .flatMap(({ shares }) => shares)
      .flatMap(({ userId, user }) => {
        const lastDay = lastDayOf(user);
        return lastDay ? [{ userId, lastDay }] : [];
      }),
  ];
  const byStudio = Map.groupBy(versions, version => version.studioUserId);
  return (makerUserId, month, before) =>
    sharesFor(
      makerUserId,
      month,
      (byStudio.get(makerUserId) ?? [])
        .filter(({ at }) => !before || at < before)
        .map(({ id, fromPeriod, at, shares }) => ({ id, from: toMonth(fromPeriod), at, shares })),
      left,
    );
}

/**
 * Asks everyone in the old shares or the new. The maker's own yes is given by asking. Someone new is found by their Ruken address,
 * and can be anyone with a page who is here and not on hold, with no block between the two. Someone under 18 can be asked only by a
 * friend, or by someone they share money with. `instead` is the open ask that the maker changes: it is taken back once nothing is wrong
 * with the new one, so there is never a moment with neither. `agreed` is the ask the newest agreed shares came from, as the maker's
 * page knew it. Left out, it isn't looked at.
 *
 * Someone who didn't answer an ask of today that is over can be asked again tomorrow.
 */
export function askForShares(
  makerUserId: string,
  wanted: readonly WantedShare[],
  clock: Clock = systemClock,
  instead: string | null = null,
  agreed?: string | null,
): Promise<AskAnswer> {
  if (wanted.length > MOST_PEOPLE) return Promise.resolve({ problem: "too-many" });
  const lines = wanted.map(({ handle, percent }) => ({
    handle: handle === null ? null : typedHandle(handle),
    percent,
  }));
  return inLedger(async (tx): Promise<AskAnswer> => {
    // After the wait for the lock, so the month is the one the ask is written in.
    const now = new Date(clock.epochMs());
    if (!(await tx.user.count({ where: { id: makerUserId, status: "active", games: makes } })))
      return { problem: "missing" };
    // An answer holds this row, so whatever it makes of the ask is there to read once the lock is ours.
    await tx.$queryRaw`SELECT id FROM "ShareAsk" WHERE "studioUserId" = ${makerUserId} AND state = 'open' FOR UPDATE`;
    // The same of a question about the pool for creators, which is always taken after an ask for shares.
    await tx.$queryRaw`SELECT id FROM "PoolAsk" WHERE "studioUserId" = ${makerUserId} AND state = 'open' FOR UPDATE`;
    const open = await tx.shareAsk.findFirst({
      where: { studioUserId: makerUserId, state: "open" },
      select: { id: true, parts: { select: { userId: true } } },
    });
    const newest = await newestAgreed(makerUserId, tx),
      changed = agreed !== undefined && newest !== agreed;
    if ((open?.id ?? null) !== instead || changed)
      return { problem: "open", id: open?.id ?? (changed ? newest : (instead ?? newest)) };
    // Each question asks for a yes to a sum that the other would change.
    if (await tx.poolAsk.count({ where: { studioUserId: makerUserId, state: "open" } })) return { problem: "pool" };
    const month = splitStarts(now.getTime()),
      splits = await splitsOf([makerUserId], tx),
      old = splits(makerUserId, month),
      sharing = [makerUserId, ...old.map(({ userId }) => userId)];
    const pages = await askable(
      tx,
      makerUserId,
      { handle: { in: lines.flatMap(({ handle }) => (handle === null ? [] : [handle])) } },
      sharing,
      now,
      clock,
    );
    const byHandle = new Map(pages.map(({ handle, userId }) => [handle, userId]));
    const next = lines.flatMap(({ handle, percent }) => {
      const userId = handle === null ? makerUserId : byHandle.get(handle);
      return userId ? [{ userId, percent }] : [];
    });
    if (next.length < lines.length) return { problem: "person" };
    const change = askFor(makerUserId, old, next);
    if ("problem" in change) return change;
    const asked = change.parts.filter(({ userId }) => userId !== makerUserId),
      ids = asked.map(({ userId }) => userId);
    // Only someone who shares already can be leaving: nobody else was let in above.
    if (await tx.user.count({ where: { id: { in: ids }, status: { not: "active" } } })) return { problem: "leaving" };
    const noes = (
      await tx.sharePart.findMany({
        where: { userId: { in: ids }, answer: "no", ask: { studioUserId: makerUserId } },
        select: { userId: true, answer: true, answeredAt: true, user: { select: named } },
      })
    ).filter(no => againFrom([no], sharing, now));
    const from = againFrom(noes, sharing, now);
    if (from) return { problem: "wait", names: [...called(noes.map(({ user }) => user)).values()], from };
    const today = await tx.shareAsk.findMany({
      where: { studioUserId: makerUserId, askedAt: { gte: startOf(chicagoDayOf(now.getTime())) } },
      select: { askedAt: true, parts: { select: { userId: true, answer: true } } },
    });
    // Someone in the open ask still has that one to answer, and the new one takes its place.
    const said = today
      .flatMap(({ parts }) => parts)
      .filter(({ userId }) => ids.includes(userId) && !open?.parts.some(part => part.userId === userId));
    const silent = said
      .map(({ userId }) => userId)
      .filter(id => said.every(({ userId, answer }) => userId !== id || !answer));
    if (silent.length)
      return {
        problem: "today",
        names: [...called(await tx.user.findMany({ where: { id: { in: silent } }, select: named })).values()],
      };
    const fresh = new Set(asked.filter(({ had }) => !had).map(({ userId }) => userId));
    if (fresh.size) {
      for (const { askedAt, parts } of today) {
        // Someone who said yes since was new when they were asked.
        const then = splits(makerUserId, splitStarts(askedAt.getTime()), askedAt);
        for (const { userId } of parts)
          if (userId !== makerUserId && !then.some(share => share.userId === userId)) fresh.add(userId);
      }
      if (fresh.size > FRESH_A_DAY) return { problem: "fresh" };
    }
    if (instead) await takeBack(tx, instead, now);
    const { id } = await tx.shareAsk.create({
      select: { id: true },
      data: {
        studioUserId: makerUserId,
        askedAt: now,
        parts: {
          create: change.parts.map(({ userId, percent, answer }) => ({
            userId,
            percent,
            answer,
            answeredAt: answer && now,
          })),
        },
      },
    });
    return { asked: id };
  });
}

/** Ends an ask whose row is held. */
const takeBack = (tx: Reads, id: string, endedAt: Date) =>
  tx.shareAsk.update({ where: { id }, data: { state: "taken_back", endedAt } });

/** The ask that the newest shares everyone agreed to came from. */
const newestAgreed = async (makerUserId: string, db: Reads = prisma()) =>
  (
    await db.splitVersion.findFirst({
      where: { studioUserId: makerUserId },
      orderBy: [{ at: "desc" }, { id: "desc" }],
      select: { askId: true },
    })
  )?.askId ?? null;

/**
 * Someone blocked the person at this address. That ends an open ask of one of the two that names the other, unless they share that
 * studio's money already. The block has been saved by now. If this never runs, the next yes to such an ask ends it.
 */
export async function endBlockedAsks(userId: string, handle: string, clock: Clock = systemClock): Promise<void> {
  const page = await prisma().makerPage.findUnique({ where: { handle }, select: { userId: true } });
  if (!page) return;
  const asks = await prisma().shareAsk.findMany({
    select: { id: true },
    where: {
      state: "open",
      OR: [
        { studioUserId: userId, parts: { some: { userId: page.userId } } },
        { studioUserId: page.userId, parts: { some: { userId } } },
      ],
    },
  });
  for (const { id } of asks)
    await prisma().$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "ShareAsk" WHERE id = ${id} FOR UPDATE`;
      const now = new Date(clock.epochMs()),
        { studioUserId, state, parts } = await tx.shareAsk.findUniqueOrThrow({
          where: { id },
          select: { studioUserId: true, state: true, parts: { select: { userId: true } } },
        });
      if (state === "open" && (await apart(tx, studioUserId, parts, now))) await takeBack(tx, id, now);
    });
}

/**
 * What someone in an ask presses. Two presses take turns on the ask's row, so the last yes is always seen as the last. `seen` is what
 * the asker saw everyone say: asking again wipes every answer, so it doesn't wipe one that they never saw.
 */
export async function answerShares(
  askId: string,
  userId: string,
  reply: ShareReply,
  clock: Clock = systemClock,
  seen?: readonly AskedSharer["says"][],
): Promise<ShareAskNow> {
  // A stranger never waits for the row, or makes anyone else wait.
  if (!(await prisma().shareAsk.count({ where: { id: askId, ...isIn(userId) } }))) return "missing";
  return prisma().$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "ShareAsk" WHERE id = ${askId} FOR UPDATE`;
    // Read after the wait, and so is the clock: a press that waited past the month's end counts from the month after.
    const now = new Date(clock.epochMs());
    const { studioUserId, state, studio, parts } = await tx.shareAsk.findUniqueOrThrow({
      where: { id: askId },
      select: {
        studioUserId: true,
        state: true,
        studio: { select: { status: true } },
        parts: {
          select: { userId: true, percent: true, answer: true, answeredAt: true, user: { select: { status: true } } },
        },
      },
    });
    // The same press twice is one press. Any other comes too late.
    if (state !== "open")
      return (state === "agreed" && reply === "yes") || (state === "taken_back" && reply === "take_back")
        ? state
        : "over";
    if ((reply === "yes" || reply === "again") && (await apart(tx, studioUserId, parts, now))) {
      await takeBack(tx, askId, now);
      return "over";
    }

    if (reply === "again" || reply === "take_back") {
      if (userId !== studioUserId) return "missing";
      if (reply === "take_back") {
        await takeBack(tx, askId, now);
        return "taken_back";
      }
      if (isStuck(studio, parts)) return "stuck";
      // Someone new who couldn't be asked now can't be asked again either.
      const fresh = await freshIn(tx, studioUserId, parts, now);
      if ((await askable(tx, studioUserId, { userId: { in: fresh } }, [], now, clock)).length < fresh.length) {
        await takeBack(tx, askId, now);
        return "over";
      }
      if (
        seen &&
        seen.join() !==
          parts
            .toSorted(bySize)
            .map(({ answer }) => heard(answer, true))
            .join()
      )
        return "changed";
      if (againFrom(parts, await sharersOf(tx, studioUserId, now), now)) return "wait";
      await tx.sharePart.updateMany({
        where: { askId, userId: { not: userId } },
        data: { answer: null, answeredAt: null },
      });
      await tx.sharePart.updateMany({ where: { askId, userId }, data: { answer: "yes", answeredAt: now } });
      return "open";
    }

    const own = parts.find(part => part.userId === userId);
    // The asker said yes by asking. Instead of a no, they take the ask back.
    if (!own || (reply === "no" && userId === studioUserId)) return "missing";
    if (reply === "yes" && isStuck(studio, parts)) return "stuck";
    if (own.answer !== reply)
      await tx.sharePart.update({
        where: { askId_userId: { askId, userId } },
        data: { answer: reply, answeredAt: now },
      });
    if (!allAgreed(parts.map(part => (part === own ? { answer: reply } : part)))) return "open";
    await tx.splitVersion.create({
      data: {
        studioUserId,
        askId,
        fromPeriod: splitStarts(now.getTime()),
        at: now,
        shares: {
          create: parts
            .filter(({ percent }) => percent > 0)
            .map(part => ({ userId: part.userId, percent: part.percent })),
        },
      },
    });
    await tx.shareAsk.update({ where: { id: askId }, data: { state: "agreed", endedAt: now } });
    return "agreed";
  });
}

const named = {
  id: true,
  name: true,
  status: true,
  makerPage: { select: { name: true, handle: true } },
} satisfies Prisma.UserSelect;
type Named = Prisma.UserGetPayload<{ select: typeof named }>;
/** A person's page name, and none for someone who left or whose account is closed. */
const nameOf = (person?: Named) => (person?.status !== "active" ? null : person.makerPage?.name || person.name);
/** Their Ruken address, and none for someone who left or whose account is closed. */
const handleOf = (person: Named) => (person.status === "active" ? (person.makerPage?.handle ?? null) : null);
const peopleOf = async (ids: readonly string[]) =>
  new Map(
    (await prisma().user.findMany({ where: { id: { in: [...ids] } }, select: named })).map(person => [
      person.id,
      person,
    ]),
  );
/** What a screen that shows all of these people calls each of them. Two with one name are told apart by their Ruken address. */
function called(people: Iterable<Named>): Map<string, string | null> {
  const all = [...new Map([...people].map(person => [person.id, person])).values()],
    plain = (person: Named) => nameOf(person)?.trim().toLowerCase();
  const count = Map.groupBy(all, plain);
  return new Map(
    all.map(person => {
      const name = nameOf(person),
        handle = person.makerPage?.handle;
      return [person.id, name && handle && count.get(plain(person))!.length > 1 ? `${name} · @${handle}` : name];
    }),
  );
}
/** The same of these people, by their ids. */
export const namesOf = async (ids: readonly string[]) => called((await peopleOf(ids)).values());

/** Whether someone was 18 on the day of their yes. Before that they were told that their name won't show, so it doesn't until they say yes to that too. */
const saidAsAdult = (adultOn: Date | null, answeredAt: Date) =>
  adultOn !== null && adultOn.toISOString().slice(0, 10) <= chicagoDayOf(answeredAt.getTime());

/** Who an ask is there for: whoever asked, and everyone in it until it is taken back. */
const isIn = (userId: string) =>
  ({
    OR: [{ studioUserId: userId }, { state: { not: "taken_back" }, parts: { some: { userId } } }],
  }) satisfies Prisma.ShareAskWhereInput;
/** Someone in it is closing their account, so they can't say yes, and a yes of theirs from before would name someone who goes. */
const isStuck = (studio: { status: string }, parts: readonly { user: { status: string } }[]) =>
  [studio, ...parts.map(({ user }) => user)].some(({ status }) => status !== "active");

/** Who may see a maker's public page, and whether there is one now. */
async function pageSeen(makerUserId: string, clock: Clock): Promise<PageSeen> {
  const db = prisma(),
    [maker, out] = await Promise.all([
      db.user.findUnique({ where: { id: makerUserId }, select: { adultOn: true } }),
      db.user.count({ where: { ...hasSplitPage(clock), id: makerUserId } }),
    ]);
  return { out: out > 0, friends: !isAdultOn(maker?.adultOn ?? null, clock) };
}

/** Whether there is such an ask at all. It tells nothing else, so it can be asked for someone who is signed out. */
export const isShareAsk = async (askId: string) => !!(await prisma().shareAsk.count({ where: { id: askId } }));

/** One ask, for its maker and everyone in it. Null for anyone else, as if there were none. */
export async function shareAskFor(
  askId: string,
  viewerId: string,
  clock: Clock = systemClock,
): Promise<ShareAskView | null> {
  const ask = await prisma().shareAsk.findFirst({
    where: { id: askId, ...isIn(viewerId) },
    select: {
      id: true,
      state: true,
      studioUserId: true,
      studio: { select: named },
      split: { select: { fromPeriod: true, at: true } },
      parts: {
        select: {
          userId: true,
          percent: true,
          answer: true,
          answeredAt: true,
          user: { select: { ...named, adultOn: true } },
        },
      },
    },
  });
  if (!ask) return null;
  const { studioUserId: maker, split } = ask,
    yours = maker === viewerId,
    open = ask.state === "open",
    parts = ask.state === "taken_back" ? [] : ask.parts;
  const from = split ? toMonth(split.fromPeriod) : splitStarts(clock.epochMs());
  const had = new Map(
    (await splitsOf([maker]))(maker, from, split?.at).map(({ userId, percent }) => [userId, percent]),
  );
  const month = monthOf(clock.epochMs()),
    names = called([ask.studio, ...parts.map(({ user }) => user)]),
    own = parts.find(({ userId }) => userId === viewerId);
  // Until the month a newer split starts in, these still count.
  const replaced =
    !!split &&
    !!(await prisma().splitVersion.count({
      where: { studioUserId: maker, at: { gt: split.at }, fromPeriod: { lte: from > month ? from : month } },
    }));
  return {
    id: ask.id,
    state: ask.state,
    asker: names.get(maker) ?? null,
    handle: handleOf(ask.studio),
    yours,
    replaced,
    from,
    adult:
      own?.answer === "yes"
        ? saidAsAdult(own.user.adultOn, own.answeredAt!)
        : isAdultOn(own?.user.adultOn ?? null, clock),
    seen: await pageSeen(maker, clock),
    stuck: open && isStuck(ask.studio, parts),
    again: open && yours ? againFrom(parts, [...had.keys()], new Date(clock.epochMs())) : null,
    people: parts.toSorted(bySize).map(({ userId, percent, answer }) => ({
      name: names.get(userId) ?? null,
      you: userId === viewerId,
      asker: userId === maker,
      had: had.get(userId) ?? 0,
      percent,
      says: heard(answer, yours || userId === viewerId),
    })),
  };
}

export const makes = { some: { state: { not: "thrown_away" } } } satisfies Prisma.GameListRelationFilter;
const partsOf = {
  orderBy: { userId: "asc" },
  select: { userId: true, percent: true, answer: true, user: { select: { status: true } } },
} satisfies Prisma.ShareAsk$partsArgs;
/** How long the maker's card says that their last ask is over. */
const SAID_FOR = 30 * 24 * 60 * 60_000;
/** Whether a maker's newest ask changed nothing and ended so lately that their card still says so. The same for a question about the pool. */
export const isJustOver = (last: { state: string; endedAt: Date | null } | null, now: number) =>
  last?.state === "taken_back" && !!last.endedAt && now - last.endedAt.getTime() < SAID_FOR;

/** Who shares a studio's money now and from next month on, and who its open ask waits for. Only for its maker and for those with a share now or then. */
export const studioShares = async (
  makerUserId: string,
  viewerId: string,
  clock: Clock = systemClock,
): Promise<StudioShares | null> => (await studioLines(makerUserId, viewerId, clock))?.shares ?? null;
/** The same, and whose each line is. */
async function studioLines(
  makerUserId: string,
  viewerId: string,
  clock: Clock,
): Promise<{ ids: string[]; shares: StudioShares } | null> {
  const db = prisma(),
    next = splitStarts(clock.epochMs()),
    yours = viewerId === makerUserId,
    splits = await splitsOf([makerUserId]);
  const [now, later] = [monthOf(clock.epochMs()), next].map(
    month => new Map(splits(makerUserId, month).map(({ userId, percent }) => [userId, percent])),
  ) as [Map<string, number>, Map<string, number>];
  const sharing = [...new Set([...now.keys(), ...later.keys()])],
    changes = sharing.some(id => now.get(id) !== later.get(id));
  if (!yours && !sharing.includes(viewerId)) return null;
  // An ask that ended because someone in it can't be asked any more ends like one that was taken back, so the maker is told of both.
  const last = await db.shareAsk.findFirst({
    where: yours
      ? { studioUserId: makerUserId }
      : { studioUserId: makerUserId, state: "open", parts: { some: { userId: viewerId } } },
    orderBy: [{ askedAt: "desc" }, { state: "asc" }],
    select: { id: true, state: true, endedAt: true, studio: { select: { status: true } }, parts: partsOf },
  });
  const ask = last?.state === "open" ? last : null,
    asked = ask && new Map(ask.parts.map(({ userId, percent }) => [userId, percent]));
  const all = [...new Set([...sharing, ...(asked?.keys() ?? [])])],
    waits = ask?.parts.filter(({ answer }) => answer !== "yes").map(({ userId }) => userId) ?? [];
  const names = called((await peopleOf(all)).values());
  const ids = all
    .map(userId => ({ userId, percent: (asked ?? (changes ? later : now)).get(userId) ?? 0 }))
    .sort(bySize)
    .map(({ userId }) => userId);
  return {
    ids,
    shares: {
      people: ids.map(userId => ({
        name: names.get(userId) ?? null,
        you: userId === viewerId,
        percent: now.get(userId) ?? 0,
        next: later.get(userId) ?? 0,
        asked: asked && (asked.get(userId) ?? 0),
      })),
      from: changes ? next : null,
      ask: ask && {
        id: ask.id,
        waitsFor: waits.map(userId => names.get(userId) ?? null),
        stuck: isStuck(ask.studio, ask.parts),
      },
      ended: isJustOver(last, clock.epochMs()),
    },
  };
}

/**
 * What the maker's form for new shares starts from: their open ask, or else the shares from next month on. Someone who said no to
 * losing their share keeps it here. Null for someone who makes no games.
 */
export async function shareForm(makerUserId: string, clock: Clock = systemClock): Promise<ShareForm | null> {
  const db = prisma(),
    maker = await db.user.findFirst({ where: { id: makerUserId, status: "active", games: makes }, select: named });
  if (!maker) return null;
  const ask = await db.shareAsk.findFirst({
      where: { studioUserId: makerUserId, state: "open" },
      select: { id: true, parts: partsOf },
    }),
    splits = await splitsOf([makerUserId]);
  const had = new Map(splits(makerUserId, monthOf(clock.epochMs())).map(({ userId, percent }) => [userId, percent]));
  const next = splits(makerUserId, splitStarts(clock.epochMs())),
    kept = new Map(next.map(({ userId, percent }) => [userId, percent]));
  const shares = (
    ask?.parts
      .map(({ userId, percent, answer }) => ({
        userId,
        percent: percent || (answer === "no" ? (kept.get(userId) ?? 0) : 0),
      }))
      .filter(({ percent }) => percent > 0) ?? next
  ).toSorted(bySize);
  const people = await peopleOf([makerUserId, ...shares.map(({ userId }) => userId)]),
    names = called(people.values());
  // Someone who left has no address to ask at, so they can't be in the next shares.
  const lines = shares.flatMap(({ userId, percent }): FormShare[] => {
    const name = names.get(userId),
      handle = userId === makerUserId ? null : people.get(userId)?.makerPage?.handle;
    return name && handle !== undefined ? [{ handle, name, had: had.get(userId) ?? 0, percent }] : [];
  });
  return {
    studio: names.get(makerUserId) ?? maker.name,
    lines,
    seen: await pageSeen(makerUserId, clock),
    instead: ask?.id ?? null,
    agreed: await newestAgreed(makerUserId),
  };
}

/**
 * The other studios whose money someone shares, now or from next month on, and the open asks of others that name them. An ask from
 * someone with a block between the two is left out, unless they share that studio's money: then both still need a way to change it.
 */
export async function sharedWith(userId: string, clock: Clock = systemClock) {
  const db = prisma(),
    next = splitStarts(clock.epochMs()),
    month = monthOf(clock.epochMs());
  const ever = await db.splitVersion.findMany({
    where: { studioUserId: { not: userId }, shares: { some: { userId } } },
    distinct: ["studioUserId"],
    select: { studioUserId: true },
  });
  const makers = ever.map(({ studioUserId }) => studioUserId),
    splits = await splitsOf(makers);
  const asks = await db.sharePart.findMany({
    where: { userId, ask: { state: "open", studioUserId: { not: userId } } },
    orderBy: { ask: { askedAt: "asc" } },
    select: { askId: true, answer: true, ask: { select: { studio: { select: named } } } },
  });
  const near = await db.user.findMany({
    where: { id: { in: asks.map(({ ask }) => ask.studio.id) }, ...notApart(userId) },
    select: { id: true },
  });
  const shown = asks.filter(
    ({ ask: { studio } }) =>
      near.some(({ id }) => id === studio.id) || splits(studio.id, next).some(share => share.userId === userId),
  );
  const names = called(shown.map(({ ask }) => ask.studio));
  return {
    studios: makers.filter(maker => [month, next].some(at => splits(maker, at).some(share => share.userId === userId))),
    asks: shown.map(({ askId, answer, ask: { studio } }) => ({
      id: askId,
      asker: names.get(studio.id) ?? null,
      handle: handleOf(studio),
      answer,
    })),
  };
}

/**
 * All that Money says about shares to one person. `open` is the gate: while it is shut no studio has a public page. `asks` and `studios`
 * hold no other maker's id. `whose` has them for the server alone: the maker of each of the `studios`, and whose each of its lines is.
 */
export async function sharesOnMoney(
  userId: string,
  open: boolean,
  clock: Clock = systemClock,
): Promise<SharesOnMoney & { whose: { id: string; ids: string[] }[] }> {
  const db = prisma(),
    { studios: shared, asks } = await sharedWith(userId, clock);
  const makers = await db.user.findMany({
    where: { OR: [{ id: userId, games: makes }, { id: { in: shared } }] },
    select: { ...named, adultOn: true, ...friendsWith(userId) },
  });
  // The same people for whom the page itself opens.
  const out = open
    ? (
        await db.user.findMany({
          where: { ...hasSplitPage(clock), OR: [{ id: userId }, { id: { in: shared }, ...notApart(userId) }] },
          select: { id: true },
        })
      ).map(({ id }) => id)
    : [];
  const names = called(makers),
    first = (id: string) => (id === userId ? 0 : 1);
  const found = (
    await Promise.all(
      makers
        .toSorted((a, b) => first(a.id) - first(b.id) || (a.id < b.id ? -1 : 1))
        .map(async maker => {
          const { id, adultOn } = maker,
            seen = await studioLines(id, userId, clock),
            handle = handleOf(maker),
            yours = id === userId,
            friends = !isAdultOn(adultOn, clock);
          return (
            seen && {
              whose: { id, ids: seen.ids },
              studio: {
                name: names.get(id) ?? null,
                handle,
                yours,
                friends,
                page: handle && out.includes(id) && (yours || !friends || isFriend(maker)) ? `/@${handle}/money` : null,
                ...seen.shares,
              },
            }
          );
        }),
    )
  ).filter(one => one !== null);
  return {
    asks: asks.toSorted((a, b) => Number(!!a.answer) - Number(!!b.answer)),
    studios: found.map(({ studio }) => studio),
    whose: found.map(({ whose }) => whose),
  };
}

/** A maker with a game out, whose page is up. */
export const hasSplitPage = (clock: Clock) =>
  ({
    status: "active",
    makerPage: { listed: true },
    games: { some: { state: "live", OR: [{ releasedAt: null }, { releasedAt: { lte: new Date(clock.epochMs()) } }] } },
  }) satisfies Prisma.UserWhereInput;

/**
 * A studio's shares as anyone may see them: percents and never an amount or an id. Null without a game out. A name is there only
 * for the maker, and for someone who said yes to that at 18 or over, whose page is up and who isn't blocked by the reader or blocking them. Whether the reader may see
 * the maker at all is for the profile's own rules to say first.
 */
export async function publicSplit(
  makerUserId: string,
  viewerId: string | null,
  clock: Clock = systemClock,
): Promise<PublicSplit | null> {
  const db = prisma(),
    now = new Date(clock.epochMs());
  const maker = await db.user.findFirst({
    where: { ...hasSplitPage(clock), id: makerUserId },
    select: { ...named, adultOn: true },
  });
  if (!maker) return null;
  const shares = (await splitsOf([makerUserId]))(makerUserId, monthOf(now.getTime()));
  const open = await db.user.findMany({
    where: {
      id: { in: shares.map(({ userId }) => userId) },
      status: "active",
      makerPage: { listed: true },
      holds: { none: heldAt(now) },
      ...(viewerId !== null && {
        limitsGiven: { none: { otherId: viewerId, kind: "block" } },
        limitsReceived: { none: { userId: viewerId, kind: "block" } },
      }),
    },
    select: { ...named, adultOn: true },
  });
  const yeses = await db.sharePart.findMany({
    where: {
      userId: { in: open.map(({ id }) => id) },
      answer: "yes",
      ask: { studioUserId: makerUserId, state: "agreed" },
    },
    select: { userId: true, answeredAt: true },
  });
  const names = called([
    maker,
    ...open.filter(({ id, adultOn }) =>
      yeses.some(({ userId, answeredAt }) => userId === id && saidAsAdult(adultOn, answeredAt!)),
    ),
  ]);
  return {
    studio: names.get(makerUserId) ?? maker.name,
    friends: !isAdultOn(maker.adultOn, clock),
    shares: shares.toSorted(bySize).map(({ userId, percent }) => ({ name: names.get(userId) ?? null, percent })),
  };
}
