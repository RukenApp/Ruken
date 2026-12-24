import { describe, expect, it } from "bun:test";
import { execFile, execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import pg from "pg";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const migrations = "prisma/migrations";
const folders = readdirSync(migrations).filter(folder => /^\d/.test(folder)).sort();
const sql = (folder: string) => readFileSync(`${migrations}/${folder}/migration.sql`, "utf8");
const rollback = (folder: string) => readFileSync(`tests/scripts/rollback/${folder.replace(/^\d+_/, "")}.sql`, "utf8");

const access = "20261223090000_slice8_staff_access";
const record = "20261223090100_slice8_record";
const moderation = "20261223090200_slice8_moderation";
const desk = "20261223090300_slice8_desk";
const childSafety = "20261224090000_slice8_child_safety";
/** AI moderation's one file. It isn't Slice 8's, and is held to the same rules. */
const aiLooks = "20261225090000_ai_looks";
const units = [access, record, moderation, desk, childSafety, aiLooks];
/** What a file's rollback says when it won't drop rows. */
const refusal = (unit: string) => (unit === aiLooks ? "ai_looks" : "slice8") + " rollback refused";
/** The one file that isn't create-only: two columns that hold nothing for a row that is already there. */
const wasUp = "20261224100000_slice8_was_up";
/** The one that changes a rule and no table: a wrong call may empty what a case copied about the person. */
const clears = "20261224110000_slice8_wrong_lock_clears";
const tablesOf: Record<string, string[]> = {
  [access]: ["StaffMember", "StaffTick", "StaffCodeApp", "StaffSession"],
  [record]: ["StaffRecord", "AiCall", "AiSpotCheck", "AiBudget"],
  [moderation]: ["AccountStrike", "AccountHold", "BannedPhone", "PageTakedown", "MediaCheck", "HeldPost", "Appeal", "ModerationNotice"],
  [desk]: ["StaffAsk", "StaffSwitch", "StaffNote", "StaffAway", "StaffLookOver", "StaffPractice", "StaffHowTo", "StaffHowToSuggestion"],
  [childSafety]: ["ChildSafetyCase"],
  [aiLooks]: ["AiLook", "AiFlag", "AiHold"],
};
const tables = units.flatMap(unit => tablesOf[unit]!);
const enums: Record<string, string[]> = {
  StaffJob: ["owner", "lead", "checker", "help", "money", "read_only"],
  StaffRoom: ["to_check", "safety", "help", "money", "record", "set_up"],
  RecordActor: ["person", "ai", "system"],
  AiPort: ["decisions", "writer", "pictures", "links"],
  StrikeReason: ["hateful", "sexual", "scam", "copied", "harassment", "child_safety", "fraud", "threats", "other"],
  HoldKind: ["days", "for_good"],
  MediaKind: ["photo", "banner", "link"],
  MediaState: ["checking", "shown", "held", "refused"],
  HeldPostKind: ["review", "answer", "talk", "reply"],
  HeldPostDecision: ["kept_hidden", "put_back"],
  AppealDecision: ["changed", "kept"],
  ModerationNoticeKind: ["page_report_left_up", "page_report_taken_down", "page_taken_down", "page_back", "picture_refused",
    "picture_back", "link_refused", "link_back", "post_hidden", "post_back", "message_taken_down", "strike", "hold",
    "hold_lifted", "message_report_left_up", "message_report_taken_down", "appeal_changed", "appeal_kept"],
  AskAnswer: ["yes", "no", "taken_back"],
  SuggestionState: ["open", "taken", "left"],
};
const functions = ["AiCall_append_only", "ChildSafetyCase_kept", "StaffRecord_append_only"];
const triggers = ["AiCall_append_only", "AiCall_append_only_truncate", "ChildSafetyCase_kept", "ChildSafetyCase_kept_truncate",
  "StaffRecord_append_only", "StaffRecord_append_only_truncate"];
const checks = ["StaffCodeApp_iv_check", "StaffRecord_action_check", "StaffRecord_why_check", "StaffRecord_detail_check",
  "StaffRecord_actor_check", "AiCall_sure_check", "AiCall_question_check", "AiCall_answer_check", "AiCall_costMicros_check",
  "AiBudget_micros_check", "AccountHold_until_check", "Appeal_words_check", "Appeal_decidedById_check",
  "StaffAsk_answeredById_check", "StaffNote_words_check", "StaffHowTo_body_check", "ChildSafetyCase_answer_check",
  "AiLook_kind_check", "AiLook_state_check", "AiFlag_kind_check", "AiFlag_decision_check", "AiHold_micros_check", "AiHold_lane_check"];
const indexes = ["StaffMember_one_owner_key", "StaffSession_tokenHash_key", "StaffSession_userId_expiresAt_idx",
  "StaffRecord_at_idx", "StaffRecord_actorId_at_idx", "StaffRecord_subjectKind_subjectId_at_idx", "StaffRecord_action_at_idx",
  "AiCall_at_idx", "AiCall_subjectKind_subjectId_idx", "AiSpotCheck_week_idx", "AccountStrike_userId_givenAt_idx",
  "AccountHold_userId_until_idx", "PageTakedown_open_key", "MediaCheck_kind_key_key", "MediaCheck_state_at_idx",
  "MediaCheck_ownerId_idx", "HeldPost_open_key", "Appeal_subjectKind_subjectId_key", "ModerationNotice_userId_studio_at_idx",
  "ModerationNotice_at_idx", "StaffAsk_answer_askedAt_idx", "StaffNote_subjectKind_subjectId_at_idx", "StaffHowTo_slug_key",
  "StaffHowToSuggestion_state_at_idx", "ChildSafetyCase_lockedKey_key", "ChildSafetyCase_key_idx",
  "AiLook_state_dueAt_idx", "AiLook_personId_idx", "AiLook_said_idx", "AiFlag_kind_thingId_idx", "AiFlag_personId_idx", "AiFlag_said_idx", "AiFlag_open_key"];
/** The tables with a foreign key to User, and the column that holds it. */
const people: Record<string, string> = {
  StaffMember: "userId", StaffTick: "userId", StaffCodeApp: "userId", StaffSession: "userId", AccountStrike: "userId",
  AccountHold: "userId", PageTakedown: "pageUserId", MediaCheck: "ownerId", Appeal: "userId", ModerationNotice: "userId",
  StaffAway: "userId", StaffPractice: "userId", AiLook: "personId", AiFlag: "personId",
};

// Step 8's reader -----------------------------------------------------------------------------------------------------

/**
 * Cuts SQL into statements in one walk. A semicolon cuts only outside a string, a quoted name, a dollar-quoted body and
 * a comment. Comments are left out, so a statement always starts with its own first word. Given a comma instead, it
 * cuts one statement into its actions, at the commas outside parentheses too.
 */
function statementsOf(source: string, separator: ";" | "," = ";"): string[] {
  const statements: string[] = [];
  let current = "";
  let at = 0;
  let depth = 0;
  const cut = () => {
    if (current.trim()) statements.push(current.trim());
    current = "";
  };
  const end = (index: number, length: number) => {
    if (index < 0) throw new Error("The SQL ends inside a quote or a comment");
    return index + length;
  };
  while (at < source.length) {
    const from = at;
    const char = source[at]!;
    const tag = char === "$" && !/[\w$]/.test(source[at - 1] ?? "") ? /^\$(?:[A-Za-z_]\w*)?\$/.exec(source.slice(at, at + 66))?.[0] : undefined;
    if (source.startsWith("--", at)) {
      // Postgres ends one at either character.
      const line = source.slice(at).search(/[\n\r]/);
      at = line < 0 ? source.length : at + line;
      current += " ";
    } else if (source.startsWith("/*", at)) {
      // Postgres nests these.
      let nested = 0;
      do {
        const next = /\/\*|\*\//g;
        next.lastIndex = at;
        const mark = next.exec(source);
        at = end(mark?.index ?? -1, 2);
        nested += mark![0] === "/*" ? 1 : -1;
      } while (nested);
      current += " ";
    } else if (char === "'" || char === '"') {
      // A doubled quote reads as two quoted runs side by side. Only E'' strings take a backslash.
      const escapes = char === "'" && /(?:^|[^\w$])E$/i.test(source.slice(Math.max(0, at - 2), at));
      at++;
      while (at < source.length && source[at] !== char) at += escapes && source[at] === "\\" ? 2 : 1;
      at = end(at < source.length ? at : -1, 1);
      current += source.slice(from, at);
    } else if (tag) {
      at = end(source.indexOf(tag, at + tag.length), tag.length);
      current += source.slice(from, at);
    } else {
      at++;
      if (char === "(") depth++;
      if (char === ")") depth--;
      if (char === separator && (separator === ";" || depth === 0)) cut();
      else current += char;
    }
  }
  cut();
  return statements;
}

/**
 * Throws on anything but one transaction that holds the lock timeout and then the six kinds of 9.1, each on a table this
 * same file creates. `prisma migrate deploy` sends each statement on its own, so the file has to open the transaction:
 * without one SET LOCAL does nothing, and a migration that fails halfway leaves its first half behind.
 */
function audit(source: string) {
  const [begin, timeout, ...statements] = statementsOf(source);
  if (begin !== "BEGIN") throw new Error(`The file must open with BEGIN: ${begin}`);
  if (timeout !== "SET LOCAL lock_timeout = '5s'") throw new Error(`BEGIN must be followed by the lock timeout: ${timeout}`);
  if (statements.pop() !== "COMMIT") throw new Error("The file must end with COMMIT");
  const created = new Set<string>();
  for (const statement of statements) {
    const forbidden = /^(UPDATE|DELETE|INSERT|DROP|TRUNCATE|DO|ALTER\s+TYPE)\b/i.exec(statement);
    if (forbidden) throw new Error(`${forbidden[1]!.toUpperCase()} is not allowed: ${statement}`);
    if (/^CREATE TYPE "\w+" AS ENUM\s*\(/.test(statement)) continue;
    if (/^CREATE FUNCTION "\w+"\(\) RETURNS trigger\s/.test(statement)) continue;
    const table = /^CREATE TABLE "(\w+)"\s*\(/.exec(statement);
    if (table) {
      created.add(table[1]!);
      continue;
    }
    const target = /^ALTER TABLE "(\w+)" ADD CONSTRAINT "\w+"\s+(?:CHECK|FOREIGN KEY)\s*\(/.exec(statement)
      ?? /^CREATE (?:UNIQUE )?INDEX "\w+" ON "(\w+)"\s*\(/.exec(statement)
      ?? /^CREATE TRIGGER "\w+" BEFORE (?:UPDATE OR DELETE|TRUNCATE) ON "(\w+)"\s/.exec(statement);
    if (!target) throw new Error(`Not one of the six kinds: ${statement}`);
    if (statement.startsWith("ALTER") && statementsOf(statement, ",").length > 1) throw new Error(`More than one action: ${statement}`);
    if (!created.has(target[1]!)) throw new Error(`"${target[1]!}" is not made by this file: ${statement}`);
  }
}

/** A row on each of the two tables that `wasUp` adds a column to. */
const takenDown = `
  INSERT INTO "GamePull" (id,"gameId","commitSha","fileCount","totalBytes","connectHosts","pulledAt") VALUES ('pull','g',repeat('a',40),1,1,'{}',now());
  INSERT INTO "GameReview" (id,"gameId","pullId","staffUserId",decision,"decidedAt") VALUES ('review','g','pull','staff','taken_down',now());
  INSERT INTO "PageTakedown" (id,"pageUserId",reason,"byId",at) VALUES ('down','maker','scam','staff',now());
`;

describe("the statement reader", () => {
  const body = `CREATE FUNCTION "f"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM 1; UPDATE "User" SET name = ''; RETURN NEW; END $$`;

  it.each([
    ["a function body with three semicolons is one statement", `${body.replace(" END", "")}; SELECT 1;`, 2],
    ["a tagged body may hold $$", "CREATE FUNCTION f() AS $body$ a; $$ b; $$ c; $body$; SELECT 1", 2],
    ["strings, doubled quotes and quoted names", `SELECT 'a;''b;', "c;d"; SELECT 2`, 2],
    ["an escaped quote in an E string", `SELECT E'a\\';b'; SELECT 2`, 2],
    ["a backslash in a plain string", `SELECT 'a\\'; SELECT 2`, 2],
    ["comments, nested ones too", "SELECT 1 -- a; ' $$\n, 2; /* b; /* c; */ ' d; */ SELECT 3;", 2],
    ["a comment ends at a lone carriage return", "SELECT 1; -- a;\rSELECT 2; -- b;\r\nSELECT 3", 3],
    ["a dollar inside a name opens nothing", "SELECT a$b$c; SELECT d$b$e", 2],
    ["nothing", " ; /* a; */ ; -- b;", 0],
  ] as const)("%s", (_, source, count) => {
    expect(statementsOf(source)).toHaveLength(count);
  });

  it.each(["SELECT 'a;", "DO $$ a;", "SELECT 1; /* a", 'SELECT "a'])("refuses SQL that ends inside a quote: %s", source => {
    expect(() => statementsOf(source)).toThrow("ends inside");
  });

  const opening = `BEGIN; SET LOCAL lock_timeout = '5s'; CREATE TABLE "New" ("id" TEXT); `;
  it("lets the six kinds through on a table of the same file", () => {
    expect(() => audit(`${opening}${body}; CREATE TYPE "T" AS ENUM ('a;b'); CREATE INDEX "i" ON "New"("id");
      ALTER TABLE "New" ADD CONSTRAINT "c" CHECK ("id" <> 'DROP; UPDATE, (');
      ALTER TABLE "New" ADD CONSTRAINT "d" CHECK (coalesce("id", 'a') IN ('b', 'c'));
      ALTER TABLE "New" ADD CONSTRAINT "e" FOREIGN KEY ("id", "id") REFERENCES "User"("id", "id") ON DELETE RESTRICT;
      CREATE TRIGGER "t" BEFORE UPDATE OR DELETE ON "New" FOR EACH ROW EXECUTE FUNCTION "f"(); COMMIT;`)).not.toThrow();
  });

  it.each([
    `DO $$ BEGIN UPDATE "User" SET name = 'x'; END $$`,
    `/* a note */ UPDATE "User" SET name = 'x'`,
    `DELETE FROM "User"`,
    `INSERT INTO "New" VALUES ('x')`,
    `DROP TABLE "User"`,
    `TRUNCATE "User"`,
    `ALTER TYPE "ReportReason" ADD VALUE 'x'`,
    `ALTER TABLE "New" RENAME TO "Newer"`,
    `ALTER TABLE "New" ALTER COLUMN "id" TYPE INTEGER`,
    `ALTER TABLE "User" ADD COLUMN "x" TEXT`,
    `ALTER TABLE "User" ADD CONSTRAINT "c" CHECK (true)`,
    `ALTER TABLE "User" ADD CONSTRAINT "c" FOREIGN KEY ("id") REFERENCES "New"("id")`,
    `CREATE INDEX "i" ON "User"("name")`,
    `CREATE TRIGGER "t" BEFORE UPDATE OR DELETE ON "User" FOR EACH ROW EXECUTE FUNCTION "f"()`,
    `CREATE OR REPLACE FUNCTION "f"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN END $$`,
    `CREATE TABLE "Copy" AS SELECT * FROM "User"`,
    `SET LOCAL lock_timeout = '0'`,
    `ALTER TABLE "New" ADD CONSTRAINT "c" CHECK (true), ALTER COLUMN "id" TYPE INTEGER`,
    `ALTER TABLE "New" ADD CONSTRAINT "c" CHECK ("id" <> ')'), DROP COLUMN "id"`,
    "BEGIN",
    "COMMIT",
    "COMMIT; BEGIN",
    "ROLLBACK",
    "SAVEPOINT a",
  ])("fails a migration that holds: %s", statement => {
    expect(() => audit(`${opening}${statement}; COMMIT;`)).toThrow();
  });

  it("fails a migration that is not one transaction behind the lock timeout", () => {
    const table = `CREATE TABLE "New" ("id" TEXT);`;
    const timeout = "SET LOCAL lock_timeout = '5s';";
    expect(() => audit(`BEGIN; ${timeout} ${table} COMMIT;`)).not.toThrow();
    expect(() => audit(`${timeout} ${table}`)).toThrow("open with BEGIN");
    expect(() => audit(`${timeout} BEGIN; ${table} COMMIT;`)).toThrow("open with BEGIN");
    expect(() => audit(`BEGIN; ${table} COMMIT;`)).toThrow("lock timeout");
    expect(() => audit(`BEGIN; ${timeout} ${table}`)).toThrow("end with COMMIT");
    expect(() => audit(`BEGIN; ${timeout} ${table} COMMIT; ${table}`)).toThrow("end with COMMIT");
  });

  it.each(units)("passes %s", unit => {
    expect(() => audit(sql(unit))).not.toThrow();
  });

  it("adds only two empty columns after them, behind the same lock timeout", () => {
    expect(statementsOf(sql(wasUp))).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'", `ALTER TABLE "GameReview" ADD COLUMN "wasUp" BOOLEAN`,
      `ALTER TABLE "PageTakedown" ADD COLUMN "wasUp" BOOLEAN`, "COMMIT"]);
  });

  it("adds one empty column and replaces the rule for a wrong call, behind the same lock timeout, and its rollback checks first", () => {
    const rule = expect.stringMatching(/^CREATE OR REPLACE FUNCTION "ChildSafetyCase_kept"\(\) RETURNS trigger/) as string;
    expect(statementsOf(sql(clears))).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'", `ALTER TABLE "ChildSafetyCase" ADD COLUMN "clearsAt" TIMESTAMPTZ`, rule, "COMMIT"]);
    expect(statementsOf(rollback(clears))).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'", `LOCK TABLE "ChildSafetyCase" IN ACCESS EXCLUSIVE MODE`,
      expect.stringMatching(/^DO \$\$/), rule, `ALTER TABLE "ChildSafetyCase" DROP COLUMN "clearsAt"`, "COMMIT"]);
  });

  it.each(units)("the rollback of %s locks, checks and drops in one transaction, with no CASCADE and no IF EXISTS on a drop", unit => {
    const [begin, timeout, lock, guard, ...drops] = statementsOf(rollback(unit));
    expect([begin, timeout, drops.pop()]).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'", "COMMIT"]);
    const locked = /^LOCK TABLE (.+) IN ACCESS EXCLUSIVE MODE$/.exec(lock!)?.[1]?.split(", ").map(table => table.replaceAll('"', ""));
    expect(locked?.sort()).toEqual(tablesOf[unit]!.toSorted());
    expect(guard).toStartWith("DO $$");
    for (const drop of drops) {
      expect(drop).toMatch(/^DROP (TRIGGER|FUNCTION|TABLE|TYPE) "/);
      expect(drop).not.toMatch(/\bCASCADE\b/i);
    }
  });
});

// The rehearsal -------------------------------------------------------------------------------------------------------

/** A row in every table the slice reads, on the schema as Slice 7 left it. */
const existing = `
  INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now()
    FROM unnest(ARRAY['maker','player','staff']) AS id;
  INSERT INTO "StaffAssignment" (id,"userId",role) VALUES ('role','staff','curator');
  INSERT INTO "Session" (id,token,"expiresAt","userId","updatedAt") VALUES ('session','token',now(),'player',now());
  INSERT INTO "ComputerKey" (id,"userId",name,"keyHash") VALUES ('key','maker','Laptop','hash');
  INSERT INTO "ComputerSignIn" (id,code,"deviceSecretHash",name,"expiresAt") VALUES ('signin','code','hash','Laptop',now());
  INSERT INTO "DeletionRequest" (id,"userId","requestedAt","purgeAfter") VALUES ('leave','player',now(),now()+interval '14 days');
  INSERT INTO "MakerPage" (id,"userId",handle,name,"updatedAt") VALUES ('page','maker','test-maker','Maker',now());
  INSERT INTO "PageExtra" VALUES ('page','pages/banners/1234567890abcdef.jpg',NULL,now());
  INSERT INTO "PageLink" (id,"pageId",kind,title,url,position,"updatedAt")
    VALUES ('link','page','link','Example','https://test.ruken.invalid',0,now());
  INSERT INTO "PersonLimit" VALUES ('player','maker','mute',now());
  INSERT INTO "FriendSettings" ("userId","changedAt") VALUES ('player',now());
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','testorbit2','test-orbit','maker','Orbit',now());
  INSERT INTO "GameReport" (id,"userId","gameId",reason,"madeAt","changedAt") VALUES ('gr','player','g','broken',now(),now());
  INSERT INTO "PageReport" (id,"userId","pageUserId",reason,"changedAt") VALUES ('pr','player','maker','scam',now());
  INSERT INTO "ReportOutcome" (id,"userId",kind,outcome,"decidedAt") VALUES ('ro','player','game','left_up',now());
  INSERT INTO "InboxState" ("userId","changedAt") VALUES ('player',now());
  INSERT INTO "HelpThread" (id,"gameId","userId",topic,state,"madeAt","lastAt") VALUES ('question','g','player','save','open',now(),now());
  INSERT INTO "HelpMessage" (id,"threadId","userId","fromMaker",words,"madeAt") VALUES ('message','question','player',false,'How?',now());
  INSERT INTO "PlayerReview" (id,"gameId","userId",stars,"playedSeconds","madeAt","changedAt") VALUES ('r','g','player',5,900,now(),now());
  INSERT INTO "ReviewAnswer" ("reviewId","userId",words,"madeAt","changedAt") VALUES ('r','maker','Thanks',now(),now());
  INSERT INTO "Talk" (id,"gameId","userId",title,"madeAt","changedAt") VALUES ('t','g','player','Jump',now(),now());
  INSERT INTO "TalkReply" (id,"talkId","userId",words,"madeAt","changedAt") VALUES ('p','t','maker','Go',now(),now());
`;

/** One good row for each new table. `user` is the person it names, if it names one. */
const rows: Record<string, (user: string) => string> = {
  StaffMember: user => `INSERT INTO "StaffMember" ("userId",job,"addedAt","addedById") VALUES ('${user}','checker',now(),'owner')`,
  StaffTick: user => `INSERT INTO "StaffTick" VALUES ('${user}','help','owner',now())`,
  StaffCodeApp: user => `INSERT INTO "StaffCodeApp" ("userId",sealed,iv,"madeAt") VALUES ('${user}','\\x00',decode(repeat('00',12),'hex'),now())`,
  StaffSession: user => `INSERT INTO "StaffSession" (id,"userId","memberSessionId","tokenHash","madeAt","seenAt","expiresAt")
    VALUES ('session','${user}','member','hash',now(),now(),now())`,
  StaffRecord: () => `INSERT INTO "StaffRecord" (id,at,actor,"actorId",action,room,detail)
    VALUES ('line',now(),'person','staff','report.page.take_down','safety','{"count":1}')`,
  AiCall: () => `INSERT INTO "AiCall" (id,at,port,adapter,purpose,sure) VALUES ('call',now(),'decisions','fake','sort',100)`,
  AiSpotCheck: () => `INSERT INTO "AiSpotCheck" VALUES ('call','2026-12-21','staff',true,now())`,
  AiBudget: () => `INSERT INTO "AiBudget" (month,"limitMicros","changedById","changedAt") VALUES ('2026-12-01',0,'owner',now())`,
  AccountStrike: user => `INSERT INTO "AccountStrike" (id,"userId",reason,"givenById","givenAt","fadesAt")
    VALUES ('strike','${user}','scam','staff',now(),now()+interval '1 year')`,
  AccountHold: user => `INSERT INTO "AccountHold" (id,"userId",kind,reason,"fromAt",until,"madeById")
    VALUES ('hold','${user}','days','scam',now(),now()+interval '7 days','staff')`,
  BannedPhone: () => `INSERT INTO "BannedPhone" VALUES (repeat('a',64),now())`,
  PageTakedown: user => `INSERT INTO "PageTakedown" (id,"pageUserId",reason,"byId",at) VALUES ('takedown','${user}','scam','staff',now())`,
  MediaCheck: user => `INSERT INTO "MediaCheck" (id,"ownerId",kind,key,state,at) VALUES ('check','${user}','photo','photos/a.jpg','held',now())`,
  HeldPost: () => `INSERT INTO "HeldPost" (id,kind,"postId","aiCallId","hiddenAt") VALUES ('post','talk','t','call',now())`,
  Appeal: user => `INSERT INTO "Appeal" (id,"userId","subjectKind","subjectId",words,"askedAt","firstCallById")
    VALUES ('appeal','${user}','strike','strike','Please look',now(),'staff')`,
  ModerationNotice: user => `INSERT INTO "ModerationNotice" (id,"userId",kind,at) VALUES ('notice','${user}','strike',now())`,
  StaffAsk: () => `INSERT INTO "StaffAsk" (id,kind,why,"askedById","askedAt") VALUES ('ask','ban','Fraud','staff',now())`,
  StaffSwitch: () => `INSERT INTO "StaffSwitch" VALUES ('uploads',true,'Broken','staff',now())`,
  StaffNote: () => `INSERT INTO "StaffNote" VALUES ('note','account','player','Watch','staff',now())`,
  StaffAway: user => `INSERT INTO "StaffAway" VALUES ('${user}',now(),now(),'owner')`,
  StaffLookOver: () => `INSERT INTO "StaffLookOver" VALUES ('line','owner',true,NULL,now())`,
  StaffPractice: user => `INSERT INTO "StaffPractice" VALUES ('${user}','case','let_in','let_in',now())`,
  StaffHowTo: () => `INSERT INTO "StaffHowTo" VALUES ('howto','safety','reports','Reports','Read it','owner',now())`,
  ChildSafetyCase: user => `INSERT INTO "ChildSafetyCase" (id,kind,"subjectId",key,"lockedKey","wasUp","uploaderId",facts,"lockedAt","lockedById")
    VALUES ('case','photo','check','photos/a.jpg','locked/a.jpg',true,'${user}','{"name":"Test"}',now(),'staff')`,
  AiLook: user => `INSERT INTO "AiLook" (kind,"thingId","personId",state,"dueAt",at) VALUES ('review','r','${user}','waiting',now(),now())`,
  AiFlag: user => `INSERT INTO "AiFlag" (id,kind,"thingId","personId",reason,"wouldHide",at) VALUES ('flag','review','r','${user}','scam',true,now())`,
  AiHold: () => `INSERT INTO "AiHold" (id,month,micros,lane,at) VALUES ('held','2026-12-01',100,'words',now())`,
  StaffHowToSuggestion: () => `INSERT INTO "StaffHowToSuggestion" VALUES ('idea','howto','Say more','call','open',now())`,
};
/** What a row's foreign key needs first, where that is not a person. */
const needs: Record<string, string> = { AiSpotCheck: "AiCall", StaffHowToSuggestion: "StaffHowTo" };

const values = async (db: pg.Client, query: string, params: unknown[] = []) =>
  (await db.query({ text: query, values: params, rowMode: "array" })).rows.map(row => row[0] as string);

/** Every table's columns (without the database's own name), constraints, indexes, triggers and rows. */
async function fingerprint(db: pg.Client, exclude: string[] = []) {
  const found = (await db.query(`
    SELECT t.tablename,
      (SELECT json_agg(to_jsonb(c) - '{table_catalog,udt_catalog}'::text[] ORDER BY ordinal_position) FROM information_schema.columns c
       WHERE table_schema='public' AND table_name=t.tablename) AS columns,
      (SELECT json_agg(ARRAY[conname::text,pg_get_constraintdef(oid)] ORDER BY conname)
       FROM pg_constraint WHERE conrelid=quote_ident(t.tablename)::regclass) AS constraints,
      (SELECT json_agg(indexdef ORDER BY indexname) FROM pg_indexes i
       WHERE i.schemaname='public' AND i.tablename=t.tablename) AS indexes,
      (SELECT json_agg(pg_get_triggerdef(oid) ORDER BY tgname) FROM pg_trigger
       WHERE tgrelid=quote_ident(t.tablename)::regclass AND NOT tgisinternal) AS triggers
    FROM pg_tables t WHERE schemaname='public' AND NOT (tablename=ANY($1)) ORDER BY tablename`, [exclude])).rows;
  for (const table of found)
    table.data = await values(db, `SELECT md5(row_to_json(t)::text) AS hash FROM "${table.tablename}" t ORDER BY hash`);
  return found;
}
const typesOf = async (db: pg.Client) => (await db.query(`SELECT typname, json_agg(enumlabel ORDER BY enumsortorder) AS labels
  FROM pg_type JOIN pg_enum ON enumtypid=pg_type.oid WHERE typnamespace='public'::regnamespace GROUP BY typname ORDER BY typname`)).rows;
const functionsOf = (db: pg.Client) => values(db, `SELECT pg_get_functiondef(oid) FROM pg_proc
  WHERE pronamespace='public'::regnamespace ORDER BY proname`);
const whole = async (db: pg.Client, exclude: string[] = []) => ({ tables: await fingerprint(db, exclude), types: await typesOf(db), functions: await functionsOf(db) });

/** Runs a query and puts everything back, whether it worked or not. */
async function undone(db: pg.Client, query: string) {
  await db.query("BEGIN");
  try {
    await db.query(query);
  } finally {
    await db.query("ROLLBACK");
  }
}

/** Sends a file as `psql -f` does: each statement on its own, going on after an error. Answers what went wrong. */
async function oneByOne(db: pg.Client, source: string) {
  const errors: string[] = [];
  for (const statement of statementsOf(source))
    await db.query(statement).catch((error: Error) => errors.push(error.message));
  return errors;
}

/** Step 3: everything new is there, by name. */
async function everythingIsThere(db: pg.Client, before: Awaited<ReturnType<typeof whole>>, exclude: string[] = []) {
  const now = await whole(db, exclude);
  const names = (list: { tablename: string }[]) => list.map(table => table.tablename);
  expect(names(now.tables).sort()).toEqual([...names(before.tables), ...tables].sort());
  expect(now.types.filter(type => !before.types.some(old => old.typname === type.typname)))
    .toEqual(Object.entries(enums).sort().map(([typname, labels]) => ({ typname, labels })));
  expect(await values(db, `SELECT indexname FROM pg_indexes WHERE schemaname='public' AND tablename=ANY($1) ORDER BY 1`, [tables]))
    .toEqual([...tables.map(table => table + "_pkey"), ...indexes].sort());
  const constraints = (kind: string) => values(db, `SELECT conname FROM pg_constraint
    WHERE contype=$1 AND conrelid=ANY(SELECT quote_ident(t)::regclass FROM unnest($2::text[]) t) ORDER BY 1`, [kind, tables]);
  expect(await constraints("c")).toEqual(checks.toSorted());
  expect(await constraints("f")).toEqual([
    ...Object.entries(people).map(([table, column]) => `${table}_${column}_fkey`),
    "AccountHold_strikeId_fkey", "AiSpotCheck_aiCallId_fkey", "StaffHowToSuggestion_pageId_fkey",
  ].sort());
  expect(await values(db, `SELECT tgname FROM pg_trigger WHERE NOT tgisinternal
    AND tgrelid=ANY(SELECT quote_ident(t)::regclass FROM unnest($1::text[]) t) ORDER BY 1`, [tables])).toEqual(triggers);
  expect(await values(db, `SELECT proname FROM pg_proc WHERE proname=ANY($1) ORDER BY 1`, [functions])).toEqual(functions);
  expect(now.functions).toHaveLength(before.functions.length + functions.length);
}

/** Step 3: each rule refuses a bad row and lets the good one beside it in. */
async function rulesHold(db: pg.Client) {
  const owner = (user: string, ended = "NULL") => `INSERT INTO "StaffMember" ("userId",job,"addedAt","addedById","endedAt")
    VALUES ('${user}','owner',now(),'owner',${ended});`;
  const line = (action: string, actor = "'person','staff'", why = "NULL", detail = "NULL") => `INSERT INTO "StaffRecord"
    (id,at,actor,"actorId",action,room,why,detail) VALUES ('bad',now(),${actor},${action},'desk',${why},${detail});`;
  const call = (sure: string, cost = "0", question = "NULL", answer = "NULL") => `INSERT INTO "AiCall"
    (id,at,port,adapter,purpose,sure,"costMicros",question,answer) VALUES ('bad',now(),'writer','off','ask',${sure},${cost},${question},${answer});`;
  const budget = (limit: number, spent: number) => `INSERT INTO "AiBudget" VALUES ('2027-01-01',${limit},${spent},'owner',now());`;
  const hold = (kind: string, until: string) => `INSERT INTO "AccountHold" (id,"userId",kind,reason,"fromAt",until,"madeById")
    VALUES ('bad','player','${kind}','fraud',now(),${until},'staff');`;
  const ask = (by: string, answer: string, alone = false) => `INSERT INTO "StaffAsk"
    (id,kind,why,"askedById","askedAt",answer,"answeredById","doneAlone") VALUES ('bad','ban','Why','staff',now(),'${answer}','${by}',${alone});`;
  const appeal = (id: string, by: string, alone = false, words = "'Please'") => `INSERT INTO "Appeal"
    (id,"userId","subjectKind","subjectId",words,"askedAt","firstCallById","decidedById","doneAlone")
    VALUES ('${id}','player','hold','one',${words},now(),'staff',${by},${alone});`;
  const takedown = (id: string, lifted = "NULL") => `INSERT INTO "PageTakedown" (id,"pageUserId",reason,"byId",at,"liftedAt")
    VALUES ('${id}','maker','scam','staff',now(),${lifted});`;
  const post = (id: string, decided = "NULL") => `INSERT INTO "HeldPost" (id,kind,"postId","aiCallId","hiddenAt","decidedAt")
    VALUES ('${id}','review','r','call',now(),${decided});`;
  const media = (id: string, kind: string) => `INSERT INTO "MediaCheck" (id,"ownerId",kind,key,state,at)
    VALUES ('${id}','maker','${kind}','same','held',now());`;
  const app = (bytes: number) => `INSERT INTO "StaffCodeApp" ("userId",sealed,iv,"madeAt")
    VALUES ('maker','\\x00',decode(repeat('00',${bytes}),'hex'),now());`;
  const note = (length: number) => `INSERT INTO "StaffNote" VALUES ('bad','account','player',repeat('é',${length}),'staff',now());`;
  const howTo = (length: number) => `INSERT INTO "StaffHowTo" VALUES ('bad','help','bad','Bad',repeat('é',${length}),'owner',now());`;
  const answered = (set: string) => `${rows.ChildSafetyCase!("player")}; UPDATE "ChildSafetyCase" SET ${set};`;
  const reported = `"reportNumber"='1',"reportedAt"=now(),"reportedById"='owner'`, wrong = `"notHarmAt"=now(),"notHarmById"='owner'`;
  const look = (kind: string, state = "waiting", done = "NULL") => `INSERT INTO "AiLook" (kind,"thingId","personId",state,"dueAt",at,"doneAt")
    VALUES ('${kind}','r','player','${state}',now(),now(),${done});`;
  const flag = (id: string, decision = "NULL,NULL,NULL", kind = "review", reason = "scam") => `INSERT INTO "AiFlag"
    (id,kind,"thingId","personId",reason,"wouldHide",at,decision,"decidedAt","decidedById") VALUES ('${id}','${kind}','r','player','${reason}',true,now(),${decision});`;
  const held = (micros: number, lane: string) => `INSERT INTO "AiHold" VALUES ('bad','2026-12-01',${micros},'${lane}',now());`;
  const json = (length: number) => `to_jsonb(repeat('a',${length}))`;

  const cases: [constraint: string, bad: string, good: string][] = [
    ["StaffMember_one_owner_key", owner("maker") + owner("player"), owner("maker", "now()") + owner("player")],
    ["StaffCodeApp_iv_check", app(11), app(12)],
    ["StaffRecord_action_check", line("'Report Page'"), line("'a1_.'")],
    ["StaffRecord_action_check", line("'ab'"), line("'abc'")],
    ["StaffRecord_action_check", line("repeat('a',65)"), line("repeat('a',64)")],
    ["StaffRecord_actor_check", line("'sign_in'", "'person',NULL"), line("'sign_in'", "'system',NULL")],
    ["StaffRecord_why_check", line("'sign_in'", undefined, "repeat('é',501)"), line("'sign_in'", undefined, "repeat('é',500)")],
    ["StaffRecord_detail_check", line("'sign_in'", undefined, undefined, json(2047)), line("'sign_in'", undefined, undefined, json(2046))],
    ["AiCall_sure_check", call("101"), call("0")],
    ["AiCall_sure_check", call("-1"), call("NULL")],
    ["AiCall_costMicros_check", call("1", "-1"), call("1", "3000000000")],
    ["AiCall_question_check", call("1", "0", "repeat('é',2001)"), call("1", "0", "repeat('é',2000)")],
    ["AiCall_answer_check", call("1", "0", "NULL", "repeat('é',8001)"), call("1", "0", "NULL", "repeat('é',8000)")],
    ["AiBudget_micros_check", budget(-1, 0), budget(0, 0)],
    ["AiBudget_micros_check", budget(0, -1), budget(0, 1)],
    ["AccountHold_until_check", hold("for_good", "now()"), hold("for_good", "NULL")],
    ["AccountHold_until_check", hold("days", "NULL"), hold("days", "now()")],
    ["PageTakedown_open_key", takedown("a") + takedown("b"), takedown("a", "now()") + takedown("b")],
    ["MediaCheck_kind_key_key", media("a", "photo") + media("b", "photo"), media("a", "photo") + media("b", "link")],
    ["HeldPost_open_key", post("a") + post("b"), post("a", "now()") + post("b")],
    ["Appeal_subjectKind_subjectId_key", appeal("a", "NULL") + appeal("b", "NULL"), appeal("a", "NULL")],
    ["Appeal_decidedById_check", appeal("a", "'staff'"), appeal("a", "'owner'")],
    ["Appeal_decidedById_check", appeal("a", "'staff'"), appeal("a", "'staff'", true)],
    ["Appeal_words_check", appeal("a", "NULL", false, "repeat('é',501)"), appeal("a", "NULL", false, "repeat('é',500)")],
    ["StaffAsk_answeredById_check", ask("staff", "yes"), ask("owner", "yes")],
    ["StaffAsk_answeredById_check", ask("staff", "no"), ask("staff", "no", true)],
    ["StaffAsk_answeredById_check", ask("staff", "yes"), ask("staff", "taken_back")],
    ["StaffNote_words_check", note(1001), note(1000)],
    ["StaffHowTo_body_check", howTo(20001), howTo(20000)],
    ["ChildSafetyCase_answer_check", answered(`"reportedAt"=now()`), answered(reported)],
    ["ChildSafetyCase_answer_check", answered(`"notHarmAt"=now()`), answered(wrong)],
    ["ChildSafetyCase_answer_check", answered(`${reported},${wrong}`), answered(reported)],
    ["AiLook_pkey", look("review") + look("review"), look("review") + look("answer")],
    ["AiLook_kind_check", look("Game clip"), look("game_clip")],
    ["AiLook_state_check", look("review", "lost", "now()"), look("review", "gave_up", "now()")],
    ["AiLook_state_check", look("review", "waiting", "now()"), look("review", "skipped", "now()")],
    ["AiLook_state_check", look("review", "done"), look("review", "done", "now()")],
    ["AiFlag_open_key", flag("a") + flag("b"), flag("a", "'left_up',now(),'staff'") + flag("b")],
    ["AiFlag_kind_check", flag("a", undefined, "A review"), flag("a", undefined, "name")],
    ["AiFlag_kind_check", flag("a", undefined, "name", "It is a scam"), flag("a", undefined, "name", "not_for_kids")],
    ["AiFlag_decision_check", flag("a", "'left_up',NULL,NULL"), flag("a", "'changed',now(),NULL")],
    ["AiFlag_decision_check", flag("a", "NULL,now(),NULL"), flag("a", "'took_down',now(),'staff'")],
    ["AiFlag_decision_check", flag("a", "NULL,NULL,'staff'"), flag("a")],
    ["AiHold_micros_check", held(-1, "words"), held(0, "words")],
    ["AiHold_lane_check", held(1, "clips"), held(1, "staff")],
  ];
  for (const [constraint, bad, good] of cases) {
    await expect(undone(db, bad)).rejects.toMatchObject({ constraint });
    await undone(db, good);
  }
  expect([...new Set(cases.map(([constraint]) => constraint).filter(name => name.endsWith("_check")))].sort()).toEqual(checks.toSorted());

  // RESTRICT: a person cannot be deleted while any one of these tables names them.
  for (const [table, column] of Object.entries(people)) {
    const person = `INSERT INTO "User" (id,name,email,"updatedAt") VALUES ('leaver','Leaver','leaver@test.ruken.invalid',now());`;
    const leave = `DELETE FROM "User" WHERE id='leaver'`;
    await undone(db, person + leave);
    await expect(undone(db, `${person}${rows[table]!("leaver")};${leave}`))
      .rejects.toMatchObject({ constraint: `${table}_${column}_fkey` });
  }
}

/** Step 4: nothing changes or removes a line. A plain TRUNCATE of AiCall stops at its spot checks' foreign key first. */
async function appendOnly(db: pg.Client) {
  for (const table of ["StaffRecord", "AiCall"]) {
    const before = await values(db, `SELECT to_jsonb(t)::text FROM "${table}" t`);
    expect(before).toHaveLength(1);
    for (const change of [`UPDATE "${table}" SET at=now()`, `DELETE FROM "${table}"`, `TRUNCATE "${table}" CASCADE`])
      await expect(db.query(change)).rejects.toThrow(`${table} is append-only`);
    await expect(db.query(`TRUNCATE "${table}"`)).rejects.toThrow();
    expect(await values(db, `SELECT to_jsonb(t)::text FROM "${table}" t`)).toEqual(before);
  }
}

/** Step 4 for a case: nothing deletes it, changes what was copied, or changes an answer once there is one. */
async function kept(db: pg.Client) {
  const start = `${rows.ChildSafetyCase!("player")};`, reported = `UPDATE "ChildSafetyCase" SET "reportNumber"='1',"reportedAt"=now(),"reportedById"='owner';`;
  const settled = `UPDATE "ChildSafetyCase" SET "settledAt"=now();`, wrong = `UPDATE "ChildSafetyCase" SET "notHarmAt"=now(),"notHarmById"='owner';`;
  const gone = [`DELETE FROM "ChildSafetyCase";`, `TRUNCATE "ChildSafetyCase";`, `UPDATE "ChildSafetyCase" SET facts='{}';`,
    `UPDATE "ChildSafetyCase" SET key='b';`, `UPDATE "ChildSafetyCase" SET "lockedKey"='b',"settledAt"=now();`];
  await undone(db, start + settled + reported + settled);
  await undone(db, start + settled + wrong + `UPDATE "ChildSafetyCase" SET "settledAt"=NULL;`);
  for (const before of [start, start + reported, start + wrong]) for (const change of gone)
    await expect(undone(db, before + change)).rejects.toThrow("ChildSafetyCase is kept");
  for (const change of [`UPDATE "ChildSafetyCase" SET "reportNumber"='2';`, `UPDATE "ChildSafetyCase" SET "reportNumber"=NULL,"reportedAt"=NULL,"reportedById"=NULL;`])
    await expect(undone(db, start + reported + change)).rejects.toThrow("ChildSafetyCase is kept");
  await expect(undone(db, start + wrong + reported)).rejects.toThrow("ChildSafetyCase is kept");
}

it("adds only new objects, keeps every line, refuses to drop rows, restores empty tables exactly and applies again", async () => {
  const id = crypto.randomUUID().replaceAll("-", "");
  // `full` gets a row in each new table. Nothing can empty two of them after that, so the rollback runs on `empty`.
  const names = [`ruken_slice8_full_${id}`, `ruken_slice8_empty_${id}`] as const;
  const address = (name: string) => new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database });
  const full = new pg.Client({ connectionString: address(names[0]) });
  const empty = new pg.Client({ connectionString: address(names[1]) });
  const second = new pg.Client({ connectionString: address(names[1]) });
  const open: pg.Client[] = [];
  const connect = async (client: pg.Client) => {
    await client.connect();
    open.push(client);
  };
  await admin.connect();
  try {
    // Step 1, twice over: the second database is a copy of the first.
    await admin.query(`CREATE DATABASE "${names[0]}"`);
    const setup = new pg.Client({ connectionString: address(names[0]) });
    await setup.connect();
    try {
      for (const folder of folders) if (folder <= "20261222090100_slice7_page_extras") await setup.query(sql(folder));
      await setup.query(existing);
    } finally {
      await setup.end();
    }
    await admin.query(`CREATE DATABASE "${names[1]}" TEMPLATE "${names[0]}"`);
    await connect(full);
    await connect(empty);
    await connect(second);

    // Step 2.
    const before = await whole(full);
    expect(await whole(empty)).toEqual(before);

    for (const unit of units) await full.query(sql(unit));
    await everythingIsThere(full, before);
    await rulesHold(full);
    await kept(full);
    for (const table of tables) await full.query(rows[table]!("player"));
    await appendOnly(full);
    expect(await fingerprint(full, tables)).toEqual(before.tables);

    // Step 6 with rows: each file refuses, newest first, and changes nothing.
    const populated = await whole(full);
    for (const unit of units.toReversed()) {
      await expect(full.query(rollback(unit))).rejects.toThrow(refusal(unit));
      await full.query("ROLLBACK");
      expect(await whole(full)).toEqual(populated);
      const errors = await oneByOne(full, rollback(unit));
      expect(await whole(full)).toEqual(populated);
      expect(errors[0]).toStartWith(refusal(unit));
    }

    // Step 6 with none: one row in any single table is enough to refuse, and an empty set goes back exactly.
    for (const unit of units) await empty.query(sql(unit));
    const forward = await whole(empty);
    for (const unit of units.toReversed()) {
      for (const table of tablesOf[unit]!) {
        const parent = needs[table] ? `${rows[needs[table]]!("player")};` : "";
        await expect(undone(empty, `${parent}${rows[table]!("player")};${rollback(unit)}`))
          .rejects.toThrow(`${refusal(unit)}: "${table}" holds rows`);
      }
      // Once the check has passed, no row can arrive before the drops.
      const statements = statementsOf(rollback(unit));
      for (const statement of statements.slice(0, 1 + statements.findIndex(text => text.startsWith("DO")))) await empty.query(statement);
      await second.query("SET lock_timeout = '100ms'");
      for (const table of tablesOf[unit]!)
        await expect(second.query(rows[table]!("player"))).rejects.toMatchObject({ code: "55P03" });
      await empty.query("ROLLBACK");
      expect(await oneByOne(empty, rollback(unit))).toEqual([]);
    }
    expect(await whole(empty)).toEqual(before);

    // Step 7, then the Prisma schema against the SQL.
    for (const unit of units) await empty.query(sql(unit));
    expect(await whole(empty)).toEqual(forward);
    for (const folder of folders) if (folder > childSafety && !units.includes(folder)) await empty.query(sql(folder));
    execFileSync("pnpm", ["exec", "prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema", "--exit-code"], {
      env: { PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: address(names[1]), DIRECT_DATABASE_URL: address(names[1]) },
    });
  } finally {
    await Promise.allSettled(open.map(client => client.end()));
    for (const name of names) await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 90_000);

it("adds what was up to rows that are there with nothing in it, refuses to drop a value, and goes back exactly", async () => {
  const name = `ruken_slice8_was_up_${crypto.randomUUID().replaceAll("-", "")}`, connectionString = new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database }), db = new pg.Client({ connectionString }), second = new pg.Client({ connectionString });
  const open: pg.Client[] = [];
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    for (const client of [db, second]) {
      await client.connect();
      open.push(client);
    }
    for (const folder of folders) if (folder < wasUp) await db.query(sql(folder));
    await db.query(existing + takenDown);
    const before = await whole(db), columns = `SELECT table_name || ' ' || data_type || ' ' || is_nullable || ' ' || coalesce(column_default, 'none')
      FROM information_schema.columns WHERE table_schema='public' AND column_name='wasUp' AND table_name <> 'ChildSafetyCase' ORDER BY 1`;
    expect(await values(db, columns)).toEqual([]);

    await db.query(sql(wasUp));
    expect(await values(db, columns)).toEqual(["GameReview boolean YES none", "PageTakedown boolean YES none"]);
    expect(await values(db, `SELECT "wasUp" FROM "GameReview" UNION ALL SELECT "wasUp" FROM "PageTakedown"`)).toEqual([null, null] as never);
    expect(await fingerprint(db, ["GameReview", "PageTakedown"])).toEqual(before.tables.filter(({ tablename }) => tablename !== "GameReview" && tablename !== "PageTakedown"));
    // What the Worker of one version back writes still goes in, and a review is still never changed.
    await undone(db, takenDown.replaceAll("'pull'", "'pull2'").replace("'review'", "'review2'").replace("'down','maker'", "'down2','player'"));
    await expect(undone(db, `UPDATE "GameReview" SET "wasUp"=true`)).rejects.toThrow("append-only");

    // A value is refused, as one query and as `psql -f` sends it.
    const forward = await whole(db);
    for (const [table, value] of [
      ["GameReview", `INSERT INTO "GameReview" (id,"gameId","pullId","staffUserId",decision,"decidedAt","wasUp") VALUES ('kept','g','pull','staff','taken_down',now(),false)`],
      ["PageTakedown", `UPDATE "PageTakedown" SET "wasUp"=false`],
    ] as const)
      await expect(undone(db, `${value};${rollback(wasUp)}`)).rejects.toThrow(`slice8 rollback refused: "${table}" holds what was up`);
    expect(await whole(db)).toEqual(forward);
    await db.query(`UPDATE "PageTakedown" SET "wasUp"=true`);
    const held = await whole(db);
    expect((await oneByOne(db, rollback(wasUp)))[0]).toStartWith("slice8 rollback refused");
    expect(await whole(db)).toEqual(held);
    await db.query(`UPDATE "PageTakedown" SET "wasUp"=NULL`);

    // Once the check has passed, no value can arrive before the drops.
    const statements = statementsOf(rollback(wasUp));
    for (const statement of statements.slice(0, 1 + statements.findIndex(text => text.startsWith("DO")))) await db.query(statement);
    await second.query("SET lock_timeout = '100ms'");
    await expect(second.query(`UPDATE "PageTakedown" SET "wasUp"=true`)).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");

    expect(await oneByOne(db, rollback(wasUp))).toEqual([]);
    expect(await whole(db)).toEqual(before);
    // It can go in again.
    await db.query(sql(wasUp));
    expect(await values(db, columns)).toHaveLength(2);
  } finally {
    await Promise.allSettled(open.map(client => client.end()));
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 90_000);

it("clears a wrong call after 7 days and lets a report take its place until then, refuses every other change, and goes back exactly", async () => {
  const name = `ruken_slice8_clears_${crypto.randomUUID().replaceAll("-", "")}`, connectionString = new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database }), db = new pg.Client({ connectionString });
  let connected = false;
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    await db.connect();
    connected = true;
    for (const folder of folders) if (folder < clears) await db.query(sql(folder));
    const start = `${rows.ChildSafetyCase!("player")};`, set = (change: string, id = "case") => `UPDATE "ChildSafetyCase" SET ${change} WHERE id='${id}';`;
    const old = `"notHarmAt"=now(),"notHarmById"='owner'`, report = `"reportNumber"='1',"reportedAt"=now(),"reportedById"='owner'`, empty = `facts='{}'`;
    // One decided wrong before this keeps what it copied: the migration gives it no time to be cleared.
    await db.query(start + set(old));
    const before = await whole(db), but = ({ tables }: typeof before) => tables.filter(({ tablename }) => tablename !== "ChildSafetyCase");

    await db.query(sql(clears));
    const forward = await whole(db), column = `SELECT data_type || ' ' || is_nullable || ' ' || coalesce(column_default, 'none') FROM information_schema.columns
      WHERE table_name='ChildSafetyCase' AND column_name='clearsAt'`;
    expect(but(forward)).toEqual(but(before));
    expect(forward.functions).not.toEqual(before.functions);
    expect([await values(db, column), await values(db, `SELECT "clearsAt" FROM "ChildSafetyCase"`)]).toEqual([["timestamp with time zone YES none"], [null as never]]);
    const week = `"clearsAt"=now()+interval '168 hours'`;
    for (const bad of [empty, week, `"clearsAt"=now()-interval '1 day'`, `"clearsAt"=now()-interval '1 day',${empty}`, `"notHarmAt"=NULL,"notHarmById"=NULL,${report}`])
      await expect(undone(db, set(bad)), bad).rejects.toThrow("ChildSafetyCase is kept");
    expect(await oneByOne(db, rollback(clears))).toEqual([]);
    expect(await whole(db)).toEqual(before);
    // It can go in again.
    await db.query(sql(clears));
    expect([await values(db, column), await functionsOf(db)]).toEqual([["timestamp with time zone YES none"], forward.functions]);

    // The rest starts from an open case, in place of the one above.
    const off = (change: string) => `ALTER TABLE "ChildSafetyCase" DISABLE TRIGGER USER; ${change} ALTER TABLE "ChildSafetyCase" ENABLE TRIGGER USER;`;
    const fresh = off(`DELETE FROM "ChildSafetyCase";`) + start, wrong = `${old},${week}`, noAnswer = `"notHarmAt"=NULL,"notHarmById"=NULL`;
    const late = `${report},${noAnswer},"clearsAt"=NULL`, noReport = `"reportNumber"=NULL,"reportedAt"=NULL,"reportedById"=NULL`;
    /** A wrong call from this long ago. */
    const since = (age: string) => set(wrong) + off(set(`"notHarmAt"="notHarmAt"-interval '${age}',"clearsAt"="clearsAt"-interval '${age}'`)), due = since("169 hours");
    /** Another case of the same person, or of the same file, or of neither. */
    const other = (uploader: string, key: string) => `INSERT INTO "ChildSafetyCase" (id,kind,"subjectId",key,"lockedKey","wasUp","uploaderId",facts,"lockedAt","lockedById")
      VALUES ('other','photo','check2','${key}','locked/b.jpg',true,'${uploader}','{"name":"Test"}',now(),'staff');`;
    const theirs = other("player", "photos/b.jpg"), sameFile = other("someone", "photos/a.jpg"), apart = other("someone", "photos/b.jpg");
    for (const good of [
      set(wrong) + set(`"settledAt"=now()`), set(`${wrong},"settledAt"=now()`), due + set(empty), due + set(empty) + set(`"settledAt"=now()`),
      due + set(`${empty},"settledAt"=NULL`) + set(`"settledAt"=now()`),
      // The hourly job moves the time of one it leaves, or gives each the time it was away.
      due + set(`"clearsAt"=now()`) + set(empty), due + set(week) + set(late), set(wrong) + set(`"clearsAt"="clearsAt"+interval '1 day'`),
      set(wrong) + set(late), set(wrong) + set(`${late},"settledAt"=NULL`) + set(`"settledAt"=now()`), due + set(late),
      due + apart + set(empty), due + apart + set(report, "other") + set(empty), due + theirs + set(wrong, "other") + set(empty), due + sameFile + set(old, "other") + set(empty),
      // What the version before this one writes.
      set(old) + set(`"settledAt"=now()`), set(report) + set(`"settledAt"=now()`),
    ]) await undone(db, fresh + good);

    const others = [`id='b'`, `kind='banner'`, `"subjectId"='b'`, `key='b'`, `"lockedKey"='b'`, `"sentAt"=now()`, `"wasUp"=false`, `why='b'`, `"aiCallId"='b'`,
      `"uploaderId"='b'`, `"lockedAt"=now()+interval '1 day'`, `"lockedById"='b'`];
    for (const bad of [
      // Open or reported, whatever the same change also says.
      set(empty), set(`${report},${empty}`), set(report) + set(empty), set(report) + set(`${wrong},${empty}`), set(report) + set(`${noReport},${wrong},${empty}`), set(`${report},${week}`), set(week),
      // Too soon: with the wrong call itself, at once, and an hour before its time.
      set(`${wrong},${empty}`), set(wrong) + set(empty), since("167 hours") + set(empty),
      // A shorter wait, or a wrong call dated in the past, can't be asked for.
      set(`${old},"clearsAt"=now()`), set(`${old},"clearsAt"=now()+interval '167 hours'`), set(`"notHarmAt"=now()-interval '8 days',"notHarmById"='owner',"clearsAt"=now()-interval '1 day'`),
      set(wrong) + set(`"clearsAt"=now()`), set(wrong) + set(`"clearsAt"=NULL`), set(wrong) + set(`"notHarmAt"=now()-interval '8 days'`), due + set(`"clearsAt"=now(),${empty}`),
      // It moves later only, and then the new time counts.
      due + set(`"clearsAt"="clearsAt"-interval '1 second'`), due + set(week) + set(empty), due + set(week) + set(`"clearsAt"=now()`), due + set(empty) + set(week),
      // One from an older version has no time to be cleared, and gets none.
      set(old) + set(empty), set(old) + set(week), set(old) + set(late), set(old) + off(set(`"notHarmAt"=now()-interval '30 days'`)) + set(empty),
      // While another case of the same person, or of the same file, is open or reported.
      ...[theirs, sameFile].flatMap(another => [due + another + set(empty), due + another + set(report, "other") + set(empty), due + another + set(wrong, "other") + set(late, "other") + set(empty)]),
      // Emptied to anything but nothing, or filled again.
      ...[`'{"name":"Other"}'`, `'{"name":null}'`, `'[]'`, `'null'`, "NULL"].map(facts => due + set(`facts=${facts}`)), due + set(empty) + set(`facts='{"name":"Test"}'`),
      // Everything else about the case, with the clearing, after it, and with a late report.
      ...others.flatMap(change => [due + set(`${empty},${change}`), due + set(empty) + set(change), set(wrong) + set(`${late},${change}`), due + set(`${week},${change}`)]),
      due + set(`${empty},"notHarmById"='b'`), due + set(empty) + set(noAnswer), due + set(empty) + set(late), due + set(empty) + set(`"clearsAt"=NULL`),
      due + set(`${late},${empty}`), set(wrong) + set(noAnswer), set(wrong) + set(`${noAnswer},"clearsAt"=NULL`), set(wrong) + set(`${report},${noAnswer}`),
      // A late report is a report like any other.
      set(wrong) + set(late) + set(empty), set(wrong) + set(late) + set(`${noReport},${wrong}`), set(wrong) + set(late) + set(`"reportNumber"='2'`), set(wrong) + set(late) + set(week),
      ...["", set(empty)].flatMap(then => [due + then + `DELETE FROM "ChildSafetyCase";`, due + then + `TRUNCATE "ChildSafetyCase";`]),
    ]) await expect(undone(db, fresh + bad), bad).rejects.toThrow("ChildSafetyCase is kept");
    // Half an answer, or both, is no answer.
    for (const half of [`"notHarmAt"=now(),${week}`, `${wrong},${report}`]) await expect(undone(db, fresh + set(half)), half).rejects.toMatchObject({ constraint: "ChildSafetyCase_answer_check" });

    // It doesn't go back while a case has a time to be cleared, or was.
    for (const held of [set(wrong), due + set(empty)]) {
      await db.query(fresh + held);
      const now = await whole(db);
      expect((await oneByOne(db, rollback(clears)))[0]).toBe('slice8 rollback refused: "ChildSafetyCase" holds when a case clears');
      expect(await whole(db)).toEqual(now);
    }
    // One that was reported late has none.
    await db.query(fresh + set(wrong) + set(late));
    expect(await oneByOne(db, rollback(clears))).toEqual([]);
    expect((await whole(db)).functions).toEqual(before.functions);
    await expect(undone(db, set(empty))).rejects.toThrow("ChildSafetyCase is kept");
  } finally {
    if (connected) await db.end();
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 90_000);

