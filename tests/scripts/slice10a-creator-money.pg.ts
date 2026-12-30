// The migration behind creator money, rehearsed on databases of its own: it only creates, each rule refuses what it should, the books can't
// be changed, the older Worker's writes still go in, and the rollback refuses rows and puts an empty database back.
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
/** Found by name, so a new date changes nothing here. */
const unit = folders.find(folder => folder.endsWith("_slice10a_creator_money"))!;
const rollback = readFileSync("tests/scripts/rollback/slice10a_creator_money.sql", "utf8");

type Change = Record<string, string>;
/** Changes that don't all name the same columns. In a plain list each would have the others' as well, as `undefined`. */
const each = (...changes: Change[]) => changes;
const tables = [
  "PlayerBrought",
  "PoolAsk",
  "PoolAnswer",
  "PoolVersion",
  "PlayerCounted",
  "CreatorLine",
  "CreatorStatement",
  "CreatorHold",
  "CreatorHoldPlayer",
  "CreatorQuestion",
];
const books = ["PoolVersion", "PlayerCounted", "CreatorLine", "CreatorStatement", "CreatorHold", "CreatorHoldPlayer"];
const enums: Record<string, string[]> = {
  CreatorLineKind: ["player_back", "player_again", "fake", "fake_pool"],
  PoolAskState: ["open", "agreed", "taken_back"],
  PoolReply: ["yes", "no"],
};
const namedChecks = [
  "CreatorHoldPlayer_fits",
  "CreatorHold_whole",
  "CreatorLine_fits",
  "PlayerCounted_fits",
  "PoolAnswer_open",
  "PoolAsk_whole",
  "PoolVersion_whole",
];
const functions = [...namedChecks, "PlayerCounted_open_period"];
/** The triggers that name themselves when they refuse. */
const guards = [...namedChecks, "CreatorHoldPlayer_whole", "PoolAnswer_open_change"];
const triggers = [
  ...guards,
  ...books.flatMap(table => [`${table}_append_only`, `${table}_append_only_truncate`]),
  ...["PlayerCounted", "CreatorLine", "CreatorStatement"].map(table => `${table}_open_period`),
  "PlayerBrought_append_only",
  "PoolAsk_forward_only",
  "PoolAsk_forward_only_truncate",
  "PoolAnswer_open_truncate",
  "CreatorQuestion_answered",
];
const indexes = [
  "CreatorHoldPlayer_gameId_playerUserId_idx",
  "CreatorHold_studioUserId_idx",
  "CreatorLine_creatorUserId_period_idx",
  "CreatorLine_gameId_playerUserId_idx",
  "CreatorLine_period_idx",
  "CreatorLine_studioUserId_period_idx",
  "CreatorQuestion_userId_askedAt_idx",
  "CreatorQuestion_waiting_idx",
  "PlayerBrought_at_idx",
  "PlayerBrought_playerUserId_idx",
  "PlayerBrought_postId_idx",
  "PlayerCounted_creatorUserId_period_idx",
  "PlayerCounted_moneyInId_idx",
  "PlayerCounted_studioUserId_period_idx",
  "PoolAnswer_userId_idx",
  "PoolAsk_studioUserId_askedAt_idx",
  "PoolVersion_studioUserId_fromPeriod_idx",
];

/** `rosa` brought `player` to the maker's game, by a payment that has since been given back, stood again and was given back once more. */
const good: Record<string, Change> = {
  PlayerBrought: { gameId: "'g'", playerUserId: "'player'", postId: "'p'", at: "now()" },
  PoolAsk: { id: "'ask'", studioUserId: "'maker'", percent: "10", clips: "70", askedAt: "now()" },
  PoolAnswer: { askId: "'ask'", userId: "'maker'", answer: "'yes'", answeredAt: "now()" },
  PoolVersion: {
    id: "'pool'",
    studioUserId: "'maker'",
    fromPeriod: "'2027-04'",
    percent: "10",
    clips: "70",
    askId: "'ask'",
    at: "'2027-03-10T18:00Z'",
  },
  PlayerCounted: {
    gameId: "'g'",
    playerUserId: "'player'",
    creatorUserId: "'rosa'",
    studioUserId: "'maker'",
    postId: "'p'",
    kind: "'clip'",
    moneyInId: "'paid'",
    period: "'2027-03'",
    cents: "188",
    rules: "1",
    at: "now()",
  },
  CreatorLine: {
    id: "'line'",
    creatorUserId: "'rosa'",
    studioUserId: "'maker'",
    gameId: "'g'",
    playerUserId: "'player'",
    period: "'2027-04'",
    kind: "'player_back'",
    refId: "'turn-1'",
    cents: "188",
    at: "now()",
  },
  CreatorStatement: {
    id: "'month'",
    creatorUserId: "'rosa'",
    period: "'2027-03'",
    document: "'{}'",
    totalsHash: "'hash'",
    at: "now()",
  },
  CreatorHold: { holdId: "'h'", studioUserId: "'maker'" },
  CreatorHoldPlayer: { holdId: "'h'", gameId: "'g'", playerUserId: "'player'", cents: "188" },
  CreatorQuestion: {
    id: "'q'",
    statementId: "'month'",
    lineKey: "'players-back'",
    userId: "'rosa'",
    says: "'Why?'",
    askedAt: "now()",
  },
};
const row = (table: string, change: Change = {}) => {
  const columns = { ...good[table], ...change };
  return `INSERT INTO "${table}" (${Object.keys(columns)
    .map(name => `"${name}"`)
    .join(",")}) VALUES (${Object.values(columns).join(",")});`;
};
const ends = (state: string, id = "ask") => `UPDATE "PoolAsk" SET state='${state}',"endedAt"=now() WHERE id='${id}';`;
/** Slice 10's own row of a hold on what one person is owed, and their part of it. */
const held = (
  id = "h",
  cents = 188,
  {
    who = "rosa",
    part = who,
    month = "2027-03",
    game = "NULL",
  }: { who?: string; part?: string; month?: string; game?: string } = {},
) => `
  INSERT INTO "MoneyHold" (id,"studioUserId",period,"gameId",cents,says,"byId",at) VALUES ('${id}','${who}','${month}',${game},${cents},'We look at some plays.','staff',now());
  INSERT INTO "MoneyHoldPart" ("holdId","userId",cents) VALUES ('${id}','${part}',${cents});`;
