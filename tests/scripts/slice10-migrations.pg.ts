// Slice 10's migrations, rehearsed on databases of their own: they only create, each rule refuses what it should, the older Worker's
// writes still go in, and each rollback refuses rows and puts an empty database back exactly.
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
  const folder = folders.find(found => found.endsWith(`_slice10_${name}`));
  if (!folder) throw new Error(`No migration is called slice10_${name}`);
  return folder;
};

const moneyIn = named("money_in"),
  shares = named("money_shares"),
  moneyOut = named("money_out"),
  fight = named("dispute_fight"),
  heldAccounts = named("held_accounts");
const units = [moneyIn, shares, moneyOut, fight, heldAccounts];
/** Each table after the ones it points at. */
const tablesOf: Record<string, string[]> = {
  [moneyIn]: ["MoneyIn", "MoneyBack", "StudioLine", "MoneyDispute", "MonthCheck"],
  [shares]: ["ShareAsk", "SharePart", "SplitVersion", "SplitShare", "StatementQuestion"],
  [moneyOut]: [
    "PayoutWay",
    "PayoutPerson",
    "PayRun",
    "Payout",
    "PayoutCall",
    "MoneyHold",
    "MoneyHoldPart",
    "RukenReserve",
    "RukenWay",
    "MoneyLeaving",
  ],
  [fight]: ["DisputeFight"],
  [heldAccounts]: ["MoneyHoldCover", "MoneyHoldAccount"],
};
/** The one older table each file points at that somebody else can hold. `dispute_fight` only points at a dispute. */
const heldBy = (unit: string) => (unit === fight ? "MoneyDispute" : "User");
const tables = units.flatMap(unit => tablesOf[unit]!);
const appendOnly = [
  "MoneyIn",
  "MoneyBack",
  "StudioLine",
  "MonthCheck",
  "SplitVersion",
  "SplitShare",
  "PayoutCall",
  "MoneyHoldPart",
  "RukenReserve",
  "RukenWay",
  "MoneyLeaving",
  "MoneyHoldCover",
  "MoneyHoldAccount",
];
/** What a month's statement is made of, so a final month takes no more of it. */
const untilFinal = ["MoneyIn", "MoneyBack", "StudioLine"];
/** The functions these files add, each a guard that names its trigger when it refuses. */
const guards = [
  "MoneyBack_turns",
  "SplitVersion_whole",
  "PayoutWay_fixed",
  "Payout_person",
  "Payout_written_once",
  "MoneyHold_whole",
  "MoneyHoldAccount_whole",
];
const enums: Record<string, string[]> = {
  MoneyInKind: ["extra", "membership"],
  MoneyBackKind: ["refund", "dispute", "reversed"],
  StudioLineKind: ["fan", "fan_back", "dispute", "dispute_back", "fix"],
  MoneyDisputeState: ["open", "answered", "won", "lost"],
  DisputeAnswer: ["fight", "give_back"],
  DisputeFightState: ["sending", "unsure", "done", "too_late", "never"],
  ShareAskState: ["open", "agreed", "taken_back"],
  ShareAnswer: ["yes", "no"],
  PayoutWayKind: ["bank", "usdc"],
  PayoutCheck: ["none", "waiting", "passed", "failed"],
  TaxPlace: ["us", "other"],
  TaxState: ["none", "done", "fix"],
  PayRunKind: ["makers", "ruken"],
  PayRunState: ["asked", "approved", "done", "stopped"],
  PayoutState: ["ready", "left_out", "sending", "sent", "paid", "failed", "returned"],
  PayoutCallKind: ["send", "find", "written"],
  MoneyHoldState: ["held", "paid", "fake"],
};
/** Where a row may go from each state, and what may change with its state. Every other move and every other column is refused. */
const moves: Record<string, { from: Record<string, string[]>; may: string[] }> = {
  MoneyDispute: {
    from: { open: ["answered", "won", "lost"], answered: ["won", "lost"], won: ["lost"], lost: ["won"] },
    may: ["feeCents", "turn", "answer", "answeredAt", "endedAt"],
  },
  DisputeFight: {
    from: {
      sending: ["unsure", "done", "too_late", "never"],
      unsure: ["done", "never"],
      done: [],
      too_late: [],
      never: [],
    },
    may: [],
  },
  ShareAsk: { from: { open: ["agreed", "taken_back"], agreed: [], taken_back: [] }, may: ["endedAt"] },
  PayRun: {
    from: { asked: ["approved", "stopped"], approved: ["done", "stopped"], done: [], stopped: [] },
    may: ["why", "approvedAt", "endedAt"],
  },
  Payout: {
    from: {
      sending: ["sent", "failed"],
      ready: ["left_out", "sending"],
      left_out: [],
      sent: ["paid", "failed", "returned"],
      paid: ["returned"],
      failed: ["sent"],
      returned: ["sent"],
    },
    may: ["sentCents", "turn", "providerId", "reason", "sendingAt", "sentAt", "paidAt", "endedAt"],
  },
  MoneyHold: { from: { held: ["paid", "fake"], paid: [], fake: [] }, may: ["askId", "endedAt"] },
};
/** The indexes that aren't unique: one for each read by a person, a month or what waits. */
const indexes = [
  "MoneyDispute_state_respondBy_idx",
  "MoneyHold_state_idx",
  "MoneyHold_studioUserId_period_idx",
  "MoneyIn_makerUserId_period_idx",
  "MoneyIn_period_idx",
  "MonthCheck_period_at_idx",
  "PayoutCall_payoutId_at_idx",
  "PayoutWay_userId_addedAt_idx",
  "Payout_state_sendingAt_idx",
  "SharePart_userId_idx",
  "SplitShare_userId_idx",
  "SplitVersion_studioUserId_fromPeriod_idx",
  "StatementQuestion_userId_askedAt_idx",
  "StatementQuestion_waiting_idx",
  "StudioLine_makerUserId_period_idx",
];

