import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import pg from "pg";
import { accountsOf } from "../../../src/features/accounts/accounts.ts";
import { payoutsOf, taxFormsOf } from "../../../src/features/money/adapters.ts";
import { readPayouts, readTaxForms } from "../../../src/features/money/answers.ts";
import type { Payouts, TaxForms } from "../../../src/features/money/ports.ts";
import { toMonth } from "../../../src/features/money/calendar.ts";
import { payState } from "../../../src/features/money/pay-state.ts";
import { payPage, taxForm } from "../../../src/features/money/pay-page.ts";
import { markWay, waysOf } from "../../../src/features/money/store/ways.ts";
import { payWays } from "../../../src/features/money/ways.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createSinkMailer } from "../../../src/lib/server/mail.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// How a person says where their money goes (slice 10, section 6.3), on a real database and with the fakes behind the ports.

const password = "eight123",
  ip = "192.0.2.1",
  back = "/studio/money/pay",
  MINUTE = 60_000;
// Three of the addresses EIP-55 is published with.
const WALLET = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed",
  OTHER = "0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359",
  THIRD = "0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB";
const root = {
  auth: { baseURL: "http://localhost:5173", secret: "test-secret-long-enough-for-better-auth", production: false },
  mailer: createSinkMailer(),
  texter: createFakeTexter(),
  runInBackground: (task: () => Promise<void>) => void task(),
} as unknown as App.Locals["root"];
let database: TestDatabase,
  db: TestDatabase["prisma"],
  sql: pg.Client,
  handle: ReturnType<typeof databasePerRequest>,
  hash = "",
  made = 0;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  handle = databasePerRequest(
    () => database.prisma,
    () => {},
  );
  sql = new pg.Client({ connectionString: database.url });
  await sql.connect();
  hash = await (await accountsOf(root, db).auth().$context).password.hash(password);
}, 60_000);
afterAll(async () => {
  await sql?.end();
  await database?.stop();
});

/** Runs as one request of its own, as each press is. */
async function request<T>(work: () => Promise<T>): Promise<T> {
  let result!: T;
  await handle({
    event: {} as never,
    resolve: async () => {
      result = await work();
      return new Response();
    },
  });
  return result;
}

type Ports = { payouts?: Partial<Payouts>; taxForms?: Partial<TaxForms> };
/** Someone with a password and two sessions, at this time. `ports` answer in place of the fakes, and `adultOn` is their 18th birthday. */
async function person(
  time = "2026-12-01T18:00:00Z",
  ports: Ports = {},
  adultOn: Date | null = new Date("2020-01-01T00:00:00Z"),
) {
  const clock = new TestClock(time),
    userId = "payee" + ++made,
    expiresAt = new Date("2030-01-01T00:00:00Z");
  await db.user.create({
    data: {
      id: userId,
      name: userId,
      email: userId + "@test.ruken.invalid",
      phoneNumber: "+131255501" + String(made).padStart(2, "0"),
      phoneNumberVerified: true,
      adultOn,
      accounts: { create: { providerId: "credential", accountId: userId, password: hash } },
      sessions: { create: [userId, userId + "-other"].map(id => ({ id, token: id, expiresAt })) },
    },
  });
  const who = { userId, sessionId: userId };
  // What a stand-in answers is read as strictly as a provider's own answer.
  const payouts = readPayouts({ ...payoutsOf(root), ...ports.payouts }),
    taxForms = readTaxForms({ ...taxFormsOf(root), ...ports.taxForms });
  const run = <T>(work: (ways: ReturnType<typeof payWays>) => Promise<T>) =>
    request(() => work(payWays(root, clock, payouts, taxForms)));
  const proof = async (sessionId = userId) =>
    proofIn(await run(ways => ways.sure({ userId, sessionId }, ip, { password })));
  return {
    clock,
    userId,
    who,
    run,
    proof,
    other: { userId, sessionId: userId + "-other" },
    wallet: async (address: string) => {
      const sure = await proof();
      return run(ways => ways.saveWallet(who, { address, proof: sure }));
    },
    /** Opens the bank form, and answers the proof that finishes it. */
    form: async () => {
      const sure = await proof();
      return proofIn(await run(ways => ways.openBank(who, { back, proof: sure })));
    },
    finish: (sure: string) => run(ways => ways.finishBank(who, { proof: sure })),
    again: async (way: string, tryAgain?: boolean) => {
      const sure = await proof();
      return run(ways => ways.useAgain(who, { way, proof: sure, tryAgain }));
    },
    /** Every way they have, as the pages and the payday see it. */
    shown: () => request(() => waysOf(userId)),
    rows: () => db.payoutWay.findMany({ where: { userId }, orderBy: { addedAt: "asc" } }),
  };
}
function proofIn(answer: { outcome: string } | { outcome: string; proof: string }) {
  if (!("proof" in answer)) throw new Error("No proof: " + answer.outcome);
  return answer.proof;
}
/** Until someone waits for a lock. */
async function waiting() {
  for (const end = Date.now() + 5000; ; await Bun.sleep(5)) {
    const { rows } = await sql.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
    );
    if (rows[0]!.n > 0) return;
    if (Date.now() > end) throw new Error("Nobody waits");
  }
}
const mark = (id: string, said: Parameters<typeof markWay>[2]) => db.$transaction(tx => markWay(tx, id, said));
const bank = (token: string, last4 = "4410") => ({ check: "passed" as const, bank: { token, last4, country: "US" } });

