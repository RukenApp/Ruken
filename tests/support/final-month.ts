import type { Month } from "../../src/features/money/calendar.ts";
import { holdMoney, studioMonth, type ToHold } from "../../src/features/money/store/holds.ts";
import { postPayments } from "../../src/features/money/store/incoming.ts";
import { inLedger } from "../../src/features/money/store/ledger.ts";
import { makeFinal } from "../../src/features/money/store/statements.ts";
import type { TestDatabase } from "../features/accounts/database.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "./books.ts";
import { twoBack } from "./closed-month.ts";

type Db = TestDatabase["prisma"];

/** From this month on a studio is shared like this. */
export async function shared(
  db: Db,
  studioUserId: string,
  fromPeriod: Month,
  percents: Record<string, number>,
  at = new Date(`${fromPeriod}-01T18:00:00Z`),
) {
  const { id: askId } = await db.shareAsk.create({ data: { studioUserId, state: "agreed", askedAt: at, endedAt: at } });
  await db.splitVersion.create({
    data: {
      studioUserId,
      fromPeriod,
      askId,
      at,
      shares: { create: Object.entries(percents).map(([userId, percent]) => ({ userId, percent })) },
    },
  });
}
/** Makes a month final after a check that agreed. */
export async function goesFinal(db: Db, month: Month, now = new Date()) {
  await booksIn(db).close(month);
  await db.monthCheck.create({
    data: {
      period: month,
      oursCents: 0n,
      theirsCents: 0n,
      waitingCents: 0n,
      waitingBackCents: 0n,
      goneCents: 0n,
      backCents: 0n,
      entries: await db.journalEntry.count({ where: { period: month } }),
      differences: [],
      agrees: true,
      byId: "staff",
      at: now,
    },
  });
  await asRequest(db, () => inLedger(tx => makeFinal(tx, month, now)));
}

/**
 * Empty books but for one final month, the one before last, because the staff presses go by the real clock. A studio shared 60 and 40 made 856 of the
 * pool and 319 of a sale: 705 and 470 of its 1,175. `one` brought 671 of the 856, and `two` 184.
 */
export async function finalMonth(db: Db, { maker, friend }: { maker?: string; friend?: string } = {}) {
  const books = booksIn(db),
    month = twoBack();
  await books.clear();
  await db.staffAsk.updateMany({
    where: { kind: { startsWith: "money_" }, answer: null },
    data: { answer: "taken_back", answeredAt: new Date(), answeredById: "nobody" },
  });
  const studio = await books.person(maker),
    sharer = await books.person(friend),
    other = await books.person(),
    game = await books.game(studio),
    theirs = await books.game(other);
  await shared(db, studio, month, { [studio]: 60, [sharer]: 40 });
  const [one, two, idle] = [await books.person(), await books.person(), await books.person()];
  for (const userId of [one, two, idle]) await books.charge(`${month}-05T18:00:00Z`, { userId });
  await books.played(one, game, `${month}-06`, 3 * 3600);
  await books.played(two, game, `${month}-06`, 3600);
  await books.played(two, theirs, `${month}-07`, 3 * 3600);
  await books.sale(game, studio, `${month}-06T18:00:00Z`);
  await asRequest(db, () => postPayments(moneyDay(takingsSaying(), new Date())));
  await goesFinal(db, month);
  return { books, month, studio, sharer, game, one, two, theirs };
}
/** Holds money of that month as someone on staff would, and answers its id. All of the studio's month when nothing is named. */
export async function heldOf(
  db: Db,
  { month, studio }: { month: Month; studio: string },
  more: Partial<ToHold> = {},
  byId = "job-checker",
) {
  const held = await asRequest(db, () =>
    inLedger(async tx =>
      holdMoney(
        tx,
        {
          studio,
          month,
          game: null,
          people: null,
          says: "plays",
          owed: (await studioMonth(tx, studio, month))!.owed,
          ...more,
        },
        byId,
        new Date(),
      ),
    ),
  );
  if (typeof held === "string") throw new Error(held);
  return held;
}