/** What the Worker of one version back writes for one person: a sale, a payment that is refunded, and a deleted account. */
const olderWrites = (user: string) => `
  INSERT INTO "ExtraCheckout" (id,"userId","extraId","extraVersion","priceCents",provider,"providerSessionId",state,"openedAt","paidAt")
    VALUES ('checkout-${user}','${user}','e',1,499,'fake','session-${user}','paid',now(),now());
  INSERT INTO "ExtraPurchase" (id,"userId","extraId","gameId","makerUserId","checkoutId",provider,"providerPaymentId","priceCents","boughtAt")
    VALUES ('sale-${user}','${user}','e','g','maker','checkout-${user}','fake','sale-${user}',499,now());
  INSERT INTO "MembershipCharge" (id,"userId",provider,"providerPaymentId",cents,"periodStart","periodEnd","paidAt")
    VALUES ('charge-${user}','${user}','fake','charge-${user}',999,now(),now()+interval '30 days',now());
  INSERT INTO "MembershipRefundIntent" (id,"chargeId",line,"askedAt") VALUES ('refund-${user}','charge-${user}','{}',now());
  INSERT INTO "MembershipRefund" (id,"chargeId","userId",cents,at) VALUES ('refund-${user}','charge-${user}','${user}',999,now());
  DELETE FROM "MembershipRefundIntent" WHERE id='refund-${user}';
  INSERT INTO "AccountHold" (id,"userId",kind,reason,"madeById","fromAt") VALUES ('hold-${user}','${user}','for_good','scam','staff',now());
  DELETE FROM "AccountHold" WHERE "userId"='${user}';
  UPDATE "User" SET name='',email='gone-${user}@test.ruken.invalid',"phoneNumber"=NULL,status='deleted' WHERE id='${user}';
`;
/** The rows that are there before: people, a game with an extra, and V1's money tables with one month in them. */
const existing = `
  INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['maker','player','older']) AS id;
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','testorbit2','test-orbit','maker','Orbit',now());
  INSERT INTO "GameExtra" (id,"gameId",code,kind,name,says,"priceCents",version,position,"acceptedAt","updatedAt")
    VALUES ('e','g','red-hat','keep','Red hat','A hat',499,1,0,now(),now());
  INSERT INTO "LedgerPeriod" (period) VALUES ('2026-11');
  INSERT INTO "JournalEntry" (id,"idempotencyKey",period,kind,"linesHash") VALUES ('entry','v1','2026-11','payment','hash');
  INSERT INTO "JournalLine" (id,"entryId",account,"makerUserId",amount)
    VALUES ('line-1','entry','bank:held',NULL,100),('line-2','entry','maker:maker:payable','maker',-100);
  INSERT INTO "PlayDay" (id,day,"userId","gameId",seconds) VALUES ('day','2026-11-20','player','g',3600);
  INSERT INTO "Statement" (id,"makerUserId",period,document,"totalsHash") VALUES ('statement','maker','2026-11','{}','hash');
  ${olderWrites("player")}
`;