/** The hold, whose pay it is about, and the one player in it. */
const holds = (id = "h", cents = 188) =>
  held(id, cents) +
  row("CreatorHold", { holdId: `'${id}'` }) +
  row("CreatorHoldPlayer", { holdId: `'${id}'`, cents: `${cents}` });
const over = (state: string, id = "h") =>
  `UPDATE "MoneyHold" SET state='${state}',"askId"='two',"endedAt"=now() WHERE id='${id}';`;
/** What has to be there first. */
const before: Record<string, string> = {
  PoolAnswer: row("PoolAsk"),
  PoolVersion: row("PoolAsk") + row("PoolAnswer") + ends("agreed"),
  CreatorLine: row("PlayerCounted"),
  CreatorHold: held() + row("PlayerCounted"),
  CreatorHoldPlayer: held() + row("PlayerCounted") + row("CreatorHold"),
  CreatorQuestion: row("CreatorStatement"),
};
const withRows = (table: string, change: Change = {}) => (before[table] ?? "") + row(table, change);
/** One line for each step: its kind, what it comes from and its cents. */
const lines = (...steps: [kind: string, refId: string, cents: number][]) =>
  steps
    .map(([kind, refId, cents], at) =>
      row("CreatorLine", { id: `'line-${at}'`, kind: `'${kind}'`, refId: `'${refId}'`, cents: `${cents}` }),
    )
    .join("");

type Rule = [constraint: string, bad: string, fine: string];
const check = (table: string, name: string, bad: Change, fine: Change = {}): Rule => [
  `${table}_${name}_check`,
  withRows(table, bad),
  withRows(table, fine),
];
const twice = (table: string, name: string, second: Change, other: Change): Rule => [
  `${table}_${name}`,
  withRows(table) + row(table, second),
  withRows(table) + row(table, other),
];