it("saves nothing without a proof, or with an old one, another session's, another person's or another purpose's", async () => {
  const one = await person(),
    two = await person(),
    old = await one.proof();
  one.clock.advance(10 * MINUTE);
  const phone = proofIn(
    await request(() =>
      accountsOf(root, undefined, one.clock).credentials(
        { ...one.who, name: "", handle: null, ageBand: "adult", ageVerified: false, isMember: false, isStaff: false },
        ip,
        "current",
        key => (key === "password" ? password : ""),
      ),
    ),
  );
  const form = await one.form(),
    bad = [undefined, "", 7, "no", old, await one.proof(one.other.sessionId), await two.proof(), phone, form];
  for (const proof of bad) {
    expect(await one.run(ways => ways.saveWallet(one.who, { address: WALLET, proof })), String(proof)).toEqual({
      outcome: "expired",
    });
    expect(await one.run(ways => ways.openBank(one.who, { back, proof })), String(proof)).toEqual({
      outcome: "expired",
    });
    expect(await one.run(ways => ways.useAgain(one.who, { way: "any", proof })), String(proof)).toEqual({
      outcome: "expired",
    });
    expect(await one.run(ways => ways.confirm(one.who, { way: "any", proof })), String(proof)).toEqual({
      outcome: "expired",
    });
    // A session someone took opens no tax form in their name.
    expect(await one.run(ways => ways.openTax(one.who, { where: "us", back, proof })), String(proof)).toEqual({
      outcome: "expired",
    });
  }
  // A form that was never opened with a proof can't be finished, and the proof for a wallet doesn't finish one.
  for (const proof of [undefined, "", old, await one.proof(), phone])
    expect(await one.run(ways => ways.finishBank(one.who, { proof })), String(proof)).toEqual({ outcome: "expired" });
  expect(await one.run(ways => ways.finishBank(one.other, { proof: form }))).toEqual({ outcome: "expired" });
  expect(await one.rows()).toEqual([]);
});

it("saves a wallet whole for payday, and answers with its end and the payday it is for", async () => {
  const { userId, wallet, rows } = await person();
  expect(await wallet(` ${WALLET} `)).toEqual({
    outcome: "saved",
    kind: "usdc",
    last4: "eAed",
    from: "2026-12-15",
    told: true,
  });
  expect(await rows()).toMatchObject([
    { userId, kind: "usdc", address: WALLET, network: "Base", token: null, last4: "eAed", refusedAt: null },
  ]);
  const [shown] = await request(() => waysOf(userId));
  expect(Object.keys(shown ?? {}).sort()).toEqual([
    "addedAt",
    "confirmAskedAt",
    "confirmedAt",
    "id",
    "kind",
    "last4",
    "network",
    "refusedAt",
  ]);
});

it("takes nothing that isn't an address on the network it names, and doesn't count it as a change", async () => {
  const { who, run, proof, wallet, rows } = await person(),
    sure = await proof();
  for (let i = 0; i < 2; i++)
    for (const address of [
      undefined,
      null,
      7,
      "",
      "hello",
      WALLET.slice(0, -1),
      WALLET + "0",
      WALLET.slice(2),
      WALLET.replace("5", "g"),
      WALLET.replace("5", "6"),
      WALLET.replace("aAeb", "AAeb"),
      "0x" + "0".repeat(40),
      `${WALLET}\n${OTHER}`,
    ])
      expect(await run(ways => ways.saveWallet(who, { address, proof: sure })), String(address)).toEqual({
        outcome: "address",
      });
  expect(await rows()).toEqual([]);
  expect(await wallet(WALLET)).toMatchObject({ outcome: "saved" });
});