// Step 9. The deploy's own command, because it sends each statement by itself and `pg` does not.
it("fails a real deploy in about 5 seconds behind a lock, leaves nothing behind, and deploys once the lock is gone", async () => {
  const name = `ruken_slice8_deploy_${crypto.randomUUID().replaceAll("-", "")}`;
  const connectionString = new URL("/" + name, database).href;
  const folder = mkdtempSync(join(tmpdir(), "ruken-slice8-"));
  const migrate = (...args: string[]) => new Promise<{ ok: boolean; output: string }>(done => {
    execFile("pnpm", ["exec", "prisma", "migrate", ...args, "--config", join(folder, "prisma.config.mjs")], {
      timeout: 60_000,
      env: { PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: connectionString },
    }, (error, stdout, stderr) => { done({ ok: !error, output: stdout + stderr }); });
  });
  const admin = new pg.Client({ connectionString: database });
  const db = new pg.Client({ connectionString });
  const locker = new pg.Client({ connectionString });
  const open: pg.Client[] = [];
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    for (const client of [db, locker]) {
      await client.connect();
      open.push(client);
    }
    // The older files go in at once, and Prisma is told so by one line, as it is for a database it did not make.
    const base = "0_slice7";
    for (const migration of folders) if (migration < access) await db.query(sql(migration));
    mkdirSync(join(folder, "migrations", base), { recursive: true });
    writeFileSync(join(folder, "migrations", base, "migration.sql"), "-- Applied by the test.\n");
    cpSync(join(migrations, "migration_lock.toml"), join(folder, "migrations", "migration_lock.toml"));
    writeFileSync(join(folder, "prisma.config.mjs"), `export default ${JSON.stringify({
      schema: resolve("prisma/schema"), migrations: { path: join(folder, "migrations") }, datasource: { url: connectionString },
    })};`);
    const baselined = await migrate("resolve", "--applied", base);
    expect(baselined.ok, baselined.output).toBe(true);
    // Prisma keeps a line about each try in its own table.
    const before = await whole(db, ["_prisma_migrations"]);

    for (const unit of units) cpSync(join(migrations, unit), join(folder, "migrations", unit), { recursive: true });
    await locker.query('BEGIN; LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE');
    // Postgres says how long the deploy waited, so a slow start of the command is not counted.
    let waited = 0;
    let running = true;
    const deploy = migrate("deploy").finally(() => { running = false; });
    while (running && waited < 7500) {
      const [ms] = await values(db, `SELECT coalesce(max(extract(epoch FROM clock_timestamp()-query_start)*1000),0)::float8
        FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock'`);
      waited = Math.max(waited, Number(ms));
      await Bun.sleep(50);
    }
    // A deploy still waiting is let go here, so it ends, and fails the test.
    await locker.query("ROLLBACK");
    const blocked = await deploy;
    expect(waited).toBeGreaterThanOrEqual(4500);
    expect(waited).toBeLessThan(7500);
    expect(blocked.ok).toBe(false);
    // Prisma then writes to the failed transaction, so it prints that error and hides the lock timeout's own.
    expect(blocked.output).toContain(access);
    expect(blocked.output).toContain("current transaction is aborted");
    expect(await whole(db, ["_prisma_migrations"])).toEqual(before);

    const resolved = await migrate("resolve", "--rolled-back", access);
    expect(resolved.ok, resolved.output).toBe(true);
    const again = await migrate("deploy");
    expect(again.ok, again.output).toBe(true);
    await everythingIsThere(db, before, ["_prisma_migrations"]);
    expect(await values(db, `SELECT migration_name FROM "_prisma_migrations"
      WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL AND migration_name >= $1 ORDER BY 1`, [access])).toEqual(units);
  } finally {
    await Promise.allSettled(open.map(client => client.end()));
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
    rmSync(folder, { recursive: true });
  }
}, 120_000);