/** Each rule, with SQL it refuses and SQL beside it that goes in. */
function rules(): Rule[] {
  const long = (length: number) => `repeat('é',${length})`,
    months = ["'2027-13'", "'2027-4'", "''"];
  const answered = { answer: "'It was refunded.'", answeredById: "'staff'", answeredAt: "now()" };
  const asked = row("PoolAsk"),
    counted = row("PlayerCounted"),
    yes = row("PoolAnswer"),
    agreed = ends("agreed"),
    version = row("PoolVersion");
  const pool = asked + yes + version + agreed,
    silent = { answer: "NULL", answeredAt: "NULL" };
  const older = { playerUserId: "'older'", moneyInId: "'paid-older'" },
    again = { moneyInId: "'paid-2'" };
  const change = 'UPDATE "PoolAnswer" SET answer=\'no\',"answeredAt"=now();',
    drop = 'DELETE FROM "PoolAnswer";';
  const answer = (bad: string, fine: string): Rule => ["PoolAnswer_open_change", asked + yes + bad, asked + yes + fine];
  const whole = (bad: string): Rule => ["PoolVersion_whole", bad, pool];
  const ended = (bad: string): Rule => ["PoolAsk_whole", bad, pool];
  const payment = (bad: Change, fine: Change): Rule => [
    "PlayerCounted_fits",
    row("PlayerCounted", bad),
    row("PlayerCounted", fine),
  ];
  const line = (bad: string, fine: string): Rule => ["CreatorLine_fits", counted + bad, counted + fine];
  const player = (bad: string, fine = holds()): Rule => ["CreatorHoldPlayer_fits", counted + bad, counted + fine];
  const hold = (bad: string): Rule => ["CreatorHold_whole", counted + bad, counted + holds()];
  const pay = row("CreatorHold"),
    inHold = row("CreatorHoldPlayer");
  return [
    ...["PoolAsk", "PoolVersion"].flatMap(table =>
      each({ percent: "12" }, { percent: "25" }, { clips: "40" }, { clips: "0" }).map(bad => check(table, "deal", bad)),
    ),
    ...["0", "5", "10", "15", "20"].flatMap(percent =>
      ["30", "50", "70"].map(clips => check("PoolAsk", "deal", { percent, clips: "100" }, { percent, clips })),
    ),
    check("PoolAsk", "ended", { endedAt: "now()" }),
    check("PoolAsk", "ended", { state: "'taken_back'" }, { state: "'taken_back'", endedAt: "now()" }),
    check("PoolAnswer", "answered", { answer: "NULL" }, silent),
    check("PoolAnswer", "answered", { answeredAt: "NULL" }, { answer: "'no'" }),
    ...months.map(period => check("PoolVersion", "fromPeriod", { fromPeriod: period })),
    // It starts after the month it was agreed in, by the clock in Chicago: March still has five hours when April has begun in UTC.
    check("PoolVersion", "fromPeriod", { fromPeriod: "'2027-03'" }),
    check("PoolVersion", "fromPeriod", { fromPeriod: "'2027-02'" }, { fromPeriod: "'2027-05'" }),
    check("PoolVersion", "fromPeriod", { at: "'2027-04-01T05:00Z'" }, { at: "'2027-04-01T04:59:59Z'" }),
    ...each(
      { creatorUserId: "'player'" },
      { creatorUserId: "'maker'" },
      { playerUserId: "'maker'", moneyInId: "'paid-maker'" },
    ).map(same => check("PlayerCounted", "people", same)),
    ...["''", "'a'", "'Clip'", "'fan clip'", "'_clip'", "'clip2'", "repeat('a',33)"].map(kind =>
      check("PlayerCounted", "kind", { kind }, { kind: "'stream'" }),
    ),
    check("PlayerCounted", "cents", { cents: "-1" }, { cents: "0" }),
    check("PlayerCounted", "rules", { rules: "0" }, { rules: "2" }),
    check("CreatorLine", "cents", { cents: "0" }, { cents: "1" }),
    [
      "CreatorHoldPlayer_cents_check",
      withRows("CreatorHoldPlayer", { cents: "-1" }),
      withRows("CreatorHoldPlayer") +
        counted.replace("'g'", "'g-2'") +
        row("CreatorHoldPlayer", { gameId: "'g-2'", cents: "0" }),
    ],
    check("CreatorQuestion", "words", { lineKey: long(101) }, { lineKey: long(100) }),
    check("CreatorQuestion", "words", { says: long(501) }, { says: long(500) }),
    check("CreatorQuestion", "words", { ...answered, answer: long(1001) }, { ...answered, answer: long(1000) }),
    ...each({ lineKey: "''" }, { says: "''" }, { ...answered, answer: "''" }).map(empty =>
      check("CreatorQuestion", "words", empty),
    ),
    ...Object.keys(answered).map(column =>
      check("CreatorQuestion", "answered", { ...answered, [column]: "NULL" }, answered),
    ),

    twice("PoolAsk", "open_key", { id: "'2'" }, { id: "'2'", studioUserId: "'player'" }),
    [
      "PoolAsk_open_key",
      asked + row("PoolAsk", { id: "'2'" }),
      asked + ends("taken_back") + row("PoolAsk", { id: "'2'" }),
    ],
    ["PoolVersion_askId_key", pool + row("PoolVersion", { id: "'2'", fromPeriod: "'2027-05'" }), pool],
    twice("CreatorStatement", "creatorUserId_period_key", { id: "'2'" }, { id: "'2'", period: "'2027-04'" }),
    [
      "CreatorLine_kind_refId_gameId_playerUserId_key",
      counted + lines(["player_back", "turn-1", 90], ["player_back", "turn-1", 90]),
      counted + lines(["player_back", "turn-1", 90], ["player_back", "turn-3", 90]),
    ],
    // One player for a game, whoever brings them again and whichever post, payment and month it is.
    twice(
      "PlayerCounted",
      "pkey",
      { creatorUserId: "'older'", postId: "'p-2'", ...again, period: "'2027-04'" },
      { gameId: "'g-2'" },
    ),
    twice("PlayerCounted", "pkey", {}, older),
    twice("PlayerBrought", "pkey", { postId: "'p-2'" }, { gameId: "'g-2'" }),
    twice("PoolAnswer", "pkey", {}, { userId: "'player'" }),
    ["CreatorHoldPlayer_pkey", counted + holds() + row("CreatorHoldPlayer", { cents: "0" }), counted + holds()],
    ["CreatorHold_pkey", counted + holds() + row("CreatorHold", { studioUserId: "'older'" }), counted + holds()],

    // Nobody is counted by somebody else's payment, by an extra they bought, or by one that isn't there.
    payment({ moneyInId: "'paid-older'" }, {}),
    payment({ playerUserId: "'older'" }, older),
    payment({ moneyInId: "'in-player'" }, again),

    // Nobody is added to a question that is over, and an answer to one stays as it is. Only a question that was taken back lets go of them.
    // One that is open doesn't, or the next yes would agree without the person who said no.
    ...["agreed", "taken_back"].map((state): Rule => ["PoolAnswer_open", asked + ends(state) + yes, asked + yes]),
    answer(agreed + change, change),
    answer(ends("taken_back") + change, change + change),
    answer(drop, ends("taken_back") + drop),
    answer(agreed + drop, ends("taken_back") + drop),
    answer(`UPDATE "PoolAnswer" SET "userId"='player'`, `UPDATE "PoolAnswer" SET answer=NULL,"answeredAt"=NULL`),
    // A pool is what everyone agreed to.
    whole(asked + yes + version),
    whole(asked + yes + version + ends("taken_back")),
    whole(asked + version + agreed),
    ...[{ answer: "'no'" }, silent].map(other =>
      whole(asked + yes + row("PoolAnswer", { userId: "'player'", ...other }) + version + agreed),
    ),
    ...each({ percent: "20" }, { clips: "50" }, { studioUserId: "'player'" }).map(other =>
      whole(asked + yes + row("PoolVersion", other) + agreed),
    ),
    // And one that was agreed to has its pool, whether everyone said yes or not.
    ended(asked + yes + agreed),
    ended(asked + row("PoolAnswer", { answer: "'no'" }) + agreed),
    ended(asked + agreed),
    ended(row("PoolAsk", { state: "'agreed'", endedAt: "now()" })),

    // What was taken is never below zero, and with what was fake never above what the player brought.
    line(row("CreatorLine", { creatorUserId: "'older'" }), row("CreatorLine")),
    line(row("CreatorLine", { studioUserId: "'older'" }), row("CreatorLine")),
    line(row("CreatorLine", { refId: "'back-player'" }), row("CreatorLine")),
    line(row("CreatorLine", { refId: "'h'" }), row("CreatorLine")),
    // A dispute that was turned round takes nobody off, and only that puts them back.
    line(row("CreatorLine", { refId: "'turn-2'" }), row("CreatorLine")),
    line(
      lines(["player_back", "turn-1", 188], ["player_again", "turn-3", 188]),
      lines(["player_back", "turn-1", 188], ["player_again", "turn-2", 188]),
    ),
    line(row("CreatorLine", { cents: "189" }), row("CreatorLine")),
    line(lines(["player_again", "turn-2", 1]), lines(["player_back", "turn-1", 1], ["player_again", "turn-2", 1])),
    line(
      lines(["player_back", "turn-1", 188], ["player_again", "turn-2", 188], ["player_back", "turn-3", 189]),
      lines(["player_back", "turn-1", 188], ["player_again", "turn-2", 188], ["player_back", "turn-3", 188]),
    ),
    line(
      lines(["player_back", "turn-1", 188], ["player_back", "turn-3", 1]),
      lines(["player_back", "turn-1", 187], ["player_back", "turn-3", 1]),
    ),
    ...["fake", "fake_pool"].flatMap(kind => [
      // Without a hold, with one that nobody has answered, and with one that was let go.
      ...["", holds(), holds() + over("paid")].map(bad =>
        line(bad + lines([kind, "h", 188]), holds() + over("fake") + lines([kind, "h", 188])),
      ),
      line(
        holds("h", 100) + over("fake") + lines([kind, "h", 101]),
        holds("h", 100) + over("fake") + lines([kind, "h", 100], ["player_back", "turn-1", 88]),
      ),
      line(
        holds() + over("fake") + lines([kind, "h", 188], ["player_back", "turn-1", 1]),
        holds() + over("fake") + lines([kind, "h", 187], ["player_back", "turn-1", 1]),
      ),
    ]),
    line(
      holds("h", 100) + over("fake") + lines(["fake", "h", 100], ["fake_pool", "h", 1]),
      holds("h", 100) + over("fake") + lines(["fake", "h", 99], ["fake_pool", "h", 1]),
    ),

    // A player is in the hold of the creator, the studio and the month they were counted for, and in one open hold at most.
    player(held() + over("paid") + pay + inHold),
    player(held("h", 188, { who: "older" }) + pay + inHold),
    player(held("h", 188, { month: "2027-04" }) + pay + inHold),
    player(held() + row("CreatorHold", { studioUserId: "'older'" }) + inHold),
    player(holds("h", 100) + holds("h-2", 88), holds("h", 100) + over("paid") + holds("h-2", 188)),
    player(holds("h", 100) + over("fake") + holds("h-2", 89), holds("h", 100) + over("fake") + holds("h-2", 88)),
    player(holds("h", 189)),
    // The hold is one creator's, about somebody else's studio, and what its players add up to.
    hold(held() + pay),
    hold(held() + pay + row("CreatorHoldPlayer", { cents: "187" })),
    hold(held("h", 188, { game: "'g'" }) + pay + inHold),
    hold(held("h", 188, { part: "older" }) + pay + inHold),
    hold(held() + row("CreatorHold", { studioUserId: "'rosa'" })),
    [
      "CreatorHoldPlayer_whole",
      counted +
        row("PlayerCounted", { gameId: "'g-2'" }) +
        holds() +
        "SET CONSTRAINTS ALL IMMEDIATE;" +
        row("CreatorHoldPlayer", { gameId: "'g-2'" }),
      counted + holds(),
    ],
  ];
}

