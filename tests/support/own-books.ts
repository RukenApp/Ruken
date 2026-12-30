import { createHmac } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { expect, type Locator, type Page, type TestInfo } from "@playwright/test";
import { codeAt } from "../../src/features/staff/totp.ts";
import type { TestDatabase } from "../features/accounts/database.ts";
import { secret } from "./accounts.ts";
import { booksIn } from "./books.ts";
import { BOOKS_ORIGIN, booksDatabase } from "./books-app.ts";
import { empty } from "./empty.ts";
import { PrismaClient } from "./generated/prisma/client.ts";
import { codeAppSecret, passStaffDoor, putOnStaff } from "./staff.ts";
import { inTurn } from "./wait.ts";

/** Whoever asks and whoever says yes, each at their own computer or phone, and nobody else on staff. */
export type Crew = Awaited<ReturnType<typeof crewOf>>;
type Books = TestDatabase["prisma"];
/** An account id of the shape real ones have, that says who it is: a staff address takes no other. */
export const idOf = (name: string) => name.toLowerCase().padEnd(24, "0");

async function crewOf(db: PrismaClient, page: Page, info: TestInfo) {
  /** Someone with an account, a sign-in and a browser. */
  async function signIn(on: Page, name: string) {
    const id = idOf(name),
      token = crypto.randomUUID();
    await db.user.create({
      data: {
        id,
        name,
        email: id + "@test.ruken.invalid",
        adultOn: new Date("2015-01-01"),
        sessions: { create: { id: token, token, expiresAt: new Date(Date.now() + 3600_000) } },
      },
    });
    await on.context().addCookies([
      {
        name: "rk_session",
        url: BOOKS_ORIGIN,
        httpOnly: true,
        value: encodeURIComponent(token + "." + createHmac("sha256", secret).update(token).digest("base64")),
      },
    ]);
    return { id, name, page: on, session: token };
  }
  async function atWork(on: Page, name: string, job: "money" | "lead") {
    const one = await signIn(on, name);
    await putOnStaff(db, one.id, job);
    await passStaffDoor(db, on.context(), one.id, { id: one.session }, job);
    return one;
  }
  const other = await page
    .context()
    .browser()!
    .newContext({ ...info.project.use, baseURL: BOOKS_ORIGIN });
  return {
    noor: await atWork(page, "Noor", "money"),
    sam: await atWork(await other.newPage(), "Sam", "lead"),
    close: () => other.close(),
  };
}

/**
 * Does `work` again when Postgres stops it for a deadlock, which is safe because emptying twice does no harm. The app may still be reading for the page that the journey
 * before closed, and emptying the tables it reads can cross with that. Those reads end by themselves; anything else that goes wrong is thrown.
 */
async function onceReadsEnd(work: () => Promise<void>, tries = 5): Promise<void> {
  try {
    await work();
  } catch (error) {
    if (tries <= 1 || !(error instanceof Error && error.message.includes("40P01"))) throw error;
    await onceReadsEnd(work, tries - 1);
  }
}

/**
 * Runs `work` over books of its own, which start empty but for two people on staff: Noor, a Money person in the test's own browser, and Sam, a Lead in
 * another. The app there is `BOOKS_ORIGIN`, so a file that uses this has it as its `baseURL`. All these journeys share the one app, so they take turns.
 */
export async function withOwnBooks(page: Page, info: TestInfo, work: (at: Crew & { db: Books }) => Promise<void>) {
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: booksToEmpty() }) });
  // The test and Worker clients are generated from the same schema for different runtimes.
  const db = client as unknown as Books;
  try {
    await inTurn(client, "own-books", async () => {
      await onceReadsEnd(async () => {
        await booksIn(db).clear();
        await empty(
          db,
          "User",
          "StaffMember",
          "StaffRecord",
          "StaffAsk",
          "StaffSwitch",
          "RukenWay",
          "RukenReserve",
          "RateLimit",
        );
      });
      const crew = await crewOf(client, page, info);
      try {
        await work({ ...crew, db });
      } finally {
        await crew.close();
      }
    });
  } finally {
    await client.$disconnect();
  }
}

/** The books' database, or no answer at all: these tests empty it first, so it is one on this computer, or CI's own, whose name says it is theirs. */
export function booksToEmpty(journeys = process.env.TEST_DATABASE_URL): string {
  const url = booksDatabase(journeys),
    { hostname, pathname } = url ? new URL(url) : { hostname: "", pathname: "" };
  const here =
    ["localhost", "127.0.0.1", "[::1]"].includes(hostname) ||
    (process.env.GITHUB_ACTIONS === "true" && hostname === "postgres");
  if (!here || !/^\/\w+_books$/.test(pathname) || new URL(url).search)
    throw new Error("Journeys that press money need a local test database.");
  return url;
}

/** An account in the books with a name a page can show, before a test's money names it by its id. */
export async function named(db: Books, ...names: string[]) {
  await db.user.createMany({
    data: names.map(name => ({ id: idOf(name), name, email: idOf(name) + "@test.ruken.invalid" })),
  });
  return names.map(idOf);
}

/** Types the six numbers that everyone's code app shows now, or six that no step near now has. */
export async function typeNumbers(card: Locator, right = true) {
  const near = await Promise.all([-1, 0, 1, 2].map(step => codeAt(codeAppSecret, Date.now() + step * 30_000)));
  await card
    .getByRole("textbox", { name: "The 6 numbers from your code app" })
    .fill(right ? near[1]! : ["000000", "111111", "222222", "333333", "444444"].find(typed => !near.includes(typed))!);
}

/** What staff did about money, oldest first: the press, whose it was and why. */
export const recordOf = async (db: Books, ...rooms: string[]) =>
  (
    await db.staffRecord.findMany({
      where: { room: { in: rooms } },
      orderBy: [{ at: "asc" }, { action: "asc" }],
      select: { action: true, actorId: true, why: true, doneAlone: true },
    })
  ).map(({ action, actorId, why, doneAlone }) => [
    action,
    ["Noor", "Sam"].find(name => idOf(name) === actorId),
    why,
    doneAlone,
  ]);

/** One hour's run of the job that sends money, as Cloudflare starts it. */
export async function payoutsRun(page: Page) {
  const response = await page.request.post("/jobs/payouts", {
    headers: { authorization: "Bearer local-journeys-only", "content-type": "application/json" },
  });
  expect(response.status()).toBe(200);
}