it("counts a way saved at the last moment before the 10th for this payday, and one at midnight for the next", async () => {
  const early = await person("2026-12-10T05:59:59.999Z"),
    late = await person("2026-12-10T06:00:00Z");
  expect([await early.wallet(WALLET), await late.wallet(WALLET)]).toMatchObject([
    { from: "2026-12-15" },
    { from: "2027-01-15" },
  ]);
  // The one from before stays, so this payday still has a way to go.
  early.clock.advance(1);
  expect(await early.wallet(OTHER)).toMatchObject({ outcome: "saved", from: "2027-01-15" });
  expect((await early.rows()).map(({ last4 }) => last4)).toEqual(["eAed", "d359"]);
});

it("adds the bank the provider has, once, however often its form is finished", async () => {
  const one = await person(undefined, { payouts: { person: async () => bank("bank-token-1") } });
  const opened = await one.run(async ways =>
    ways.openBank(one.who, { back, proof: proofIn(await ways.sure(one.who, ip, { password })) }),
  );
  expect(opened).toMatchObject({
    outcome: "form",
    url: "/studio/money/pay/test-form?" + new URLSearchParams({ form: "bank", back }),
  });
  const form = proofIn(opened);
  // The form took longer than the proof that opened it lasts.
  one.clock.advance(40 * MINUTE);
  const saved = { outcome: "saved", kind: "bank", last4: "4410", from: "2026-12-15", told: true } as const;
  expect(await Promise.all([one.finish(form), one.finish(form)])).toEqual([saved, saved]);
  expect(await one.finish(form)).toEqual(saved);
  expect(await one.rows()).toMatchObject([
    { kind: "bank", token: "bank-token-1", address: null, network: null, last4: "4410", country: "US" },
  ]);
  expect(await db.payoutPerson.findUnique({ where: { userId: one.userId } })).toMatchObject({
    check: "passed",
    tax: "none",
  });
});

it("keeps the ID check of a form that gave no bank, and says it isn't finished", async () => {
  const { userId, form, finish, rows } = await person(undefined, {
    payouts: { person: async () => ({ check: "waiting", bank: null }) },
  });
  expect(await finish(await form())).toEqual({ outcome: "unfinished" });
  expect(await rows()).toEqual([]);
  expect((await db.payoutPerson.findUniqueOrThrow({ where: { userId } })).check).toBe("waiting");
});

it("changes nothing while the provider is down, and picks up where it was once it's back", async () => {
  let up = false;
  const answer =
    <T>(value: T) =>
    async () => {
      if (!up) throw new Error("bank-token-9");
      return value;
    };
  const { who, run, form, proof, finish, rows } = await person(undefined, {
    payouts: { person: answer(bank("bank-token-9")), bankForm: async () => (up ? { url: "/form" } : { down: true }) },
    taxForms: { form: answer({ url: "/tax" }), state: answer({ state: "done" as const }) },
  });
  const error = spyOn(console, "error").mockImplementation(() => {});
  try {
    const sure = await proof();
    expect(await run(ways => ways.openBank(who, { back, proof: sure }))).toEqual({ outcome: "down" });
    expect(await run(ways => ways.openTax(who, { where: "us", back, proof: sure }))).toEqual({ outcome: "down" });
    expect(await run(ways => ways.look(who))).toEqual({ outcome: "down", check: true, tax: true });
    up = true;
    const opened = await form();
    up = false;
    expect(await finish(opened)).toEqual({ outcome: "down" });
    expect([await rows(), await db.payoutPerson.count({ where: { userId: who.userId } })]).toEqual([[], 0]);
    up = true;
    expect(await finish(opened)).toMatchObject({ outcome: "saved", last4: "4410" });
    expect(JSON.stringify(error.mock.calls)).not.toContain("bank-token");
  } finally {
    error.mockRestore();
  }
});