/** What the Worker of one version back writes for one person: a play, a sale that goes back, a share change, a hold, a final month and a deleted account. */
const olderWrites = (user: string, month: string) => `
  INSERT INTO "PlayPass" (id,"gameId","pullId","userId","madeAt","expiresAt") VALUES ('${user.padEnd(22, "0")}','g','pull','${user}',now(),now()+interval '1 day');
  INSERT INTO "PlaySession" (id,"gameId","pullId","passId","userId",basis,"tokenHash","startedAt")
    VALUES ('play-${user}','g','pull','${user.padEnd(22, "0")}','${user}','member',repeat('a',64),now());
  INSERT INTO "PlayDay" (id,day,"userId","gameId",seconds) VALUES ('day-${user}','${month}-20','${user}','g',3600);
  INSERT INTO "MoneyIn" (id,kind,"sourceId","paymentId","gameId","makerUserId",period,cents,"taxCents","feeCents","makersCents","rukenCents",rules,at)
    VALUES ('in-${user}','extra','sale-${user}','pay-${user}','g','maker','2027-03',499,0,44,319,136,1,now());
  INSERT INTO "MoneyBack" (id,"moneyInId",turn,kind,"refId",period,cents,"taxCents","makersCents","fanCents","rukenCents","lostCents",at)
    VALUES ('back-${user}','in-${user}',1,'refund','refund-${user}','2027-04',499,0,319,0,136,44,now());
  INSERT INTO "ShareAsk" (id,"studioUserId",state,"askedAt") VALUES ('ask-${user}','${user}','open',now());
  INSERT INTO "SharePart" ("askId","userId",percent,answer,"answeredAt") VALUES ('ask-${user}','${user}',100,'yes',now());
  UPDATE "ShareAsk" SET state='agreed',"endedAt"=now() WHERE id='ask-${user}';
  INSERT INTO "SplitVersion" (id,"studioUserId","fromPeriod","askId",at) VALUES ('split-${user}','${user}','2027-04','ask-${user}',now());
  INSERT INTO "SplitShare" ("versionId","userId",percent) VALUES ('split-${user}','${user}',100);
  ${held(`hold-${user}`, 100, { who: user })}
  UPDATE "MoneyHold" SET state='paid',"askId"='two-${user}',"endedAt"=now() WHERE id='hold-${user}';
  INSERT INTO "LedgerPeriod" (period) VALUES ('${month}');
  INSERT INTO "JournalEntry" (id,"idempotencyKey",period,kind,"linesHash") VALUES ('entry-${user}','key-${user}','${month}','payment','hash');
  INSERT INTO "JournalLine" (id,"entryId",account,"makerUserId",amount)
    VALUES ('bank-${user}','entry-${user}','bank:held',NULL,100),('owed-${user}','entry-${user}','maker:maker:payable','maker',-100);
  UPDATE "LedgerPeriod" SET state='closed',"closedAt"=now() WHERE period='${month}';
  INSERT INTO "Statement" (id,"makerUserId",period,document,"totalsHash") VALUES ('statement-${user}','maker','${month}','{}','hash');
  INSERT INTO "StatementQuestion" (id,"statementId","lineKey","userId",says,"askedAt") VALUES ('why-${user}','statement-${user}','fans','maker','Why?',now());
  UPDATE "LedgerPeriod" SET state='final',"finalAt"=now() WHERE period='${month}';
  UPDATE "User" SET name='',email='gone-${user}@test.ruken.invalid',"phoneNumber"=NULL,status='deleted' WHERE id='${user}';
  SET CONSTRAINTS ALL IMMEDIATE;
`;
/** Each membership payment: its id, and who paid it. */
const paid = [
  ["paid", "player"],
  ["paid-2", "player"],
  ["paid-older", "older"],
  ["paid-maker", "maker"],
] as const;
const turn = (at: number, kind: string) =>
  `('turn-${at}','paid',${at},'${kind}','case-${at}','2027-04',999,0,470,0,470,59,now())`;
