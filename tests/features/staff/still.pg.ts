import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { stillOnStaff, type Presser } from "../../../src/features/staff/repository.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Whether who pressed still has what the press relies on, when something changes it at the same moment. That each press asks is
// proved in presses.pg.ts.
setDefaultTimeout(60_000);
let database: TestDatabase, db: TestDatabase["prisma"], ada: Presser, bo: Presser;
type Tx = Parameters<Parameters<TestDatabase["prisma"]["$transaction"]>[0]>[0];
const still = (tx: Tx, by: Presser, about?: string) => stillOnStaff(tx as never, by, about);

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const id of ["ada", "bo"]) await db.user.create({ data: { id, name: id, email: id + "@example.test" } });
});
beforeEach(async () => {
  ada = await atWork(db, "ada", "lead", ["money"]);
  bo = await atWork(db, "bo", "owner");
});
afterAll(async () => {
  await database?.stop();
});

/** Waits until something in this database waits for a lock, which it soon does or never will. */
async function someoneWaits() {
  for (const end = Date.now() + 3000; ;) {
    const [row] = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n) return;
    if (Date.now() > end) throw new Error("nothing waits");
    await Bun.sleep(10);
  }
}

const LOST: Record<string, (tx: Tx) => Promise<unknown>> = {
  "taken off staff": tx => tx.staffMember.update({ where: { userId: "ada" }, data: { endedAt: new Date() } }),
  "without the tick": tx => tx.staffTick.deleteMany({ where: { userId: "ada" } }),
  "signed out": tx => tx.session.deleteMany({ where: { userId: "ada" } }),
  "with their staff sessions ended": tx =>
    tx.staffSession.updateMany({ where: { userId: "ada" }, data: { endedAt: new Date() } }),
};
it.each(Object.entries(LOST))("waits for a change under way, and refuses someone %s by it", async (_, lose) => {
  let press!: Promise<boolean>;
  await db.$transaction(async tx => {
    await lose(tx);
    press = db.$transaction(other => still(other, ada));
    await someoneWaits();
  });
  expect(await press).toBe(false);
});
it.each(Object.entries(LOST))("keeps someone from being %s until the press is kept", async (_, lose) => {
  const order: string[] = [];
  let change!: Promise<unknown>;
  await db.$transaction(async tx => {
    expect(await still(tx, ada)).toBe(true);
    change = db.$transaction(lose).then(() => order.push("change"));
    await someoneWaits();
    order.push("press");
  });
  await change;
  expect(order).toEqual(["press", "change"]);
  expect(await still(db, ada)).toBe(false);
});

it("lets one of two people who take each other off staff at once do it", async () => {
  for (let round = 0; round < 6; round++) {
    [ada, bo] = [await atWork(db, "ada", "lead"), await atWork(db, "bo", "checker")];
    let arrived = 0;
    const takeOff = (by: Presser, about: string) =>
      db.$transaction(async tx => {
        arrived++;
        if (!(await still(tx, by, about))) return false;
        // The other is on their way too, and has had the time to take what they can.
        while (arrived < 2) await Bun.sleep(5);
        await Bun.sleep(50);
        await tx.staffMember.update({ where: { userId: about }, data: { endedAt: new Date() } });
        return true;
      });
    const did = await Promise.all(
      round % 2 ? [takeOff(ada, "bo"), takeOff(bo, "ada")] : [takeOff(bo, "ada"), takeOff(ada, "bo")],
    );
    expect(did.toSorted()).toEqual([false, true]);
    expect(await db.staffMember.count({ where: { endedAt: null } })).toBe(1);
  }
});

it("asks for a session of their own that has not run out or gone idle", async () => {
  expect(await still(db, ada)).toBe(true);
  expect(await still(db, { ...ada, sessionId: bo.sessionId })).toBe(false);
  for (const data of [{ expiresAt: new Date(Date.now() - 1000) }, { seenAt: new Date(Date.now() - 31 * 60_000) }]) {
    await atWork(db, "ada", "lead", ["money"]);
    await db.staffSession.update({ where: { id: ada.sessionId }, data });
    expect(await still(db, ada)).toBe(false);
  }
  await atWork(db, "ada", "lead", ["money"]);
  await db.session.updateMany({ where: { userId: "ada" }, data: { expiresAt: new Date(Date.now() - 1000) } });
  expect(await still(db, ada)).toBe(false);
});