it("doesn't use a refused bank again until they say to try it again, whatever a form answers, and then keeps both", async () => {
  const one = await person(undefined, { payouts: { person: async () => bank("bank-token-2") } });
  await one.finish(await one.form());
  const [first] = await one.rows();
  if (!first) throw new Error("No bank");
  one.clock.advance(MINUTE);
  await one.wallet(WALLET);
  await db.payoutWay.update({ where: { id: first.id }, data: { refusedAt: new Date(one.clock.epochMs()) } });
  one.clock.advance(MINUTE);
  // It says which one, so the press that tries it again can name it.
  const no = { outcome: "refused", kind: "bank", last4: "4410", way: first.id } as const;
  expect(await one.again(first.id)).toEqual(no);
  // The form was left unfinished, so the provider answers with the bank it has. The wallet stays their choice.
  expect(await one.finish(await one.form())).toEqual(no);
  expect((await one.rows()).map(({ kind, refusedAt }) => [kind, !!refusedAt])).toEqual([
    ["bank", true],
    ["usdc", false],
  ]);
  // Only a plain yes is one, and it needs the proof every change does.
  const sure = await one.proof();
  for (const tryAgain of ["true", 1, {}])
    expect(await one.run(ways => ways.useAgain(one.who, { way: first.id, proof: sure, tryAgain }))).toMatchObject({
      outcome: "refused",
    });
  expect(await one.run(ways => ways.useAgain(one.who, { way: first.id, proof: "", tryAgain: true }))).toEqual({
    outcome: "expired",
  });
  // The press is a new row, and the refused one stays as it was.
  expect(await one.again(first.id, true)).toMatchObject({ outcome: "saved", kind: "bank", last4: "4410" });
  expect((await one.rows()).map(({ kind, refusedAt }) => [kind, !!refusedAt])).toEqual([
    ["bank", true],
    ["usdc", false],
    ["bank", false],
  ]);
  // Its older row names a bank that works again.
  one.clock.advance(MINUTE);
  await one.wallet(WALLET);
  one.clock.advance(MINUTE);
  expect(await one.again(first.id)).toMatchObject({ outcome: "saved", kind: "bank", last4: "4410" });
});

it("saves nothing when a form is left and their only bank said no, but does save another bank", async () => {
  let token = "bank-token-8",
    check: "waiting" | "passed" = "passed";
  const one = await person(undefined, { payouts: { person: async () => ({ ...bank(token), check }) } });
  await one.finish(await one.form());
  const [first] = await one.rows(),
    at = new Date(one.clock.epochMs());
  await mark(first!.id, { refusedAt: at });
  one.clock.advance(MINUTE);
  check = "waiting";
  expect(await one.finish(await one.form())).toMatchObject({ outcome: "refused" });
  expect((await one.rows()).map(({ id, refusedAt }) => [id, refusedAt])).toEqual([[first!.id, at]]);
  // What the provider said about the ID check is kept all the same.
  expect(await db.payoutPerson.findUnique({ where: { userId: one.userId } })).toMatchObject({ check: "waiting" });
  token = "bank-token-8b";
  expect(await one.finish(await one.form())).toMatchObject({ outcome: "saved", kind: "bank" });
  expect((await one.rows()).map(row => [row.token, !!row.refusedAt])).toEqual([
    ["bank-token-8", true],
    ["bank-token-8b", false],
  ]);
});

it("never lets a bank form that is finished late, or left unfinished, undo a later choice", async () => {
  // The provider answers with the bank it has, whatever became of the form.
  const one = await person(undefined, { payouts: { person: async () => bank("bank-token-4") } }),
    first = await one.form();
  expect(await one.finish(first)).toMatchObject({ outcome: "saved", kind: "bank" });
  one.clock.advance(MINUTE);
  await one.wallet(WALLET);
  one.clock.advance(MINUTE);
  const [old] = await one.rows(),
    older = { outcome: "older", kind: "bank", last4: "4410", way: old!.id } as const;
  expect(await one.finish(first)).toEqual(older);
  const unfinished = await one.form();
  expect(await one.finish(unfinished)).toEqual(older);
  expect((await one.shown()).map(({ kind }) => kind)).toEqual(["usdc", "bank"]);

  // Going back to it is a press of its own, and then the form has nothing to add.
  expect(await one.again(old!.id)).toMatchObject({ outcome: "saved", kind: "bank" });
  expect(await one.finish(unfinished)).toMatchObject({ outcome: "saved", kind: "bank" });
  expect((await one.shown()).map(({ kind }) => kind)).toEqual(["bank", "usdc", "bank"]);
});