const existing = `
  INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['maker','player','older','rosa']) AS id;
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt")
    VALUES ('g','testorbit2','test-orbit','maker','Orbit',now()),('g-2','testmoss22','test-moss','maker','Moss',now());
  INSERT INTO "GamePull" (id,"gameId","commitSha","fileCount","totalBytes","pulledAt") VALUES ('pull','g',repeat('0',40),1,1,now());
  INSERT INTO "LedgerPeriod" (period) VALUES ('2027-03'),('2027-04');
  INSERT INTO "MembershipCharge" (id,"userId",provider,"providerPaymentId",cents,"periodStart","periodEnd","paidAt")
    VALUES ${paid.map(([id, who]) => `('sub-${id}','${who}','fake','pay-${id}',999,'2027-03-01T06:00Z','2027-04-01T05:00Z','2027-03-01T06:00Z')`).join()};
  INSERT INTO "MoneyIn" (id,kind,"sourceId","paymentId",period,cents,"taxCents","feeCents","makersCents","rukenCents",rules,at)
    VALUES ${paid.map(([id]) => `('${id}','membership','sub-${id}','pay-${id}','2027-03',999,0,59,470,470,1,now())`).join()};
  INSERT INTO "MoneyBack" (id,"moneyInId",turn,kind,"refId",period,cents,"taxCents","makersCents","fanCents","rukenCents","lostCents",at)
    VALUES ${turn(1, "dispute")},${turn(2, "reversed")},${turn(3, "dispute")};
  ${olderWrites("player", "2026-11")}
`;

