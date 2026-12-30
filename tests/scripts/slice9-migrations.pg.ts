import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { audit, fingerprint, oneByOne, statementsOf, undone, values, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
const rollback = (folder: string) => readFileSync(`tests/scripts/rollback/${folder.replace(/^\d+_/, "")}.sql`, "utf8");
/** Found by name, so a new date changes nothing here. */
const named = (name: string) => {
  const folder = folders.find(found => found.endsWith(`_slice9_${name}`));
  if (!folder) throw new Error(`No migration is called slice9_${name}`);
  return folder;
};

const kit = named("kit"),
  store = named("store"),
  money = named("membership_money");
const units = [kit, store, money];
/** Each table after the ones it points at. */
const tablesOf: Record<string, string[]> = {
  [kit]: ["AchievementDraft", "GameSignal", "PlayerStat", "PlayerEvent"],
  [store]: ["GameExtra", "ExtraDraft", "ExtraCheckout", "ExtraPurchase", "ListingCheck", "GameStoreOff"],
  [money]: ["MembershipCharge", "MembershipRefundIntent", "MembershipRefund"],
};
const tables = units.flatMap(unit => tablesOf[unit]!);
const appendOnly = ["ExtraPurchase", "ListingCheck", "MembershipCharge", "MembershipRefund"];
const enums: Record<string, string[]> = {
  DraftState: ["draft", "waiting", "sent_back"],
  SignalKind: ["stat", "event"],
  ExtraKind: ["keep", "pass"],
  ExtraCheckoutState: ["open", "paying", "paid", "closed"],
  ListingKind: ["extra", "achievement"],
  ListingDecision: ["accepted", "sent_back"],
};

/** Unique keys that only a foreign key needs. Each starts with the row's id, so no row can break one without breaking the primary key. */
const targets = [
  "GameExtra_id_gameId_key",
  "ExtraCheckout_id_userId_extraId_priceCents_key",
  "MembershipCharge_id_userId_cents_key",
];

/** What the Worker of one version back writes, for one person. */
const olderWrites = (user: string) => `
  INSERT INTO "PremiumMembership" (id,"userId",provider,"providerSubscriptionId",plan,state,"currentPeriodEnd","updatedAt")
    VALUES ('join-${user}','${user}','fake','sub-${user}','monthly','active',now()+interval '30 days',now());
  INSERT INTO "PlayerAchievement" (id,"achievementId","userId") VALUES ('earned-${user}','star','${user}');
  INSERT INTO "WebhookInbox" (id,"deliveryId",provider,payload,"receivedAt","updatedAt") VALUES ('event-${user}','event-${user}','fake','{}',now(),now());
`;
const existing = `
  INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['maker','player']) AS id;
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','testorbit2','test-orbit','maker','Orbit',now());
  INSERT INTO "GameAchievement" (id,"gameId",code,title,description,position,"updatedAt") VALUES ('star','g','star','Star','Find it',0,now());
  ${olderWrites("player")}
`;

/** One good row for each new table, as SQL. */
const good: Record<string, Record<string, string>> = {
  AchievementDraft: { id: "'a'", gameId: "'g'", code: "'first-star'", title: "'First star'", updatedAt: "now()" },
  GameSignal: { id: "'s'", gameId: "'g'", kind: "'stat'", code: "'best-time'", name: "'Best time'" },
  PlayerStat: { signalId: "'s'", userId: "'player'", best: "1", at: "now()" },
  PlayerEvent: { signalId: "'s'", userId: "'player'", day: "'2026-12-25'" },
  GameExtra: {
    id: "'e'",
    gameId: "'g'",
    code: "'red-hat'",
    kind: "'keep'",
    name: "'Red hat'",
    says: "'A hat'",
    priceCents: "299",
    version: "1",
    position: "0",
    acceptedAt: "now()",
    updatedAt: "now()",
  },
  ExtraDraft: { id: "'d'", gameId: "'g'", kind: "'keep'", updatedAt: "now()" },
  ExtraCheckout: {
    id: "'c'",
    userId: "'player'",
    extraId: "'e'",
    extraVersion: "1",
    priceCents: "299",
    provider: "'fake'",
    openedAt: "now()",
  },
  ExtraPurchase: {
    id: "'p'",
    userId: "'player'",
    extraId: "'e'",
    gameId: "'g'",
    makerUserId: "'maker'",
    checkoutId: "'c'",
    provider: "'fake'",
    providerPaymentId: "'pay'",
    priceCents: "299",
    boughtAt: "now()",
  },
  ListingCheck: {
    id: "'l'",
    gameId: "'g'",
    kind: "'extra'",
    listingId: "'d'",
    code: "'red-hat'",
    version: "1",
    decision: "'accepted'",
    byId: "'staff'",
    at: "now()",
  },
  GameStoreOff: { gameId: "'g'", why: "'Broken'", byId: "'staff'", at: "now()" },
  MembershipCharge: {
    id: "'m'",
    userId: "'player'",
    provider: "'fake'",
    providerPaymentId: "'pay'",
    cents: "599",
    periodStart: "now()",
    periodEnd: "now()+interval '30 days'",
    paidAt: "now()",
  },
  MembershipRefundIntent: { id: "'i'", chargeId: "'m'", line: "'{}'", askedAt: "now()" },
  MembershipRefund: { id: "'r'", chargeId: "'m'", userId: "'player'", cents: "599", at: "now()" },
};
/** The new table a row can't go in without. */
const needs: Record<string, string> = {
  PlayerStat: "GameSignal",
  PlayerEvent: "GameSignal",
  ExtraCheckout: "GameExtra",
  ExtraPurchase: "ExtraCheckout",
  MembershipRefundIntent: "MembershipCharge",
  MembershipRefund: "MembershipCharge",
};
type Change = Record<string, string>;
const row = (table: string, change: Change = {}) => {
  const columns = { ...good[table], ...change };
  return `INSERT INTO "${table}" (${Object.keys(columns)
    .map(name => `"${name}"`)
    .join(",")}) VALUES (${Object.values(columns).join(",")});`;
};
/** The row, behind the rows it needs. */
const withNeeds = (table: string, change: Change = {}): string =>
  (needs[table] ? withNeeds(needs[table]) : "") + row(table, change);

/** Each rule, with SQL it refuses and SQL beside it that goes in. */
function rules(): [constraint: string, bad: string, fine: string][] {
  const long = (length: number) => `repeat('é',${length})`,
    code = (length: number) => `repeat('a',${length})`;
  /** One table's CHECK, by the change that breaks it and the one that doesn't. */
  const check = (table: string, name: string, bad: Change, fine: Change = {}): [string, string, string] => [
    `${table}_${name}_check`,
    withNeeds(table, bad),
    withNeeds(table, fine),
  ];
  const codes = ["AchievementDraft", "GameSignal", "GameExtra", "ExtraDraft"].flatMap(table =>
    ["'Red hat'", "'red--hat'", "'-red'", "''", code(41)].map(bad =>
      check(table, "code", { code: bad }, { code: code(40) }),
    ),
  );
  const shared = ["GameExtra", "ExtraDraft"].flatMap(table => [
    check(table, "words", { name: long(41) }, { name: long(40) }),
    check(table, "words", { says: long(301) }, { says: long(300) }),
    check(table, "words", { name: "''" }),
    ...["0", "100", "4999"].map(bad => check(table, "priceCents", { priceCents: bad }, { priceCents: "3999" })),
  ]);

  const sentAchievement = { state: "'waiting'", description: "'Find it'", sentAt: "now()" };
  const sentExtra = {
    state: "'waiting'",
    code: "'red-hat'",
    name: "'Red hat'",
    says: "'A hat'",
    priceCents: "299",
    sentAt: "now()",
  };
  const without = (sent: Change) =>
    Object.keys(sent)
      .filter(name => name !== "state")
      .map(name => ({ ...sent, [name]: "NULL" }));
  const pass = { kind: "'pass'", lastDay: "'2099-12-31'" },
    paying = { state: "'paying'", providerSessionId: "'one'" };

  const twice = (table: string, same: Change, other: Change): [bad: string, fine: string] => [
    withNeeds(table) + row(table, same),
    withNeeds(table) + row(table, other),
  ];
  /** A second person's checkout, and a purchase that belongs to it. */
  const purchase = (change: Change) =>
    withNeeds("ExtraPurchase") +
    row("ExtraCheckout", { id: "'c2'", userId: "'maker'" }) +
    row("ExtraPurchase", { id: "'p2'", userId: "'maker'", checkoutId: "'c2'", providerPaymentId: "'pay2'", ...change });
  const checkout = (change: Change) => withNeeds("ExtraCheckout") + row("ExtraCheckout", { id: "'c2'", ...change });
  const session = (other: string) =>
    withNeeds("ExtraCheckout", { providerSessionId: "'one'" }) +
    row("ExtraCheckout", { id: "'c2'", userId: "'maker'", providerSessionId: other });
  const changes =
    (table: string, column: string, to: string, prefix = "") =>
    (other: string) =>
      prefix + row(table, { [column]: to }) + row(table, { id: "'2'", code: "'other'", [column]: other });
  const otherGame = `INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g2','testorbit3','test-orbit-2','maker','Orbit 2',now());`;
  const otherExtra = row("GameExtra", { id: "'e2'", code: "'other'" });
  /** A foreign key, by a change that names something other than what the row points at. */
  const link = (table: string, columns: string, bad: Change, first = ""): [string, string, string] => [
    `${table}_${columns}_fkey`,
    first + withNeeds(table, bad),
    withNeeds(table),
  ];
  const starDraft = changes("AchievementDraft", "achievementId", "'star'"),
    extraDraft = changes("ExtraDraft", "extraId", "'e'", row("GameExtra"));

  return [
    ...codes,
    ...shared,
    check("AchievementDraft", "words", { title: long(41) }, { title: long(40) }),
    check("AchievementDraft", "words", { title: "''" }),
    check("AchievementDraft", "words", { description: long(81) }, { description: long(80) }),
    ...without(sentAchievement).map(bad => check("AchievementDraft", "sent", bad, sentAchievement)),
    check("GameSignal", "name", { name: long(41) }, { name: long(40) }),
    check("PlayerStat", "best", { best: "1000000001" }, { best: "1000000000" }),
    check("PlayerStat", "best", { best: "-1000000001" }, { best: "-1000000000" }),
    check("PlayerEvent", "times", { times: "0" }, { times: "2" }),
    check("GameExtra", "lastDay", { kind: "'pass'" }, pass),
    check("GameExtra", "lastDay", { lastDay: "'2099-12-31'" }),
    ...without(sentExtra).map(bad => check("ExtraDraft", "sent", bad, sentExtra)),
    check(
      "ExtraDraft",
      "sent",
      { ...sentExtra, state: "'sent_back'", kind: "'pass'" },
      { ...sentExtra, ...pass, state: "'sent_back'" },
    ),
    check("ExtraCheckout", "provider", { provider: "'stripe'" }, { provider: "'coinflow'" }),
    check("ExtraCheckout", "numbers", { priceCents: "0" }, { priceCents: "1" }),
    check("ExtraCheckout", "numbers", { attempt: "0" }, { attempt: "2" }),
    check("ExtraCheckout", "session", { state: "'paying'" }, paying),
    check("ExtraCheckout", "session", { state: "'paid'", paidAt: "now()" }, { state: "'closed'" }),
    check("ExtraCheckout", "paidAt", { ...paying, state: "'paid'" }, { ...paying, state: "'paid'", paidAt: "now()" }),
    check("ExtraCheckout", "paidAt", { paidAt: "now()" }),
    check("ExtraPurchase", "provider", { provider: "'stripe'" }, { provider: "'coinflow'" }),
    check("ExtraPurchase", "priceCents", { priceCents: "0" }),
    check("ListingCheck", "note", { note: long(501) }, { note: long(500) }),
    check("MembershipCharge", "provider", { provider: "'stripe'" }, { provider: "'coinflow'" }),
    check("MembershipCharge", "cents", { cents: "0" }, { cents: "1" }),
    check("MembershipCharge", "period", { periodEnd: "now()" }, { periodEnd: "now()+interval '1 second'" }),
    check("MembershipCharge", "period", { periodEnd: "now()-interval '1 day'" }),
    check("MembershipRefund", "cents", { cents: "0" }),

    ["AchievementDraft_gameId_code_key", ...twice("AchievementDraft", { id: "'2'" }, { id: "'2'", code: "'other'" })],
    ["AchievementDraft_achievementId_key", starDraft("'star'"), starDraft("NULL")],
    ["GameSignal_gameId_kind_code_key", ...twice("GameSignal", { id: "'2'" }, { id: "'2'", kind: "'event'" })],
    ["PlayerStat_pkey", ...twice("PlayerStat", {}, { userId: "'maker'" })],
    ["PlayerEvent_pkey", ...twice("PlayerEvent", {}, { day: "'2026-12-26'" })],
    ["GameExtra_gameId_code_key", ...twice("GameExtra", { id: "'2'" }, { id: "'2'", code: "'other'" })],
    // Two that have no code yet are fine.
    [
      "ExtraDraft_gameId_code_key",
      row("ExtraDraft", { code: "'one'" }) + row("ExtraDraft", { id: "'2'", code: "'one'" }),
      row("ExtraDraft") + row("ExtraDraft", { id: "'2'" }),
    ],
    ["ExtraDraft_extraId_key", extraDraft("'e'"), extraDraft("NULL")],
    ["ExtraCheckout_started_key", checkout({}), checkout({ state: "'closed'" })],
    ["ExtraCheckout_started_key", checkout(paying), checkout({ ...paying, state: "'paid'", paidAt: "now()" })],
    [
      "ExtraCheckout_started_key",
      withNeeds("ExtraCheckout", paying) + row("ExtraCheckout", { id: "'c2'" }),
      checkout({ userId: "'maker'" }),
    ],
    ["ExtraCheckout_providerSessionId_key", session("'one'"), session("'two'")],
    ["ExtraPurchase_userId_extraId_key", purchase({ userId: "'player'" }), purchase({})],
    ["ExtraPurchase_checkoutId_key", purchase({ checkoutId: "'c'" }), purchase({})],
    ["ExtraPurchase_providerPaymentId_key", purchase({ providerPaymentId: "'pay'" }), purchase({})],
    // What a sale and a refund copy from this slice's own tables is what stands there.
    link("ExtraPurchase", "extraId_gameId", { gameId: "'g2'" }, otherGame),
    link("ExtraPurchase", "checkoutId_userId_extraId_priceCents", { userId: "'maker'" }),
    link("ExtraPurchase", "checkoutId_userId_extraId_priceCents", { extraId: "'e2'" }, otherExtra),
    link("ExtraPurchase", "checkoutId_userId_extraId_priceCents", { priceCents: "199" }),
    link("ExtraPurchase", "makerUserId", { makerUserId: "'nobody'" }),
    link("MembershipRefund", "chargeId_userId_cents", { userId: "'maker'" }),
    link("MembershipRefund", "chargeId_userId_cents", { cents: "1" }),
    ["ListingCheck_listingId_version_key", ...twice("ListingCheck", { id: "'2'" }, { id: "'2'", version: "2" })],
    ["GameStoreOff_pkey", row("GameStoreOff") + row("GameStoreOff"), row("GameStoreOff")],
    [
      "MembershipCharge_providerPaymentId_key",
      ...twice("MembershipCharge", { id: "'2'" }, { id: "'2'", providerPaymentId: "'pay2'" }),
    ],
    [
      "MembershipRefundIntent_chargeId_key",
      withNeeds("MembershipRefundIntent") + row("MembershipRefundIntent", { id: "'2'" }),
      withNeeds("MembershipRefundIntent"),
    ],
    [
      "MembershipRefund_chargeId_key",
      withNeeds("MembershipRefund") + row("MembershipRefund", { id: "'2'" }),
      withNeeds("MembershipRefund"),
    ],
  ];
}

it.each(units)("%s only creates, and its rollback locks, checks and then drops", unit => {
  expect(() => audit(sql(unit))).not.toThrow();
  const [begin, timeout, lock, guard, ...drops] = statementsOf(rollback(unit));
  expect([begin, timeout, drops.pop()]).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'", "COMMIT"]);
  expect(/^LOCK TABLE (.+) IN ACCESS EXCLUSIVE MODE$/.exec(lock!)?.[1]?.replaceAll('"', "").split(", ").sort()).toEqual(
    tablesOf[unit]!.toSorted(),
  );
  expect(guard).toStartWith("DO $$");
  // Deleting an account writes to `Game` before `User`. A file that locked them the other way round could deadlock with it.
  expect(/REFERENCES "(Game|User)"/.exec(sql(unit))?.[1]).toBe(unit === money ? "User" : "Game");
  for (const drop of drops) expect(drop).toMatch(/^DROP (TABLE|TYPE) "\w+"$/);
});

it("adds only new objects, refuses to drop rows, restores empty tables exactly and applies again", async () => {
  const id = crypto.randomUUID().replaceAll("-", "");
  // `full` gets a row in each new table. Nothing can empty four of them after that, so the rollback runs on `empty`.
  const names = [`ruken_slice9_full_${id}`, `ruken_slice9_empty_${id}`] as const;
  const address = (name: string) => new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database });
  const open: pg.Client[] = [];
  const connect = async (name: string) => {
    const client = new pg.Client({ connectionString: address(name) });
    await client.connect();
    open.push(client);
    return client;
  };
  await admin.connect();
  try {
    for (const name of names) await admin.query(`CREATE DATABASE "${name}"`);
    const full = await connect(names[0]),
      empty = await connect(names[1]),
      second = await connect(names[1]);
    for (const db of [full, empty]) {
      for (const folder of folders) if (folder < kit) await db.query(sql(folder));
      await db.query(existing);
    }
    const before = await whole(full),
      untouched = await whole(empty);

    // Everything new is there, and every older table is as it was.
    for (const unit of units) await full.query(sql(unit));
    const now = await whole(full);
    expect(now.tables.map(table => table.tablename as string).sort()).toEqual(
      [...before.tables.map(table => table.tablename as string), ...tables].sort(),
    );
    expect(now.types.filter(type => !before.types.some(old => old.typname === type.typname))).toEqual(
      Object.entries(enums)
        .sort()
        .map(([typname, labels]) => ({ typname, labels })),
    );
    expect(now.functions).toEqual(before.functions);
    expect(await fingerprint(full, tables)).toEqual(before.tables);
    const constraints = (where: string) =>
      values(
        full,
        `SELECT conname FROM pg_constraint
      WHERE ${where} AND conrelid=ANY(SELECT quote_ident(t)::regclass FROM unnest($1::text[]) t)`,
        [tables],
      );
    expect(await constraints("contype='f' AND confdeltype<>'r'")).toEqual([]);

    // Each rule refuses a bad row and lets the good one beside it in, and no rule goes without a try.
    const tried = rules();
    for (const [constraint, bad, fine] of tried) {
      await expect(undone(full, bad), bad).rejects.toMatchObject({ constraint });
      await undone(full, fine);
    }
    const uniques = await values(
      full,
      `SELECT indexname FROM pg_indexes WHERE schemaname='public' AND tablename=ANY($1)
      AND indexdef LIKE 'CREATE UNIQUE%' AND indexname NOT LIKE '%_pkey'`,
      [tables],
    );
    expect(
      [...new Set(tried.map(([constraint]) => constraint).filter(name => !/_[pf]key$/.test(name))), ...targets].sort(),
    ).toEqual([...(await constraints("contype='c'")), ...uniques].sort());

    // And each read that goes by a game, a person or a day has an index of its own.
    expect(
      (
        await values(
          full,
          `SELECT indexname FROM pg_indexes WHERE schemaname='public' AND tablename=ANY($1)
      AND indexdef NOT LIKE 'CREATE UNIQUE%'`,
          [tables],
        )
      ).toSorted(),
    ).toEqual([
      "ExtraCheckout_userId_idx",
      "ExtraPurchase_gameId_boughtAt_idx",
      "GameExtra_gameId_position_idx",
      "ListingCheck_gameId_at_idx",
      "MembershipCharge_userId_paidAt_idx",
      "MembershipRefund_userId_at_idx",
      "PlayerEvent_userId_idx",
      "PlayerStat_userId_idx",
    ]);

    // What was sold, decided, paid or sent back is never changed or removed.
    for (const table of tables) await full.query(row(table));
    const populated = await whole(full);
    for (const table of appendOnly)
      for (const change of [`UPDATE "${table}" SET id=id`, `DELETE FROM "${table}"`, `TRUNCATE "${table}" CASCADE`])
        await expect(full.query(change), change).rejects.toThrow(`${table} is append-only`);
    expect(await whole(full)).toEqual(populated);
    await undone(full, olderWrites("maker"));

    // Each rollback refuses rows, newest first, as one query and as `psql -f` sends it.
    for (const unit of units.toReversed()) {
      await expect(undone(full, rollback(unit))).rejects.toThrow("slice9 rollback refused");
      expect((await oneByOne(full, rollback(unit)))[0]).toStartWith("slice9 rollback refused");
      expect(await whole(full)).toEqual(populated);
    }

    // Behind a held lock each migration gives up and leaves nothing. Once the lock is gone it goes in.
    for (const unit of units) {
      const start = await whole(empty);
      await second.query(`BEGIN; LOCK TABLE "${unit === money ? "User" : "Game"}" IN ACCESS EXCLUSIVE MODE`);
      await expect(empty.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
      await empty.query("ROLLBACK");
      await second.query("ROLLBACK");
      expect(await whole(empty)).toEqual(start);
      await empty.query(sql(unit));
    }

    // One row in any single table is enough to refuse, and an empty set goes back exactly.
    const forward = await whole(empty);
    await second.query("SET lock_timeout = '100ms'");
    for (const unit of units.toReversed()) {
      for (const table of tablesOf[unit]!)
        await expect(undone(empty, withNeeds(table) + rollback(unit))).rejects.toThrow(
          `slice9 rollback refused: "${table}" holds rows`,
        );
      // Once the check has passed, no row can arrive before the drops.
      const statements = statementsOf(rollback(unit));
      for (const statement of statements.slice(0, 1 + statements.findIndex(text => text.startsWith("DO"))))
        await empty.query(statement);
      for (const table of tablesOf[unit]!)
        await expect(second.query(row(table))).rejects.toMatchObject({ code: "55P03" });
      await empty.query("ROLLBACK");
      expect(await oneByOne(empty, rollback(unit))).toEqual([]);
    }
    expect(await whole(empty)).toEqual(untouched);

    // They go in again, and the Prisma schema agrees with the SQL.
    for (const unit of units) await empty.query(sql(unit));
    expect(await whole(empty)).toEqual(forward);
    for (const folder of folders) if (folder > money) await empty.query(sql(folder));
    execFileSync(
      "pnpm",
      ["exec", "prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema", "--exit-code"],
      {
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          DATABASE_URL: address(names[1]),
          DIRECT_DATABASE_URL: address(names[1]),
        },
      },
    );
  } finally {
    await Promise.allSettled(open.map(client => client.end()));
    for (const name of names) await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