/** One good row for each new table, as SQL. A table in `moves` has every column here, so each can be tried. */
const good: Record<string, Record<string, string>> = {
  MoneyIn: {
    id: "'in'",
    kind: "'extra'",
    sourceId: "'sale'",
    paymentId: "'pay'",
    gameId: "'g'",
    makerUserId: "'maker'",
    period: "'2027-03'",
    cents: "499",
    taxCents: "0",
    feeCents: "44",
    makersCents: "319",
    rukenCents: "136",
    rules: "1",
    at: "now()",
  },
  MoneyBack: {
    id: "'back'",
    moneyInId: "'in'",
    turn: "1",
    kind: "'dispute'",
    refId: "'d'",
    period: "'2027-04'",
    cents: "499",
    taxCents: "0",
    makersCents: "319",
    fanCents: "0",
    rukenCents: "136",
    lostCents: "44",
    at: "now()",
  },
  StudioLine: {
    id: "'line'",
    makerUserId: "'maker'",
    period: "'2027-04'",
    kind: "'dispute'",
    refId: "'back'",
    cents: "-319",
    at: "now()",
  },
  MoneyDispute: {
    id: "'d'",
    providerDisputeId: "'p'",
    moneyInId: "'in'",
    cents: "499",
    feeCents: "1500",
    reason: "'fraud'",
    respondBy: "now()",
    state: "'open'",
    turn: "0",
    answer: "'fight'",
    openedAt: "now()",
    answeredAt: "now()",
    endedAt: "now()",
  },
  DisputeFight: { id: "'f'", disputeId: "'d'", state: "'sending'", at: "now()" },
  MonthCheck: {
    id: "'c'",
    period: "'2027-03'",
    oursCents: "10310",
    theirsCents: "10310",
    waitingCents: "0",
    waitingBackCents: "0",
    goneCents: "0",
    backCents: "0",
    entries: "12",
    differences: "'[]'",
    agrees: "true",
    at: "now()",
  },
  ShareAsk: { id: "'a'", studioUserId: "'maker'", state: "'open'", askedAt: "now()", endedAt: "now()" },
  SharePart: { askId: "'a'", userId: "'player'", percent: "15" },
  SplitVersion: { id: "'v'", studioUserId: "'maker'", fromPeriod: "'2027-04'", askId: "'a'", at: "now()" },
  SplitShare: { versionId: "'v'", userId: "'player'", percent: "100" },
  StatementQuestion: {
    id: "'q'",
    statementId: "'statement'",
    lineKey: "'fans'",
    userId: "'maker'",
    says: "'Why?'",
    askedAt: "now()",
  },
  PayoutWay: { id: "'w'", userId: "'maker'", kind: "'bank'", token: "'t'", last4: "'4417'", addedAt: "now()" },
  PayoutPerson: { userId: "'maker'" },
  PayRun: {
    id: "'r'",
    kind: "'makers'",
    period: "'2027-04'",
    state: "'asked'",
    askId: "'ask'",
    count: "1",
    totalCents: "35304",
    listHash: "'hash'",
    startsOn: "'2027-04-15'",
    why: "'Wrong sum'",
    createdById: "'staff'",
    createdAt: "now()",
    approvedAt: "now()",
    endedAt: "now()",
  },
  Payout: {
    id: "'o'",
    runId: "'r'",
    userId: "'maker'",
    wayId: "'w'",
    cents: "35304",
    sentCents: "35304",
    state: "'sending'",
    turn: "0",
    providerId: "'p'",
    reason: "'bank'",
    sendingAt: "now()",
    sentAt: "now()",
    paidAt: "now()",
    endedAt: "now()",
    createdAt: "now()",
  },
  PayoutCall: { id: "'l'", payoutId: "'o'", what: "'send'", answer: "'sent'", at: "now()" },
  MoneyHold: {
    id: "'h'",
    studioUserId: "'maker'",
    period: "'2027-03'",
    gameId: "'g'",
    cents: "41200",
    says: "'We look at some plays.'",
    state: "'held'",
    byId: "'staff'",
    askId: "'ask'",
    at: "now()",
    endedAt: "now()",
  },
  MoneyHoldPart: { holdId: "'h'", userId: "'maker'", cents: "41200" },
  MoneyHoldCover: { holdId: "'h'", cents: "41200", restOfId: "NULL" },
  MoneyHoldAccount: { holdId: "'h'", userId: "'player'", cents: "41200", seconds: "3600" },
  RukenReserve: { id: "'k'", costsCents: "0", backCents: "0", byId: "'staff'", at: "now()" },
  RukenWay: {
    id: "'y'",
    kind: "'usdc'",
    address: "'So1ana'",
    network: "'solana'",
    last4: "'1ana'",
    byId: "'staff'",
    at: "now()",
  },
  MoneyLeaving: { userId: "'maker'", lastDay: "'2027-04-02'", at: "now()" },
};
/** The new table a row can't go in without. */
const needs: Record<string, string> = {
  MoneyBack: "MoneyIn",
  MoneyDispute: "MoneyIn",
  DisputeFight: "MoneyDispute",
  SharePart: "ShareAsk",
  SplitVersion: "ShareAsk",
  SplitShare: "SplitVersion",
  Payout: "PayRun",
  PayoutCall: "Payout",
  MoneyHoldPart: "MoneyHold",
  MoneyHoldCover: "MoneyHold",
  MoneyHoldAccount: "MoneyHoldCover",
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
/** A second row beside a good one. */
const beside = (table: string, change: Change) => withNeeds(table) + row(table, change);

type Rule = [constraint: string, bad: string, fine: string];
/** One table's CHECK, by the change that breaks it and the one that doesn't. */
const check = (table: string, name: string, bad: Change, fine: Change = {}): Rule => [
  `${table}_${name}_check`,
  withNeeds(table, bad),
  withNeeds(table, fine),
];
const twice = (table: string, name: string, same: Change, other: Change): Rule => [
  `${table}_${name}`,
  beside(table, same),
  beside(table, other),
];
/** Every table that keeps a month, and its column. */
const months = {
  MoneyIn: "period",
  MoneyBack: "period",
  StudioLine: "period",
  MonthCheck: "period",
  SplitVersion: "fromPeriod",
  PayRun: "period",
  MoneyHold: "period",
};
/** The columns that say where a row is. A payout has no sum sent until it is `sending`. */
const inState = (table: string, state: string): Change => ({
  state: `'${state}'`,
  ...(table === "Payout" && { sentCents: ["ready", "left_out"].includes(state) ? "NULL" : "35304" }),
});
const set = (change: Change) =>
  Object.entries(change)
    .map(([column, value]) => `"${column}"=${value}`)
    .join(",");

/** The forms a way to be paid can't have, beside the two it can. */
const ways = (table: string): Rule[] => {
  const bank = { kind: "'bank'", token: "'t'", address: "NULL", network: "NULL" },
    wallet = { kind: "'usdc'", token: "NULL", address: "'a'", network: "'solana'" };
  return [
    ...[{ token: "NULL" }, { address: "'a'" }, { network: "'solana'" }].map(wrong =>
      check(table, "way", { ...bank, ...wrong }, bank),
    ),
    ...[{ token: "'t'" }, { address: "NULL" }, { network: "NULL" }].map(wrong =>
      check(table, "way", { ...wallet, ...wrong }, wallet),
    ),
  ];
};

/** Each rule, with SQL it refuses and SQL beside it that goes in. */
function rules(): Rule[] {
  const membership = { kind: "'membership'", gameId: "NULL", makerUserId: "NULL" };
  const line = (kind: string, bad: string, fine: string) => {
    const change = { kind: `'${kind}'`, ...(kind === "fix" && { aboutPeriod: "'2027-02'" }) };
    return check("StudioLine", "cents", { ...change, cents: bad }, { ...change, cents: fine });
  };
  const long = (length: number) => `repeat('é',${length})`,
    answered = { answer: "'It was.'", answeredById: "'staff'", answeredAt: "now()" };
  /** A split and its shares, checked as COMMIT does. */
  const split = (...percents: number[]) =>
    withNeeds("SplitVersion") +
    percents
      .map((percent, i) =>
        row("SplitShare", { userId: ["'maker'", "'player'", "'older'"][i]!, percent: String(percent) }),
      )
      .join("") +
    "SET CONSTRAINTS ALL IMMEDIATE;";
  const cashOut = (id: string, state: string) => row("PayRun", { id, kind: "'ruken'", state: `'${state}'` });
  /** Someone with a payout still `sending`, and theirs in the next payday's run. */
  const nextRun = (payout: Change) =>
    withNeeds("Payout") +
    row("PayRun", { id: "'r2'", period: "'2027-05'" }) +
    row("Payout", { id: "'2'", runId: "'r2'", providerId: "'p-2'", ...payout });
  /** A hold and its parts, checked as COMMIT does. */
  const hold = (...parts: number[]) =>
    withNeeds("MoneyHold") +
    parts
      .map((cents, i) => row("MoneyHoldPart", { userId: ["'maker'", "'player'"][i]!, cents: String(cents) }))
      .join("") +
    "SET CONSTRAINTS ALL IMMEDIATE;";
  /** The accounts of a hold that is there, checked as COMMIT does. */
  const brought = (...parts: number[]) =>
    parts
      .map((cents, i) => row("MoneyHoldAccount", { userId: ["'player'", "'older'"][i]!, cents: String(cents) }))
      .join("") + "SET CONSTRAINTS ALL IMMEDIATE;";
  const covers = hold(41200) + row("MoneyHoldCover", { cents: "41300" }) + "SET CONSTRAINTS ALL DEFERRED;";
  /** Two holds that each are the rest of one. */
  const rests = (second: string) =>
    withNeeds("MoneyHoldCover", { restOfId: "'h'" }) +
    row("MoneyHold", { id: "'h2'" }) +
    row("MoneyHoldCover", { holdId: "'h2'", restOfId: second });
  /** A row that went in, and then a change to it. */
  const changed = (table: string, from: Change, to: Change) =>
    `${withNeeds(table, from)} UPDATE "${table}" SET ${set(to)};`;
  const edits: Change[] = [
    { id: "'w-2'" },
    { userId: "'player'" },
    { kind: "'usdc'", token: "NULL", address: "'a'", network: "'solana'" },
    { token: "'t-2'" },
    { last4: "'0000'" },
    { country: "'US'" },
    { addedAt: "now() + interval '1 day'" },
  ];
  /** Ruken's own cash-out, and its payouts. */
  const own = (...payouts: Change[]) =>
    cashOut("'r'", "approved") + payouts.map(payout => row("Payout", { userId: "NULL", ...payout })).join("");
  /** One payment and its turns. */
  const turns = (...all: [turn: number, kind: string][]) =>
    withNeeds("MoneyIn") +
    all.map(([turn, kind]) => row("MoneyBack", { id: `'${turn}'`, turn: String(turn), kind: `'${kind}'` })).join("");
  return [
    ...Object.entries(months).flatMap(([table, column]) =>
      ["'2027-13'", "'2027-00'", "'2027-3'", "'2027-03-01'"].map(bad =>
        check(table, column, { [column]: bad }, { [column]: "'2027-12'" }),
      ),
    ),
    // Four parts that miss by a cent, and a fee over the price, which is Ruken's loss.
    check("MoneyIn", "parts", { feeCents: "45" }, { feeCents: "45", rukenCents: "135" }),
    check("MoneyIn", "parts", { feeCents: "43" }, { cents: "20", feeCents: "31", makersCents: "0", rukenCents: "-11" }),
    check("MoneyIn", "parts", { makersCents: "-1", rukenCents: "456" }, { makersCents: "0", rukenCents: "455" }),
    check("MoneyIn", "parts", { taxCents: "-1", rukenCents: "137" }, { taxCents: "1", rukenCents: "135" }),
    check("MoneyIn", "parts", { feeCents: "-1", rukenCents: "181" }, { feeCents: "0", rukenCents: "180" }),
    check("MoneyIn", "parts", { cents: "0", feeCents: "0", makersCents: "0", rukenCents: "0" }),
    check("MoneyIn", "sale", { gameId: "NULL" }, membership),
    check("MoneyIn", "sale", { makerUserId: "NULL" }, membership),
    check("MoneyIn", "sale", { ...membership, gameId: "'g'" }, membership),
    check("MoneyIn", "sale", { ...membership, makerUserId: "'maker'" }, membership),
    check("MoneyIn", "laterUntil", { laterUntil: "'2028-03-05'" }, { ...membership, laterUntil: "'2028-03-05'" }),
    [
      "MoneyBack_turn_check",
      turns([1, "dispute"], [2, "dispute"]),
      turns([1, "dispute"], [2, "reversed"], [3, "refund"]),
    ],
    ["MoneyBack_turn_check", turns([1, "reversed"]), turns([1, "refund"])],
    ["MoneyBack_turn_check", turns([0, "reversed"]), turns([1, "dispute"])],
    // Given back twice with nothing between, a turn out of nowhere, a refund turned round, and a cent more than was paid.
    [
      "MoneyBack_turns",
      turns([1, "refund"], [3, "dispute"]),
      turns([1, "dispute"], [2, "reversed"], [3, "dispute"], [4, "reversed"]),
    ],
    ["MoneyBack_turns", turns([2, "reversed"]), turns([1, "dispute"], [2, "reversed"])],
    ["MoneyBack_turns", turns([1, "refund"], [2, "reversed"]), turns([1, "dispute"], [2, "reversed"])],
    [
      "MoneyBack_turns",
      withNeeds("MoneyBack", { cents: "500", rukenCents: "137" }),
      withNeeds("MoneyBack", { cents: "499" }),
    ],
    check("MoneyBack", "parts", { lostCents: "43" }, { lostCents: "43", rukenCents: "137" }),
    ...["taxCents", "makersCents", "fanCents", "lostCents"].map(part =>
      check(
        "MoneyBack",
        "parts",
        { taxCents: "0", makersCents: "0", fanCents: "0", lostCents: "0", [part]: "-1", rukenCents: "500" },
        { taxCents: "0", makersCents: "0", fanCents: "0", lostCents: "0", [part]: "1", rukenCents: "498" },
      ),
    ),
    check(
      "MoneyBack",
      "parts",
      { cents: "0", makersCents: "0", rukenCents: "0", lostCents: "0" },
      { makersCents: "530", rukenCents: "-75" },
    ),
    line("fan", "-1", "1"),
    line("dispute_back", "-1", "1"),
    line("fan_back", "1", "-1"),
    line("dispute", "1", "-1"),
    line("fan", "0", "235"),
    line("dispute", "0", "-319"),
    line("fix", "0", "1"),
    line("fix", "0", "-1"),
    ...["NULL", "'2027-00'", "'2027-05'"].map(bad =>
      check(
        "StudioLine",
        "aboutPeriod",
        { kind: "'fix'", aboutPeriod: bad },
        { kind: "'fix'", aboutPeriod: "'2027-04'" },
      ),
    ),
    check("StudioLine", "aboutPeriod", { aboutPeriod: "'2027-02'" }),
    check("SharePart", "percent", { percent: "-1" }, { percent: "0" }),
    check("SharePart", "percent", { percent: "101" }, { percent: "100" }),
    check("SharePart", "answered", { answer: "'yes'" }, { answer: "'yes'", answeredAt: "now()" }),
    check("SharePart", "answered", { answeredAt: "now()" }, { answer: "'no'", answeredAt: "now()" }),
    check("SplitShare", "percent", { percent: "0" }, { percent: "1" }),
    check("SplitShare", "percent", { percent: "101" }, { percent: "100" }),
    ...["says", "lineKey"].map(column => check("StatementQuestion", "words", { [column]: "''" }, { [column]: "'a'" })),
    check("StatementQuestion", "words", { says: long(501) }, { says: long(500) }),
    check("StatementQuestion", "words", { lineKey: long(101) }, { lineKey: long(100) }),
    check("StatementQuestion", "words", { ...answered, answer: long(1001) }, { ...answered, answer: long(1000) }),
    check("StatementQuestion", "words", { ...answered, answer: "''" }, answered),
    ...Object.keys(answered).map(missing =>
      check("StatementQuestion", "answered", { ...answered, [missing]: "NULL" }, answered),
    ),
    ...["answer", "answeredAt"].map(missing =>
      check("MoneyDispute", "answered", { [missing]: "NULL" }, { answer: "NULL", answeredAt: "NULL" }),
    ),
    check(
      "MonthCheck",
      "agrees",
      { differences: `'[{"id":"pay"}]'` },
      { differences: `'[{"id":"pay"}]'`, agrees: "false" },
    ),

    twice(
      "MoneyIn",
      "kind_sourceId_key",
      { id: "'2'", paymentId: "'pay-2'" },
      { ...membership, id: "'2'", paymentId: "'pay-2'" },
    ),
    twice(
      "MoneyIn",
      "paymentId_key",
      { id: "'2'", sourceId: "'sale-2'" },
      { id: "'2'", sourceId: "'sale-2'", paymentId: "'pay-2'" },
    ),
    twice("MoneyBack", "moneyInId_turn_key", { id: "'2'" }, { id: "'2'", turn: "2", kind: "'reversed'" }),
    twice("StudioLine", "kind_refId_key", { id: "'2'" }, { id: "'2'", kind: "'dispute_back'", cents: "319" }),
    twice("MoneyDispute", "providerDisputeId_key", { id: "'2'" }, { id: "'2'", providerDisputeId: "'p-2'" }),
    twice("DisputeFight", "open_key", { id: "'2'", state: "'unsure'" }, { id: "'2'", state: "'never'" }),
    twice("ShareAsk", "open_key", { id: "'2'" }, { id: "'2'", state: "'agreed'" }),
    twice("ShareAsk", "open_key", { id: "'2'" }, { id: "'2'", studioUserId: "'player'" }),
    twice("SharePart", "pkey", {}, { userId: "'maker'" }),
    [
      "SplitVersion_askId_key",
      beside("SplitVersion", { id: "'2'" }),
      row("ShareAsk", { id: "'a2'", state: "'agreed'" }) + beside("SplitVersion", { id: "'2'", askId: "'a2'" }),
    ],
    twice("SplitShare", "pkey", { percent: "1" }, { userId: "'maker'" }),
    ...ways("PayoutWay"),
    ...ways("RukenWay"),
    check("Payout", "cents", { cents: "0" }),
    check("Payout", "sentCents", { sentCents: "35305" }, { sentCents: "35303" }),
    check("Payout", "sentCents", { sentCents: "0" }, { sentCents: "1" }),
    ...["ready", "left_out"].map(state =>
      check("Payout", "sentCents", { state: `'${state}'` }, inState("Payout", state)),
    ),
    ...["sending", "sent", "paid", "failed", "returned"].map(state =>
      check("Payout", "sentCents", { state: `'${state}'`, sentCents: "NULL" }, { state: `'${state}'` }),
    ),
    ...["sent", "paid", "returned"].map(state =>
      check("Payout", "providerId", { state: `'${state}'`, providerId: "NULL" }, { state: `'${state}'` }),
    ),
    ...["sending", "failed"].map(state =>
      check(
        "Payout",
        "providerId",
        { state: "'sent'", providerId: "NULL" },
        { state: `'${state}'`, providerId: "NULL" },
      ),
    ),
    ...["MoneyHold", "MoneyHoldPart", "MoneyHoldCover"].flatMap(table =>
      ["0", "-1"].map(cents => check(table, "cents", { cents }, { cents: "1" })),
    ),
    ...["cents", "seconds"].map(column => check("MoneyHoldAccount", column, { [column]: "-1" }, { [column]: "0" })),
    ...["costsCents", "backCents"].map(column => check("RukenReserve", "cents", { [column]: "-1" })),

    ...["asked", "approved", "done"].map(state =>
      twice("PayRun", "makers_key", { id: "'2'", state: `'${state}'` }, { id: "'2'", state: "'stopped'" }),
    ),
    twice("PayRun", "makers_key", { id: "'2'" }, { id: "'2'", period: "'2027-05'" }),
    ...["asked", "approved"].map((state): Rule => [
      "PayRun_ruken_key",
      cashOut("'1'", "asked") + cashOut("'2'", state),
      cashOut("'1'", "stopped") + cashOut("'2'", state),
    ]),
    twice(
      "Payout",
      "runId_userId_key",
      { id: "'2'", state: "'failed'", providerId: "'p-2'" },
      { id: "'2'", userId: "'player'", providerId: "'p-2'" },
    ),
    ...["ready", "sending"].map((state): Rule => [
      "Payout_open_key",
      nextRun(inState("Payout", state)),
      nextRun({ ...inState("Payout", state), userId: "'player'" }),
    ]),
    ["Payout_open_key", nextRun({}), nextRun({ state: "'sent'" })],
    ["Payout_ruken_key", own({}, { id: "'2'", providerId: "'p-2'" }), own({})],
    ["Payout_person", withNeeds("Payout", { userId: "NULL" }), withNeeds("Payout")],
    ["Payout_person", own({ userId: "'maker'" }), own({})],
    // What was sent stays as it was written, and a payout that turns out to have gone still gets what it lacked.
    [
      "Payout_written_once",
      changed("Payout", {}, { state: "'sent'", sentCents: "35303" }),
      changed("Payout", {}, { state: "'sent'", sentCents: "35304" }),
    ],
    [
      "Payout_written_once",
      changed("Payout", {}, { state: "'sent'", providerId: "'p-2'" }),
      changed("Payout", { providerId: "NULL" }, { state: "'sent'", providerId: "'p-2'" }),
    ],
    [
      "Payout_written_once",
      changed("Payout", {}, { state: "'failed'", providerId: "NULL" }),
      changed("Payout", {}, { state: "'failed'" }),
    ],
    [
      "Payout_written_once",
      changed(
        "Payout",
        { state: "'failed'", providerId: "NULL" },
        { state: "'sent'", providerId: "'p'", sentCents: "1" },
      ),
      changed("Payout", { state: "'failed'", providerId: "NULL" }, { state: "'sent'", providerId: "'p'" }),
    ],
    ...edits.map((edit): Rule => [
      "PayoutWay_fixed",
      changed("PayoutWay", {}, edit),
      changed("PayoutWay", {}, { refusedAt: "now()", confirmAskedAt: "now()", confirmedAt: "now()" }),
    ]),
    ...["count", "totalCents"].map(column => check("PayRun", "totals", { [column]: "0" }, { [column]: "1" })),
    twice(
      "Payout",
      "providerId_key",
      { id: "'2'", userId: "'player'" },
      { id: "'2'", userId: "'player'", providerId: "'p-2'" },
    ),
    twice("PayoutPerson", "pkey", {}, { userId: "'player'" }),
    twice("MoneyHoldPart", "pkey", {}, { userId: "'player'" }),
    ["MoneyHoldCover_pkey", beside("MoneyHoldCover", {}), rests("NULL")],
    ["MoneyHoldCover_restOfId_key", rests("'h'"), rests("NULL")],
    twice("MoneyHoldAccount", "pkey", {}, { userId: "'older'" }),
    twice("MoneyLeaving", "pkey", {}, { userId: "'player'" }),
    // 99, 101, and a split that nobody shares. The first and the last are caught at the split, the first row that was added.
    ["MoneyHold_whole", hold(41199), hold(41200)],
    ["MoneyHold_whole", hold(41199, 2), hold(41199, 1)],
    ["MoneyHold_whole", hold(), hold(41200)],
    // A hold of a whole share names no account. Those it names add up to what it covers, which is more than it took when some was sent.
    ["MoneyHoldAccount_whole", covers + brought(41200), covers + brought(41200, 100)],
    ["MoneyHoldAccount_whole", hold(41200) + "SET CONSTRAINTS ALL DEFERRED;" + brought(41200), covers + brought(41300)],
    ["SplitVersion_whole", split(60, 39), split(60, 40)],
    ["SplitVersion_whole", split(60, 41), split(60, 39, 1)],
    ["SplitVersion_whole", split(), split(100)],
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
  expect(/REFERENCES "(Game|User)"/.exec(sql(unit))?.[1]).toBe(
    unit === fight ? undefined : sql(unit).includes('REFERENCES "Game"') ? "Game" : "User",
  );
  for (const drop of drops) expect(drop).toMatch(/^DROP (?:(?:TABLE|TYPE) "\w+"|FUNCTION "\w+"\(\))$/);
  const dropped = drops.map(drop => /^DROP TABLE "(\w+)"$/.exec(drop)?.[1]).filter(table => table !== undefined);
  expect(dropped.sort()).toEqual(tablesOf[unit]!.toSorted());
});

it("adds only new objects, refuses to drop rows, restores empty tables exactly and applies again", async () => {
  const id = crypto.randomUUID().replaceAll("-", "");
  // `full` gets a row in each new table. Nothing can empty most of them after that, so the rollback runs on `empty`.
  const names = [`ruken_slice10_full_${id}`, `ruken_slice10_empty_${id}`] as const;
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
      for (const folder of folders) if (folder < units[0]!) await db.query(sql(folder));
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
    expect(
      now.functions
        .filter(made => !before.functions.includes(made))
        .map(made => /FUNCTION public\."(\w+)"/.exec(made)?.[1])
        .sort(),
    ).toEqual(guards.toSorted());
    expect(now.functions).toEqual(expect.arrayContaining(before.functions));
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
      [...new Set(tried.map(([constraint]) => constraint).filter(name => !/_(?:pkey|whole)$/.test(name)))].sort(),
    ).toEqual(
      [...(await constraints("contype='c'")), ...uniques, ...guards.filter(name => !name.endsWith("_whole"))].sort(),
    );
    expect(
      (
        await values(
          full,
          `SELECT indexname FROM pg_indexes WHERE schemaname='public' AND tablename=ANY($1)
      AND indexdef NOT LIKE 'CREATE UNIQUE%'`,
          [tables],
        )
      ).toSorted(),
    ).toEqual(indexes.toSorted());

    // A closed month still takes what its statements are made of, and a final one doesn't.
    for (const table of untilFinal) {
      const into = (state: string) =>
        undone(
          full,
          `INSERT INTO "LedgerPeriod" (period,state) VALUES ('2027-05','${state}');
        ${needs[table] ? withNeeds(needs[table]) : ""}${row(table, { period: "'2027-05'" })}`,
        );
      await into("closed");
      await expect(into("final"), table).rejects.toThrow("period 2027-05 is final and takes no new entries");
    }

    // A row with a state goes only where it is drawn to go, and takes only what that move brings.
    for (const [table, { from, may }] of Object.entries(moves)) {
      const columns = await values(
        full,
        `SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`,
        [table],
      );
      expect(Object.keys(good[table]!).sort()).toEqual(columns.toSorted());
      const move = (state: string, set: string) =>
        undone(full, `${withNeeds(table, inState(table, state))} UPDATE "${table}" SET ${set};`);
      for (const state of Object.keys(from))
        for (const to of Object.keys(from)) {
          if (to === state) continue;
          if (from[state]!.includes(to)) await move(state, set(inState(table, to)));
          else
            await expect(move(state, set(inState(table, to))), `${table} ${state} to ${to}`).rejects.toThrow(
              `${table}: moving ${state} → ${to} is not allowed`,
            );
        }
      const [state, [to]] = Object.entries(from)[0] as [string, string[]],
        held: string[] = [];
      for (const column of columns.filter(name => name !== "state")) {
        await expect(move(state, `"${column}"=NULL`), `${table}.${column}`).rejects.toThrow(
          `${table}: a row changes only when its state moves`,
        );
        const refused = await move(state, `state='${to}',"${column}"=NULL`).then(
          () => "",
          (error: Error) => error.message,
        );
        if (refused.startsWith(`${table}: a move may only change`)) held.push(column);
      }
      expect(held.sort()).toEqual(columns.filter(name => name !== "state" && !may.includes(name)).sort());
      await expect(undone(full, `${withNeeds(table)} DELETE FROM "${table}";`)).rejects.toThrow(
        `${table} rows are never deleted`,
      );
      await expect(undone(full, `TRUNCATE "${table}" CASCADE`)).rejects.toThrow(`${table} is append-only`);
    }

    // A part added later, on its own, breaks the whole too.
    for (const [table, more] of [
      ["SplitShare", { userId: "'player'", percent: "1" }],
      ["MoneyHoldPart", { userId: "'player'", cents: "1" }],
    ] as const)
      await expect(
        undone(
          full,
          `${withNeeds(table, { userId: "'maker'" })} SET CONSTRAINTS ALL IMMEDIATE; SET CONSTRAINTS ALL DEFERRED;
        ${row(table, more)} SET CONSTRAINTS ALL IMMEDIATE;`,
        ),
      ).rejects.toMatchObject({ constraint: `${table}_whole` });
    // And COMMIT is what checks it.
    for (const table of ["SplitVersion", "MoneyHold"])
      await expect(full.query(withNeeds(table))).rejects.toMatchObject({ constraint: `${table}_whole` });

    // What came in, went back, was checked or was agreed is never changed or removed.
    await full.query(tables.map(table => row(table)).join(""));
    const populated = await whole(full);
    for (const table of appendOnly) {
      const column = Object.keys(good[table]!)[0]!;
      for (const change of [
        `UPDATE "${table}" SET "${column}"="${column}"`,
        `DELETE FROM "${table}"`,
        `TRUNCATE "${table}" CASCADE`,
      ])
        await expect(full.query(change), change).rejects.toThrow(`${table} is append-only`);
    }
    expect(await whole(full)).toEqual(populated);
    await undone(full, olderWrites("older"));

    // Each rollback refuses rows, newest first, as one query and as `psql -f` sends it.
    for (const unit of units.toReversed()) {
      await expect(undone(full, rollback(unit))).rejects.toThrow("slice10 rollback refused");
      expect((await oneByOne(full, rollback(unit)))[0]).toStartWith("slice10 rollback refused");
      expect(await whole(full)).toEqual(populated);
    }

    // Behind a held lock each migration gives up and leaves nothing. Once the lock is gone it goes in.
    for (const unit of units) {
      const start = await whole(empty);
      await second.query(`BEGIN; LOCK TABLE "${heldBy(unit)}" IN ACCESS EXCLUSIVE MODE`);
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
          `slice10 rollback refused: "${table}" holds rows`,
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
    for (const folder of folders) if (folder > units.at(-1)!) await empty.query(sql(folder));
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
}, 180_000);

it("money_reads adds three indexes and nothing else, the database finds someone's statements by it, and its rollback takes them off again", async () => {
  const unit = named("money_reads"),
    name = `ruken_slice10_reads_${crypto.randomUUID().replaceAll("-", "")}`,
    admin = new pg.Client({ connectionString: database });
  const db = new pg.Client({ connectionString: new URL("/" + name, database).href });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    await db.connect();
    for (const folder of folders) if (folder < unit) await db.query(sql(folder));
    await db.query(existing);
    const before = await whole(db),
      indexesNow = () => values(db, "SELECT indexname FROM pg_indexes WHERE schemaname='public' ORDER BY indexname"),
      had = await indexesNow();
    await db.query(sql(unit));
    expect((await indexesNow()).filter(index => !had.includes(index))).toEqual([
      "MoneyHoldPart_userId_idx",
      "Payout_userId_idx",
      "Statement_document_idx",
    ]);
    // Asked as `statementsFor` asks. With so few rows the planner would read them all, so that is off here.
    await db.query("SET enable_seqscan = off");
    const plan = (
      await values(
        db,
        `EXPLAIN SELECT id FROM "Statement" s WHERE s."makerUserId" = 'player' OR s."document" @> '{"people":[{"userId":"player"}]}'::jsonb`,
      )
    ).join("\n");
    expect(plan).toContain("Statement_document_idx");
    expect(plan).not.toContain("Seq Scan");
    expect(await oneByOne(db, rollback(unit))).toEqual([]);
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));
  } finally {
    await db.end().catch(() => {});
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 60_000);