it("only creates, and its rollback locks, checks and then drops", () => {
  expect(() => audit(sql(unit))).not.toThrow();
  // Deleting an account writes to `Game` before `User`. A file that locked them the other way round could deadlock with it.
  expect(/REFERENCES "(Game|User)"/.exec(sql(unit))?.[1]).toBe("Game");
  const [begin, timeout, locked, guard, ...drops] = statementsOf(rollback);
  expect([begin, timeout, drops.pop()]).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'", "COMMIT"]);
  expect(
    /^LOCK TABLE (.+) IN ACCESS EXCLUSIVE MODE$/.exec(locked!)?.[1]?.replaceAll('"', "").split(", ").sort(),
  ).toEqual(tables.toSorted());
  expect(guard).toStartWith("DO $$");
  expect(drops.toSorted()).toEqual(
    [
      ...tables.map(table => `DROP TABLE "${table}"`),
      ...functions.map(name => `DROP FUNCTION "${name}"()`),
      ...Object.keys(enums).map(name => `DROP TYPE "${name}"`),
    ].sort(),
  );
});

it("adds only new objects, keeps the books as they are, refuses to drop rows, restores empty tables exactly and applies again", async () => {
  const id = crypto.randomUUID().replaceAll("-", "");
  // `full` gets rows that nothing can take out again, so the rollback runs on `empty`.
  const names = [`ruken_slice10a_pay_full_${id}`, `ruken_slice10a_pay_empty_${id}`] as const;
  const address = (name: string) => new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database }),
    open: pg.Client[] = [];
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
      beside = await connect(names[0]),
      empty = await connect(names[1]),
      second = await connect(names[1]);
    for (const db of [full, empty]) {
      for (const folder of folders) if (folder < unit) await db.query(sql(folder));
      await db.query(existing);
    }
    const start = await whole(full),
      untouched = await whole(empty);

    // Everything new is there, and every older table is as it was.
    await full.query(sql(unit));
    const now = await whole(full);
    expect(now.tables.map(table => table.tablename as string).sort()).toEqual(
      [...start.tables.map(table => table.tablename as string), ...tables].sort(),
    );
    expect(now.types.filter(type => !start.types.some(old => old.typname === type.typname))).toEqual(
      Object.entries(enums).map(([typname, labels]) => ({ typname, labels })),
    );
    expect(
      now.functions
        .filter(made => !start.functions.includes(made))
        .map(made => /FUNCTION public\."(\w+)"/.exec(made)?.[1])
        .sort(),
    ).toEqual(functions.toSorted());
    expect(now.functions).toEqual(expect.arrayContaining(start.functions));
    expect(await fingerprint(full, tables)).toEqual(start.tables);
    const on = "conrelid=ANY(SELECT quote_ident(t)::regclass FROM unnest($1::text[]) t)";
    const constraints = (where: string) =>
      values(full, `SELECT conname FROM pg_constraint WHERE ${where} AND ${on}`, [tables]);
    expect(await constraints("contype='f' AND confdeltype<>'r'")).toEqual([]);
    expect(
      (
        await values(
          full,
          `SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND ${on.replace("conrelid", "tgrelid")}`,
          [tables],
        )
      ).sort(),
    ).toEqual(triggers.toSorted());

    // Each rule refuses a bad row and lets the good one beside it in, and no rule goes without a try.
    const tried = rules(),
      settled = "SET CONSTRAINTS ALL IMMEDIATE;";
    for (const [constraint, bad, fine] of tried) {
      await expect(undone(full, `${bad};${settled}`), bad).rejects.toMatchObject({ constraint });
      await undone(full, `${fine};${settled}`);
    }
    const listed = (like: string) =>
      values(
        full,
        `SELECT indexname FROM pg_indexes WHERE schemaname='public' AND tablename=ANY($1)
      AND indexname NOT LIKE '%_pkey' AND indexdef ${like} 'CREATE UNIQUE%'`,
        [tables],
      );
    expect(
      [...new Set(tried.map(([constraint]) => constraint).filter(name => !name.endsWith("_pkey")))].sort(),
    ).toEqual([...(await constraints("contype='c'")), ...(await listed("LIKE")), ...guards].sort());
    expect((await listed("NOT LIKE")).sort()).toEqual(indexes.toSorted());
    expect(
      await values(
        full,
        `SELECT tgname FROM pg_trigger WHERE tgrelid = '"PlayerCounted"'::regclass
      AND tgnewtable = 'inserted' AND tgtype = 4 ORDER BY tgname`,
      ),
    ).toEqual(["PlayerCounted_fits", "PlayerCounted_open_period"]);

    // A question ends once, and only the time it ended changes with that.
    const others: Change = {
      id: "'2'",
      studioUserId: "'player'",
      percent: "20",
      clips: "50",
      askedAt: "now() + interval '1 day'",
    };
    expect([...Object.keys(others), "state", "endedAt"].sort()).toEqual([
      "askedAt",
      "clips",
      "endedAt",
      "id",
      "percent",
      "state",
      "studioUserId",
    ]);
    for (const [column, value] of Object.entries(others)) {
      await expect(undone(full, `${row("PoolAsk")} UPDATE "PoolAsk" SET "${column}"=${value}`), column).rejects.toThrow(
        "changes only when its state moves",
      );
      await expect(
        undone(full, `${row("PoolAsk")} UPDATE "PoolAsk" SET state='agreed',"endedAt"=now(),"${column}"=${value}`),
        column,
      ).rejects.toThrow("may only change");
    }
    for (const [from, to] of [
      ["agreed", "taken_back"],
      ["agreed", "open"],
      ["taken_back", "agreed"],
      ["taken_back", "open"],
    ] as const)
      await expect(undone(full, `${row("PoolAsk")} ${ends(from)} UPDATE "PoolAsk" SET state='${to}'`)).rejects.toThrow(
        `moving ${from} → ${to} is not allowed`,
      );
    await expect(undone(full, `${row("PoolAsk")} DELETE FROM "PoolAsk"`)).rejects.toThrow(
      "PoolAsk rows are never deleted",
    );

    // The row's foreign keys run before the statement's checks. The payment must exist as well as belong to the player.
    await expect(undone(full, row("PlayerCounted", { moneyInId: "'none'" }))).rejects.toMatchObject({
      code: "23503",
      constraint: "PlayerCounted_moneyInId_fkey",
    });
    const batch = (change: Change) =>
      row("PlayerCounted").slice(0, -1) +
      ", (" +
      Object.values({ ...good.PlayerCounted, gameId: "'g-2'", ...change }).join(",") +
      ");";
    await expect(full.query(batch({ moneyInId: "'paid-older'" }))).rejects.toMatchObject({
      code: "23514",
      constraint: "PlayerCounted_fits",
      message: "payment paid-older is not a membership payment of the player who is counted by it",
    });
    expect(await values(full, 'SELECT "gameId" FROM "PlayerCounted"')).toEqual([]);
    await expect(full.query(batch({ period: "'2026-11'" }))).rejects.toMatchObject({
      code: "23001",
      message: "period 2026-11 is final and takes no new entries",
    });
    expect(await values(full, 'SELECT "gameId" FROM "PlayerCounted"')).toEqual([]);
    await undone(full, batch({ period: "'2027-04'" }));

    // A final month takes no more of a creator's money.
    for (const table of ["PlayerCounted", "CreatorLine", "CreatorStatement"])
      await expect(undone(full, withRows(table, { period: "'2026-11'" })), table).rejects.toThrow(
        "period 2026-11 is final and takes no new entries",
      );

    // Nor does a month that isn't there.
    for (const table of ["PlayerCounted", "CreatorLine", "CreatorStatement"])
      await expect(undone(full, withRows(table, { period: "'2027-05'" })), table).rejects.toMatchObject({
        constraint: `${table}_period_fkey`,
      });

    // The post a player came from stays the first one, and the row can go.
    await expect(undone(full, `${row("PlayerBrought")} UPDATE "PlayerBrought" SET "postId"='p-2'`)).rejects.toThrow(
      "PlayerBrought is append-only: UPDATE",
    );
    await undone(full, `${row("PlayerBrought")} DELETE FROM "PlayerBrought"`);

    // A question gets its answer once, nothing else of it changes, and it can go with its answer.
    const asked = withRows("CreatorQuestion"),
      answers = `UPDATE "CreatorQuestion" SET answer='It was refunded.',"answeredById"='staff',"answeredAt"=now();`;
    await undone(full, `${asked} ${answers} DELETE FROM "CreatorQuestion"`);
    for (const change of ["answer='No.'", `answer=NULL,"answeredById"=NULL,"answeredAt"=NULL`])
      await expect(undone(full, `${asked} ${answers} UPDATE "CreatorQuestion" SET ${change}`), change).rejects.toThrow(
        "CreatorQuestion is append-only: UPDATE",
      );
    for (const [column, value] of Object.entries({
      id: "'2'",
      statementId: "'2'",
      lineKey: "'2'",
      userId: "'older'",
      says: "'2'",
      askedAt: "now() + interval '1 day'",
    }))
      await expect(undone(full, `${asked} UPDATE "CreatorQuestion" SET "${column}"=${value}`), column).rejects.toThrow(
        "CreatorQuestion is append-only: UPDATE",
      );

    const [pid] = await values(beside, "SELECT pg_backend_pid()");
    /** Until `beside` waits for a lock of the other's. */
    const waits = async () => {
      for (let tries = 0; tries < 200; tries++) {
        if (
          await values(admin, "SELECT 1 WHERE cardinality(pg_blocking_pids($1)) > 0", [pid]).then(rows => rows.length)
        )
          return;
        await Bun.sleep(25);
      }
      throw new Error("It never waited");
    };
    // The last yes and a changed answer in the same moment, and two lines for one player: the second sees the first.
    await full.query(
      row("PlayerBrought") + row("PoolAsk") + row("PoolAnswer") + row("PlayerCounted") + row("CreatorStatement"),
    );
    for (const [first, next, error] of [
      [
        row("PoolVersion") + ends("agreed"),
        `UPDATE "PoolAnswer" SET answer='no'`,
        "is agreed, and takes no UPDATE of an answer",
      ],
      [row("CreatorLine"), row("CreatorLine", { id: "'2'", refId: "'turn-3'" }), "the player brought 188"],
    ] as const) {
      await full.query("BEGIN");
      await full.query(first);
      const late = beside.query(next).then(
        () => "went in",
        (refused: Error) => refused.message,
      );
      await waits();
      await full.query("COMMIT");
      expect(await late).toContain(error);
    }

    // The last two people say yes in the same moment, each by one press that agrees when nobody is missing. The second waits, reads the first
    // one's yes, and makes the pool. Without the wait each would miss the other, and the question would stay open with two yeses.
    const [ask, silence] = [{ askId: "'both'" }, { answer: "NULL", answeredAt: "NULL" }];
    await full.query(
      row("PoolAsk", { id: "'both'", studioUserId: "'player'" }) +
        ["maker", "player"].map(who => row("PoolAnswer", { ...ask, ...silence, userId: `'${who}'` })).join(""),
    );
    const yes = (
      who: string,
    ) => `UPDATE "PoolAnswer" SET answer='yes',"answeredAt"=now() WHERE "askId"='both' AND "userId"='${who}';
      INSERT INTO "PoolVersion" (id,"studioUserId","fromPeriod",percent,clips,"askId",at) SELECT 'both-${who}','player','2027-04',10,70,'both','2027-03-10T18:00Z'
        WHERE NOT EXISTS (SELECT FROM "PoolAnswer" WHERE "askId"='both' AND answer IS DISTINCT FROM 'yes');
      UPDATE "PoolAsk" SET state='agreed',"endedAt"=now() WHERE id='both' AND EXISTS (SELECT FROM "PoolVersion" WHERE "askId"='both');`;
    await full.query("BEGIN");
    await full.query(yes("maker"));
    const last = beside.query(`BEGIN; ${yes("player")} COMMIT`).then(
      () => "went in",
      (refused: Error) => refused.message,
    );
    await waits();
    await full.query("COMMIT");
    expect(await last).toBe("went in");
    expect(
      await values(
        full,
        `SELECT v.id FROM "PoolVersion" v JOIN "PoolAsk" a ON a.id=v."askId" WHERE a.id='both' AND a.state='agreed'`,
      ),
    ).toEqual(["both-player"]);

    // One row in each table: nothing changes or empties the books, the older Worker still writes, and the rollback refuses.
    await full.query("BEGIN");
    await full.query(holds() + row("CreatorQuestion"));
    await full.query("COMMIT");
    const populated = await whole(full);
    const truncates = [...books, "PoolAsk", "PoolAnswer"].map(table => `TRUNCATE "${table}" CASCADE`);
    for (const change of [
      ...books.flatMap(table => [
        `UPDATE "${table}" SET "${Object.keys(good[table]!)[0]!}"='2'`,
        `DELETE FROM "${table}"`,
      ]),
      ...truncates,
    ])
      await expect(full.query(change), change).rejects.toThrow("is append-only");
    await undone(full, olderWrites("older", "2026-12"));
    await expect(undone(full, rollback)).rejects.toThrow("slice10a rollback refused");
    expect((await oneByOne(full, rollback))[0]).toStartWith("slice10a rollback refused");
    expect(await whole(full)).toEqual(populated);

    // Behind a held lock the migration gives up and leaves nothing. Once the lock is gone it goes in.
    await second.query('BEGIN; LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE');
    await expect(empty.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await empty.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(empty)).toEqual(untouched);
    await empty.query(sql(unit));
    const forward = await whole(empty);

    // One row in any single table is enough to refuse, and once the check has passed no row can arrive before the drops.
    for (const table of tables)
      await expect(undone(empty, withRows(table) + rollback)).rejects.toThrow(
        `slice10a rollback refused: "${table}" holds rows`,
      );
    await second.query("SET lock_timeout = '100ms'");
    for (const statement of statementsOf(rollback).slice(0, 4)) await empty.query(statement);
    for (const table of tables) await expect(second.query(row(table))).rejects.toMatchObject({ code: "55P03" });
    await empty.query("ROLLBACK");
    expect(await oneByOne(empty, rollback)).toEqual([]);
    expect(await whole(empty)).toEqual(untouched);

    // It goes in again, and the Prisma schema agrees with the SQL.
    await empty.query(sql(unit));
    expect(await whole(empty)).toEqual(forward);
    for (const folder of folders) if (folder > unit) await empty.query(sql(folder));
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