it("marks every row of a bank that said no, so no later payday uses it", async () => {
  const one = await person("2026-11-20T18:00:00Z", { payouts: { person: async () => bank("bank-token-5") } });
  await one.finish(await one.form());
  one.clock.advance(MINUTE);
  await one.wallet(WALLET);
  one.clock.advance(MINUTE);
  const [first, wallet] = await one.rows(),
    at = new Date("2026-12-16T12:00:00Z");
  await one.again(first!.id);
  // The payout was listed with the first row, and the newest is the one January would use.
  expect(await mark(first!.id, { refusedAt: at })).toBe(true);
  expect((await one.rows()).map(({ kind, refusedAt }) => [kind, refusedAt])).toEqual([
    ["bank", at],
    ["usdc", null],
    ["bank", at],
  ]);
  expect(await one.again(first!.id)).toMatchObject({ outcome: "refused" });
  const payee = {
    off: false,
    onHold: false,
    inFlight: false,
    owedCents: 5000n,
    under18: false,
    check: "passed",
    tax: "done",
    leaving: false,
    refusedTwice: false,
  } as const;
  expect(payState({ ...payee, ways: await one.shown() }, toMonth("2026-12"))).toBe("bank-no");

  // The form changes nothing about it. "Try this bank again" starts afresh, and a second word about the old payout doesn't move the day of the first.
  one.clock.advance(MINUTE);
  expect(await one.finish(await one.form())).toMatchObject({ outcome: "refused" });
  expect(payState({ ...payee, ways: await one.shown() }, toMonth("2026-12"))).toBe("bank-no");
  await one.again(first!.id, true);
  expect(payState({ ...payee, ways: await one.shown() }, toMonth("2026-12"))).toBe("ready");
  expect(await mark(wallet!.id, { refusedAt: at })).toBe(true);
  expect(await mark(wallet!.id, { refusedAt: new Date(+at + 1) })).toBe(false);
  expect(await mark("nothing", { refusedAt: at })).toBe(false);
});

it("sees a refusal that is being written while they go back to that bank", async () => {
  const one = await person(undefined, { payouts: { person: async () => bank("bank-token-6") } });
  await one.finish(await one.form());
  one.clock.advance(MINUTE);
  await one.wallet(WALLET);
  const [first] = await one.rows();
  let going!: ReturnType<typeof one.again>;
  await db.$transaction(
    async tx => {
      await markWay(tx, first!.id, { refusedAt: new Date(one.clock.epochMs()) });
      going = one.again(first!.id);
      void going.catch(() => {});
      await waiting();
    },
    { timeout: 30_000 },
  );
  expect(await going).toMatchObject({ outcome: "refused" });
  expect(await one.rows()).toHaveLength(2);
});

it("takes a question from staff along when the wallet is typed again, and one yes answers it on every row", async () => {
  const one = await person(),
    asked = new Date(one.clock.epochMs());
  await one.wallet(WALLET);
  const [first] = await one.rows();
  expect(await mark(first!.id, { confirmAskedAt: asked })).toBe(true);
  one.clock.advance(MINUTE);
  await one.wallet(OTHER);
  one.clock.advance(MINUTE);
  await one.wallet(WALLET.toLowerCase());
  expect((await one.rows()).map(({ confirmAskedAt, confirmedAt }) => [confirmAskedAt, confirmedAt])).toEqual([
    [asked, null],
    [null, null],
    [asked, null],
  ]);
  const latest = (await one.rows()).at(-1)!,
    proof = await one.proof(),
    now = new Date(one.clock.epochMs());
  expect(await one.run(ways => ways.confirm(one.who, { way: latest.id, proof }))).toEqual({ outcome: "confirmed" });
  expect((await one.rows()).map(({ confirmedAt }) => confirmedAt)).toEqual([now, null, now]);
});

it("dates a way when it is saved and not when it was pressed, and always after the one before", async () => {
  const one = await person("2026-12-10T05:59:30Z"),
    proof = await one.proof(),
    save = (address: string) => one.run(ways => ways.saveWallet(one.who, { address, proof }));
  let saving!: ReturnType<typeof save>;
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${one.userId} FOR UPDATE`;
      saving = save(WALLET);
      void saving.catch(() => {});
      await waiting();
      one.clock.advance(MINUTE);
    },
    { timeout: 30_000 },
  );
  // Pressed before midnight and saved after it.
  expect(await saving).toMatchObject({ outcome: "saved", from: "2027-01-15" });
  expect(await save(OTHER)).toMatchObject({ outcome: "saved" });
  const now = one.clock.epochMs();
  expect((await one.shown()).map(({ last4, addedAt }) => [last4, +addedAt])).toEqual([
    ["d359", now + 1],
    ["eAed", now],
  ]);
});

it("goes back to a wallet of their own only, and a question about it stays open", async () => {
  const one = await person(),
    two = await person();
  await one.wallet(WALLET);
  await two.wallet(OTHER);
  const [mine] = await one.rows(),
    [theirs] = await two.rows(),
    asked = new Date(one.clock.epochMs());
  if (!mine || !theirs) throw new Error("No wallets");
  await db.payoutWay.update({ where: { id: mine.id }, data: { confirmAskedAt: asked } });
  one.clock.advance(MINUTE);
  await one.wallet(OTHER);
  one.clock.advance(MINUTE);
  const proof = await one.proof(),
    use = (way: unknown) => one.run(ways => ways.useAgain(one.who, { way, proof }));
  for (const way of [theirs.id, "nothing", undefined])
    expect(await use(way), String(way)).toEqual({ outcome: "missing" });
  expect(await use(mine.id)).toMatchObject({ outcome: "saved", last4: "eAed" });
  const latest = (await one.rows()).at(-1);
  expect(latest).toMatchObject({ address: WALLET, confirmAskedAt: asked, confirmedAt: null });
  expect(latest?.id).not.toBe(mine.id);
  // The one they have already is no change.
  expect(await use(latest?.id)).toMatchObject({ outcome: "saved" });
  expect(await one.rows()).toHaveLength(3);
});

it("confirms the wallet they were shown, when someone asked, and no one else's", async () => {
  const one = await person(),
    two = await person();
  await one.wallet(WALLET);
  const [way] = await one.rows();
  if (!way) throw new Error("No wallet");
  const confirm = async (by: typeof one) => {
    const proof = await by.proof();
    return by.run(ways => ways.confirm(by.who, { way: way.id, proof }));
  };
  expect(await confirm(one)).toEqual({ outcome: "missing" });
  await db.payoutWay.update({ where: { id: way.id }, data: { confirmAskedAt: new Date(one.clock.epochMs()) } });
  expect(await confirm(two)).toEqual({ outcome: "missing" });
  expect((await one.rows())[0]?.confirmedAt).toBeNull();
  expect(await confirm(one)).toEqual({ outcome: "confirmed" });
  expect((await one.rows())[0]?.confirmedAt).toEqual(new Date(one.clock.epochMs()));
});

it("shows a wallet whole only to its owner, and only while staff ask about it", async () => {
  const one = await person(),
    two = await person(),
    page = (by: typeof one) => request(() => payPage(by.userId, by.clock));
  await one.wallet(WALLET);
  await two.wallet(OTHER);
  const [way] = await one.rows();
  expect(JSON.stringify(await page(one))).not.toContain(WALLET);
  await db.payoutWay.update({ where: { id: way!.id }, data: { confirmAskedAt: new Date(one.clock.epochMs()) } });
  expect((await page(one)).ask).toEqual({ way: way!.id, address: WALLET, first: true });
  expect((await page(two)).ask).toBeNull();
  const proof = await one.proof();
  expect(await one.run(ways => ways.confirm(one.who, { way: way!.id, proof }))).toEqual({ outcome: "confirmed" });
  expect(await page(one)).toMatchObject({
    ask: null,
    state: "check-no",
    now: "usdc",
    bank: null,
    wallet: { way: way!.id, kind: "usdc", last4: "eAed", refused: false },
  });
});

it("opens no form that asks who they are, and promises no payday, before they are 18", async () => {
  const opened: string[] = [];
  const ports: Ports = {
    payouts: {
      bankForm: async (_, back) => {
        opened.push("bank");
        return { url: "https://example.test" + back };
      },
    },
    taxForms: {
      form: async () => {
        opened.push("tax");
        return { url: "https://example.test/tax" };
      },
    },
  };
  // One turns 18 on 5 December. The other never said when they were born.
  const teen = await person(undefined, ports, new Date("2026-12-05T00:00:00Z")),
    unknown = await person(undefined, ports, null);
  const tries = async (one: typeof teen) => {
    const proof = await one.proof();
    return [
      await one.run(ways => ways.openBank(one.who, { back, proof })),
      await one.run(ways => ways.openTax(one.who, { where: "us", back, proof })),
    ].map(({ outcome }) => outcome);
  };
  const page = (one: typeof teen) => request(() => payPage(one.userId, one.clock));
  for (const one of [teen, unknown]) {
    expect(await tries(one)).toEqual(["young", "young"]);
    // A wallet asks nobody who they are, so it can be saved already.
    expect(await one.wallet(WALLET)).toMatchObject({ outcome: "saved" });
    expect(await page(one)).toMatchObject({ state: "under-18", now: "usdc", next: null, set: null });
    expect(await request(() => taxForm(one.userId, one.clock))).toEqual({ state: "none", where: null, young: true });
  }
  expect(opened).toEqual([]);
  expect(await db.payoutPerson.count({ where: { userId: { in: [teen.userId, unknown.userId] } } })).toBe(0);
  teen.clock.advance(6 * 86_400_000);
  expect((await page(teen)).state).toBe("check-no");
  expect(await tries(teen)).toEqual(["form", "form"]);
  expect(opened).toEqual(["bank", "tax"]);
});

it("changes nothing for a session that was ended, or an account that is leaving, while the provider was asked", async () => {
  let meanwhile = async () => {};
  const ports = {
    payouts: {
      person: async () => {
        await meanwhile();
        return bank("bank-token-3");
      },
    },
  };
  const out = await person(undefined, ports),
    leaving = await person(undefined, ports);
  const forms = [await out.form(), await leaving.form()] as const;
  meanwhile = async () => {
    await db.session.delete({ where: { id: out.who.sessionId } });
  };
  expect(await out.finish(forms[0])).toEqual({ outcome: "gone" });
  meanwhile = async () => {
    await db.user.update({ where: { id: leaving.userId }, data: { status: "pending_deletion" } });
  };
  expect(await leaving.finish(forms[1])).toEqual({ outcome: "gone" });
  expect(await db.payoutWay.count({ where: { userId: { in: [out.userId, leaving.userId] } } })).toBe(0);
  expect(await db.payoutPerson.count({ where: { userId: { in: [out.userId, leaving.userId] } } })).toBe(0);
});

it("saves no bank when the password changed while the provider was asked", async () => {
  let meanwhile = async () => {};
  const one = await person(undefined, {
      payouts: {
        person: async () => {
          await meanwhile();
          return bank("bank-token-7");
        },
      },
    }),
    form = await one.form();
  meanwhile = async () => {
    await db.account.updateMany({ where: { userId: one.userId }, data: { password: "another hash" } });
  };
  expect(await one.finish(form)).toEqual({ outcome: "expired" });
  expect(await one.rows()).toEqual([]);
});

it("answers gone to every press of an account that has just started to leave", async () => {
  const one = await person(),
    { who } = one,
    form = await one.form(),
    proof = await one.proof();
  await db.user.update({ where: { id: one.userId }, data: { status: "pending_deletion" } });
  const answers = await one.run(ways =>
    Promise.all([
      ways.sure(who, ip, { password }),
      ways.saveWallet(who, { address: WALLET, proof }),
      ways.openBank(who, { back, proof }),
      ways.finishBank(who, { proof: form }),
      ways.useAgain(who, { way: "any", proof }),
      ways.confirm(who, { way: "any", proof }),
      ways.openTax(who, { where: "us", back, proof }),
      ways.look(who),
    ]),
  );
  expect<unknown>(answers).toEqual(answers.map(() => ({ outcome: "gone" })));
});

it("keeps pay going while a changed tax form is checked, and stops it only for one to fix", async () => {
  let state: "none" | "done" | "fix" = "none";
  const { who, run, proof } = await person(undefined, { taxForms: { state: async () => ({ state }) } }),
    sure = await proof();
  expect(await run(ways => ways.openTax(who, { where: "other", back, proof: sure }))).toEqual({
    outcome: "form",
    url: "/studio/money/pay/test-form?" + new URLSearchParams({ form: "tax", where: "other", back }),
  });
  for (const [says, kept] of [
    ["none", "none"],
    ["done", "done"],
    ["none", "done"],
    ["fix", "fix"],
    ["done", "done"],
  ] as const) {
    state = says;
    expect(await run(ways => ways.look(who)), says).toEqual({
      outcome: "known",
      check: "none",
      tax: kept,
      taxWhere: "other",
    });
    expect(await request(() => taxForm(who.userId)), says).toEqual({ state: kept, where: "other", young: false });
  }
});

it("reads back what the test form wrote, through the same press as a real form", async () => {
  const { who, run, form, finish, again, rows } = await person(),
    opened = await form();
  const fill = () =>
    run(ways =>
      ways.fillTestForm(who, {
        check: "passed",
        tax: "done",
        bank: { token: "fake-bank:refused", last4: "0001", country: "US" },
      }),
    );
  expect(await fill()).toEqual({ outcome: "saved" });
  expect(await finish(opened)).toMatchObject({ outcome: "saved", kind: "bank", last4: "0001" });
  // The fake's memory is that row, so there was nothing to add. Once the bank is refused, no form saves it, and only the press does.
  const [first] = await rows();
  expect(await rows()).toHaveLength(1);
  await mark(first!.id, { refusedAt: new Date() });
  expect(await fill()).toEqual({ outcome: "saved" });
  expect(await finish(opened)).toMatchObject({ outcome: "refused" });
  expect(await rows()).toHaveLength(1);
  expect(await again(first!.id, true)).toMatchObject({ outcome: "saved", kind: "bank", last4: "0001" });
  expect((await rows()).map(({ token, refusedAt }) => [token, !!refusedAt])).toEqual([
    ["fake-bank:refused", true],
    ["fake-bank:refused", false],
  ]);
  expect(await run(ways => ways.look(who))).toEqual({ outcome: "known", check: "passed", tax: "done", taxWhere: null });
});

it("takes ten changes an hour", async () => {
  const { who, clock, run, proof, rows } = await person(),
    sure = await proof(),
    save = (address: string) => run(ways => ways.saveWallet(who, { address, proof: sure }));
  for (let i = 0; i < 10; i++) {
    clock.advance(1);
    expect(await save(i % 2 ? WALLET : OTHER)).toMatchObject({ outcome: "saved" });
  }
  expect(await save(THIRD)).toEqual({ outcome: "many" });
  expect(await rows()).toHaveLength(10);
  // Nor is a bank form opened that could save an eleventh.
  expect(await run(ways => ways.openBank(who, { back, proof: sure }))).toEqual({ outcome: "many" });
  clock.advance(60 * MINUTE);
  const fresh = await proof();
  expect(await run(ways => ways.saveWallet(who, { address: THIRD, proof: fresh }))).toMatchObject({ outcome: "saved" });
});

it("counts a bank as a change once it is saved, and forms that are opened and finished on their own", async () => {
  let token = "bank-token-a";
  const one = await person(undefined, { payouts: { person: async () => bank(token) } }),
    { who, run } = one,
    sure = await one.proof(),
    open = () => run(ways => ways.openBank(who, { back, proof: sure }));
  const opened = proofIn(await open());
  for (let i = 1; i < 20; i++) expect(await open()).toMatchObject({ outcome: "form" });
  expect(await open()).toEqual({ outcome: "many" });
  // Twenty forms were opened and two banks saved, so eight changes are left.
  expect(await one.finish(opened)).toMatchObject({ outcome: "saved" });
  token = "bank-token-b";
  for (let i = 1; i < 30; i++) expect(await one.finish(opened)).toMatchObject({ outcome: "saved" });
  expect(await one.finish(opened)).toEqual({ outcome: "many" });
  expect(await run(ways => ways.look(who))).toMatchObject({ outcome: "known" });
  for (let i = 0; i < 8; i++)
    expect(await run(ways => ways.saveWallet(who, { address: i % 2 ? WALLET : OTHER, proof: sure }))).toMatchObject({
      outcome: "saved",
    });
  expect(await run(ways => ways.saveWallet(who, { address: WALLET, proof: sure }))).toEqual({ outcome: "many" });
});

it("counts tax forms on their own, twenty an hour, so looking never uses them up", async () => {
  const { who, run, proof } = await person(),
    sure = await proof(),
    open = () => run(ways => ways.openTax(who, { where: "us", back, proof: sure }));
  for (let i = 0; i < 60; i++) expect(await run(ways => ways.look(who))).toMatchObject({ outcome: "known" });
  expect(await run(ways => ways.look(who))).toEqual({ outcome: "many" });
  for (let i = 0; i < 20; i++) expect(await open()).toMatchObject({ outcome: "form" });
  expect(await open()).toEqual({ outcome: "many" });
});

it("puts no address and no token in an error or a log, even when the database does", async () => {
  const one = await person(undefined, { payouts: { person: async () => bank("bank-token-secret") } }),
    form = await one.form(),
    proof = await one.proof();
  const logs = (["log", "info", "warn", "error"] as const).map(name =>
    spyOn(console, name).mockImplementation(() => {}),
  );
  await sql.query(`CREATE FUNCTION tell_all() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'refused % %', NEW.address, NEW.token; END $$;
    CREATE TRIGGER tell_all BEFORE INSERT ON "PayoutWay" FOR EACH ROW EXECUTE FUNCTION tell_all()`);
  try {
    const failures = await Promise.allSettled([
      one.run(ways => ways.saveWallet(one.who, { address: WALLET, proof })),
      one.finish(form),
    ]);
    for (const failure of failures) {
      const reason: unknown = failure.status === "rejected" ? failure.reason : null;
      if (!(reason instanceof Error)) throw new Error("It was saved");
      expect(reason.message).toMatch(/^How someone is paid could not be saved: (?:unknown|P\d{4})$/);
      expect([
        reason.cause,
        Bun.inspect(reason).includes(WALLET),
        Bun.inspect(reason).includes("bank-token-secret"),
      ]).toEqual([undefined, false, false]);
    }
    const written = JSON.stringify(logs.flatMap(log => log.mock.calls));
    for (const secret of [WALLET, "bank-token-secret"]) expect(written).not.toContain(secret);
  } finally {
    for (const log of logs) log.mockRestore();
    await sql.query(`DROP TRIGGER tell_all ON "PayoutWay"; DROP FUNCTION tell_all()`);
  }
  // What failed left nothing behind, the ID check either.
  expect([await one.rows(), await db.payoutPerson.count({ where: { userId: one.userId } })]).toEqual([[], 0]);
});
