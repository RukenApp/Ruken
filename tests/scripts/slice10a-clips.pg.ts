// The migration behind fan clips and streams, rehearsed on databases of its own: it only creates, each rule refuses what it should, a post
// goes only where it is drawn to go, the older Worker's writes still go in, and the rollback refuses rows and puts an empty database back.
import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { audit, fingerprint, oneByOne, statementsOf, undone, values, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations").filter(folder => /^\d/.test(folder)).sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
/** Found by name, so a new date changes nothing here. */
const unit = folders.find(folder => folder.endsWith("_slice10a_clips"))!;
const rollback = readFileSync("tests/scripts/rollback/slice10a_clips.sql", "utf8");

type Kind = "clip" | "stream";
type Change = Record<string, string>;
const tables = ["CreatorPost", "PostGone", "FanClip", "CreatorMark", "CreatorReport", "CreatorNotice", "FanClipsOff", "PostDay"];
const states = ["draft", "making", "waiting", "failed", "sent_back", "shown", "live", "ended", "taken_down", "locked", "deleted"];
const enums: Record<string, string[]> = {
  CreatorNoticeKind: ["shown", "sent_back", "failed", "taken_down", "hidden", "back", "streams_stopped", "streams_on"],
  CreatorPostKind: ["clip", "stream"],
  CreatorPostState: states,
  FanClipFailure: ["too_short", "too_long", "too_slow", "unreadable", "ours"],
};
const guards = ["CreatorPost_forward_only", "FanClip_as_sent", "PostGone_locked"];
const triggers = [...guards, "CreatorPost_forward_only_truncate", "CreatorReport_answered", "FanClip_as_sent_truncate", "PostGone_append_only",
  "PostGone_append_only_truncate"];
const indexes = ["CreatorMark_postId_kind_idx", "CreatorMark_userId_kind_at_idx", "CreatorNotice_at_idx", "CreatorNotice_userId_at_idx",
  "CreatorPost_creatorUserId_createdAt_idx", "CreatorPost_gameId_state_shownAt_idx", "CreatorPost_state_sentAt_idx", "CreatorReport_child_idx",
  "CreatorReport_open_idx"];
/** What a person can say who looks at a clip, and then what our AI and staff say today. */
const reasons = ["music", "not_this_game", "copied", "not_for_kids", "blurry", "shows_you",
  "sexual", "violence", "hateful", "scam", "private_info", "unsafe", "unsure", "other"];

/** Where a post may go, and which columns may change with each move. `locked>shown` is one that was shown when it was locked. */
const lock = "lockedAt lockedFrom";
const moves: Record<Kind, Record<string, Change>> = {
  clip: {
    draft: { making: "sentAt", deleted: "" },
    making: { waiting: "", failed: "", deleted: "" },
    waiting: { shown: "shownAt", sent_back: "why", failed: "", locked: lock, deleted: "" },
    failed: { making: "round sentAt", deleted: "" },
    sent_back: { making: "round sentAt why", shown: "shownAt why", locked: lock, deleted: "" },
    shown: { taken_down: "why", locked: lock, deleted: "" },
    taken_down: { shown: "why", locked: lock, deleted: "" },
    deleted: {},
    "locked>waiting": { shown: `${lock} shownAt`, sent_back: `${lock} why`, deleted: lock },
    "locked>sent_back": { sent_back: lock, deleted: lock },
    "locked>shown": { shown: lock, deleted: lock },
    "locked>taken_down": { taken_down: lock, deleted: lock },
  },
  stream: {
    live: { ended: "", taken_down: "why", locked: lock },
    ended: { taken_down: "why", locked: lock, deleted: "" },
    taken_down: { ended: "why", locked: lock, deleted: "" },
    deleted: {},
    "locked>live": { ended: lock, deleted: lock },
    "locked>ended": { ended: lock, deleted: lock },
    "locked>taken_down": { taken_down: lock, deleted: lock },
  },
};
const otherKind = { clip: "stream", stream: "clip" } as const;
/** What may change in a clip's row while its post is in each state. A new file is tried apart. */
const written: Change = { draft: "says type bytes", making: "failed width height durationMs sizes tries", waiting: "failed", failed: "", sent_back: "",
  shown: "", taken_down: "", locked: "", deleted: "" };

const LATER = "now() + interval '1 day'";
/** A post as it is in a state, with the times and the reason that state has. A locked one was something else before. */
function post(kind: Kind, state: string, was?: string, time = "now()"): Change {
  const is = was ?? state, when = (has: boolean) => has ? time : "NULL";
  return { kind: `'${kind}'`, state: `'${state}'`, lockedFrom: was ? `'${was}'` : "NULL", lockedAt: when(!!was), sentAt: when(kind === "clip" && is !== "draft"),
    shownAt: when(["shown", "live", "ended", "taken_down"].includes(is)), why: ["sent_back", "taken_down"].includes(is) ? "'other'" : "NULL" };
}
const good: Record<string, Change> = {
  CreatorPost: { id: "'p'", creatorUserId: "'maker'", gameId: "'g'", round: "1", createdAt: "now()", ...post("clip", "draft") },
  PostGone: { postId: "'p'", at: "now()" },
  FanClip: { postId: "'p'", says: "'Level 4'", type: "'video/mp4'", bytes: "1" },
  CreatorMark: { userId: "'player'", postId: "'p'", kind: "'like'", at: "now()" },
  CreatorReport: { id: "'r'", userId: "'player'", postId: "'p'", reason: "'child'", madeAt: "now()", changedAt: "now()" },
  CreatorNotice: { id: "'n'", userId: "'maker'", kind: "'shown'", postId: "'p'", gameId: "'g'", at: "now()" },
  FanClipsOff: { gameId: "'g'", at: "now()" },
  PostDay: { postId: "'p'", day: "'2027-03-01'" },
};
const row = (table: string, change: Change = {}) => {
  const columns = { ...good[table], ...change };
  return `INSERT INTO "${table}" (${Object.keys(columns).map(name => `"${name}"`).join(",")}) VALUES (${Object.values(columns).join(",")});`;
};
/** The row, behind the post it is about. */
const withPost = (table: string, change: Change = {}) => {
  const about = table === "CreatorPost" || table === "FanClipsOff" ? "" : row("CreatorPost", table === "PostGone" ? post("clip", "locked", "shown") : {});
  return about + row(table, change);
};
const set = (change: Change) => Object.entries(change).map(([column, value]) => `"${column}"=${value}`).join(",");
/** A move, with a new value in each column that comes with it. It ends open, so one more column can follow. */
const moved = (kind: Kind, from: string, to: string, columns = "") => {
  const next: Change = { ...post(kind, to, to === "locked" ? from : undefined, LATER), round: "2" };
  return `UPDATE "CreatorPost" SET ${set({ state: `'${to}'`, ...Object.fromEntries(columns.split(" ").filter(Boolean).map(column => [column, next[column]!])) })}`;
};

type Rule = [constraint: string, bad: string, fine: string];
const check = (table: string, name: string, bad: Change, fine: Change = {}): Rule => [`${table}_${name}_check`, withPost(table, bad), withPost(table, fine)];
const twice = (table: string, name: string, other: Change): Rule =>
  [`${table}_${name}`, withPost(table) + row(table, table === "CreatorReport" ? { id: "'2'" } : {}), withPost(table) + row(table, other)];

/** Each rule, with SQL it refuses and SQL beside it that goes in. */
function rules(): Rule[] {
  const long = (length: number) => `repeat('é',${length})`, clip = (state: string, was?: string) => post("clip", state, was);
  const at = (name: string, state: Change, wrong: Change): Rule => check("CreatorPost", name, { ...state, ...wrong }, state);
  const closed = { closedAt: "now()", closedAs: "'left_up'" };
  const made = { sizes: "ARRAY[240,1080]", encodedAt: "now()", durationMs: "60500", width: "1080", height: "1920", tries: "1" };
  /** A clip that was made, sent back and then sent again with a new file, and what happens to its row. */
  const again = (...changes: Change[]) => row("CreatorPost", clip("sent_back")) + row("FanClip", made)
    + moved("clip", "sent_back", "making", "round sentAt why") + ";" + changes.map(change => `UPDATE "FanClip" SET ${set(change)};`).join("");
  const file = { round: "2", type: "'video/webm'", bytes: "2", sizes: "'{}'", encodedAt: "NULL", durationMs: "NULL", width: "NULL", height: "NULL", tries: "0" };
  const other = twice("CreatorReport", "userId_postId_key", { id: "'2'", userId: "'older'" });
  return [
    ...(["clip", "stream"] as const).flatMap(kind => states.filter(state => state !== "locked" && !moves[kind][state])
      .map(state => check("CreatorPost", "kind", post(kind, state), post(otherKind[kind], state)))),
    check("CreatorPost", "kind", post("clip", "locked", "live"), post("stream", "locked", "live")),
    check("CreatorPost", "kind", post("stream", "locked", "shown"), clip("locked", "shown")),
    at("locked", clip("shown"), { lockedAt: "now()" }), at("locked", clip("shown"), { lockedFrom: "'shown'" }),
    at("locked", clip("locked", "shown"), { lockedAt: "NULL" }), at("locked", clip("locked", "shown"), { lockedFrom: "NULL" }),
    ...["draft", "making", "failed", "locked", "deleted"].map(was => check("CreatorPost", "locked", clip("locked", was), clip("locked", "waiting"))),
    check("CreatorPost", "round", { round: "0" }, { round: "2" }), at("round", post("stream", "live"), { round: "2" }),
    at("times", clip("draft"), { sentAt: "now()" }), at("times", clip("making"), { sentAt: "NULL" }), at("times", post("stream", "live"), { sentAt: "now()" }),
    at("times", clip("waiting"), { shownAt: "now()" }), at("times", clip("locked", "waiting"), { shownAt: "now()" }),
    ...["shown", "taken_down"].map(state => at("times", clip(state), { shownAt: "NULL" })), at("times", clip("locked", "shown"), { shownAt: "NULL" }),
    at("why", clip("shown"), { why: "'other'" }), at("why", clip("locked", "shown"), { why: "'other'" }),
    at("why", clip("sent_back"), { why: "NULL" }), at("why", clip("locked", "taken_down"), { why: "NULL" }), at("why", post("stream", "taken_down"), { why: "NULL" }),
    ...reasons.map(why => check("CreatorPost", "why", { ...clip("sent_back"), why: `'${why}s'` }, { ...clip("sent_back"), why: `'${why}'` })),

    check("FanClip", "says", { says: long(101) }, { says: long(100) }), check("FanClip", "says", { says: "''" }, { says: "NULL" }),
    check("FanClip", "bytes", { bytes: "95000001" }, { bytes: "95000000" }), check("FanClip", "bytes", { bytes: "0" }),
    check("FanClip", "durationMs", { durationMs: "14999" }, { durationMs: "15000" }), check("FanClip", "durationMs", { durationMs: "60501" }, { durationMs: "60500" }),
    ...[{ sizes: "'{}'" }, { encodedAt: "NULL" }, { sizes: "ARRAY[144]" }].map(wrong => check("FanClip", "sizes", { ...made, ...wrong }, made)),
    ...["not_this_game", "not_for_kids", "hateful", "scam", "copied", "private_info", "child", "other"].map(reason =>
      check("CreatorReport", "reason", { reason: `'${reason}s'` }, { reason: `'${reason}'` })),
    check("CreatorReport", "note", { note: long(501) }, { note: long(500) }),
    ...[{ closedAt: "NULL" }, { closedAs: "NULL" }].map(wrong => check("CreatorReport", "closed", { ...closed, ...wrong }, closed)),
    ...["left_up", "taken_down", "locked", "gone"].map(as => check("CreatorReport", "closed", { ...closed, closedAs: `'${as}s'` }, { ...closed, closedAs: `'${as}'` })),
    ...["watched", "played"].map(count => check("PostDay", "counts", { [count]: "-1" }, { [count]: "2" })),

    other, twice("CreatorMark", "pkey", { kind: "'save'" }), twice("PostDay", "pkey", { day: "'2027-03-02'" }),
    ...["FanClipsOff", "FanClip", "PostGone"].map((table): Rule => [`${table}_pkey`, withPost(table) + row(table), withPost(table)]),
    // Any post that isn't locked is deleted at once, with no row beside it.
    ...states.filter(state => state !== "locked" && moves.clip[state]).map((state): Rule =>
      ["PostGone_locked", row("CreatorPost", clip(state)) + row("PostGone"), row("CreatorPost", post("stream", "locked", "live")) + row("PostGone")]),

    // A new file comes in once, only after its post moved, alone, and with nothing found in the old one.
    ["FanClip_as_sent", row("CreatorPost", clip("sent_back")) + row("FanClip", made) + `UPDATE "FanClip" SET ${set(file)};`, again(file)],
    ["FanClip_as_sent", again({ ...file, round: "3" }), again(file)],
    ["FanClip_as_sent", again(file, { type: "'video/mp4'" }), again(file, { tries: "1" })],
    ["FanClip_as_sent", again({ tries: "2" }), again(file, { tries: "2" })],
    ["FanClip_as_sent", again({ ...file, says: "'New words'" }), again(file)],
    ...["sizes", "durationMs", "width", "height", "tries"].map((kept): Rule =>
      ["FanClip_as_sent", again({ ...file, [kept]: (made as Change)[kept]!, ...(kept === "sizes" && { encodedAt: "now()" }) }), again(file)]),
    ["FanClip_as_sent", withPost("FanClip") + 'DELETE FROM "FanClip";', withPost("FanClip")],
  ];
}

/** What the Worker of one version back writes for one person: a play, a sale that goes back, a share change, a hold, a final month and a deleted account. */
const olderWrites = (user: string, month: string) => `
  INSERT INTO "PlayPass" (id,"gameId","pullId","userId","madeAt","expiresAt") VALUES ('${user.padEnd(22, "0")}','g','pull','${user}',now(),now()+interval '1 day');
  INSERT INTO "PlaySession" (id,"gameId","pullId","passId","userId",basis,"tokenHash","startedAt")
    VALUES ('play-${user}','g','pull','${user.padEnd(22, "0")}','${user}','member',repeat('a',64),now());
  INSERT INTO "PlayBeat" ("sessionId","receivedAt",attentive) VALUES ('play-${user}',now(),true);
  INSERT INTO "PlayDay" (id,day,"userId","gameId",seconds) VALUES ('day-${user}','${month}-20','${user}','g',3600);
  INSERT INTO "MoneyIn" (id,kind,"sourceId","paymentId","gameId","makerUserId",period,cents,"taxCents","feeCents","makersCents","rukenCents",rules,at)
    VALUES ('in-${user}','extra','sale-${user}','pay-${user}','g','maker','2027-03',499,0,44,319,136,1,now());
  INSERT INTO "MoneyBack" (id,"moneyInId",turn,kind,"refId",period,cents,"taxCents","makersCents","fanCents","rukenCents","lostCents",at)
    VALUES ('back-${user}','in-${user}',1,'refund','refund-${user}','2027-04',499,0,319,0,136,44,now());
  INSERT INTO "ShareAsk" (id,"studioUserId",state,"askedAt") VALUES ('ask-${user}','${user}','open',now());
  UPDATE "ShareAsk" SET state='agreed',"endedAt"=now() WHERE id='ask-${user}';
  INSERT INTO "SplitVersion" (id,"studioUserId","fromPeriod","askId",at) VALUES ('split-${user}','${user}','2027-04','ask-${user}',now());
  INSERT INTO "SplitShare" ("versionId","userId",percent) VALUES ('split-${user}','${user}',100);
  INSERT INTO "MoneyHold" (id,"studioUserId",period,cents,says,state,"byId",at)
    VALUES ('hold-${user}','${user}','2027-03',100,'We look at some plays.','held','staff',now());
  INSERT INTO "MoneyHoldPart" ("holdId","userId",cents) VALUES ('hold-${user}','${user}',100);
  INSERT INTO "LedgerPeriod" (period) VALUES ('${month}');
  INSERT INTO "JournalEntry" (id,"idempotencyKey",period,kind,"linesHash") VALUES ('entry-${user}','key-${user}','${month}','payment','hash');
  INSERT INTO "JournalLine" (id,"entryId",account,"makerUserId",amount)
    VALUES ('bank-${user}','entry-${user}','bank:held',NULL,100),('owed-${user}','entry-${user}','maker:maker:payable','maker',-100);
  UPDATE "LedgerPeriod" SET state='closed',"closedAt"=now() WHERE period='${month}';
  INSERT INTO "Statement" (id,"makerUserId",period,document,"totalsHash") VALUES ('statement-${user}','maker','${month}','{}','hash');
  UPDATE "LedgerPeriod" SET state='final',"finalAt"=now() WHERE period='${month}';
  UPDATE "User" SET name='',email='gone-${user}@test.ruken.invalid',"phoneNumber"=NULL,status='deleted' WHERE id='${user}';
  SET CONSTRAINTS ALL IMMEDIATE;
`;
const existing = `
  INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['maker','player','older']) AS id;
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','testorbit2','test-orbit','maker','Orbit',now());
  INSERT INTO "GamePull" (id,"gameId","commitSha","fileCount","totalBytes","pulledAt") VALUES ('pull','g',repeat('0',40),1,1,now());
  ${olderWrites("player", "2026-11")}
`;

it("only creates, and its rollback locks, checks and then drops", () => {
  expect(() => audit(sql(unit))).not.toThrow();
  // Deleting an account writes to `Game` before `User`. A file that locked them the other way round could deadlock with it.
  expect(/REFERENCES "(Game|User)"/.exec(sql(unit))?.[1]).toBe("Game");
  const [begin, timeout, held, guard, ...drops] = statementsOf(rollback);
  expect([begin, timeout, drops.pop()]).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'", "COMMIT"]);
  expect(/^LOCK TABLE (.+) IN ACCESS EXCLUSIVE MODE$/.exec(held!)?.[1]?.replaceAll('"', "").split(", ").sort()).toEqual(tables.toSorted());
  expect(guard).toStartWith("DO $$");
  expect(drops.toSorted()).toEqual([...tables.map(table => `DROP TABLE "${table}"`), ...guards.map(name => `DROP FUNCTION "${name}"()`),
    ...Object.keys(enums).map(name => `DROP TYPE "${name}"`)].sort());
});

it("adds only new objects, moves a post only as drawn, refuses to drop rows, restores empty tables exactly and applies again", async () => {
  const id = crypto.randomUUID().replaceAll("-", "");
  // `full` gets rows that nothing can take out again, so the rollback runs on `empty`.
  const names = [`ruken_slice10a_full_${id}`, `ruken_slice10a_empty_${id}`] as const;
  const address = (name: string) => new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database }), open: pg.Client[] = [];
  const connect = async (name: string) => {
    const client = new pg.Client({ connectionString: address(name) });
    await client.connect();
    open.push(client);
    return client;
  };
  await admin.connect();
  try {
    for (const name of names) await admin.query(`CREATE DATABASE "${name}"`);
    const full = await connect(names[0]), beside = await connect(names[0]), empty = await connect(names[1]), second = await connect(names[1]);
    for (const db of [full, empty]) {
      for (const folder of folders) if (folder < unit) await db.query(sql(folder));
      await db.query(existing);
    }
    const before = await whole(full), untouched = await whole(empty);

    // Everything new is there, and every older table is as it was.
    await full.query(sql(unit));
    const now = await whole(full);
    expect(now.tables.map(table => table.tablename as string).sort()).toEqual([...before.tables.map(table => table.tablename as string), ...tables].sort());
    expect(now.types.filter(type => !before.types.some(old => old.typname === type.typname)))
      .toEqual(Object.entries(enums).map(([typname, labels]) => ({ typname, labels })));
    expect(now.functions.filter(made => !before.functions.includes(made)).map(made => /FUNCTION public\."(\w+)"/.exec(made)?.[1]).sort()).toEqual(guards);
    expect(now.functions).toEqual(expect.arrayContaining(before.functions));
    expect(await fingerprint(full, tables)).toEqual(before.tables);
    const on = "conrelid=ANY(SELECT quote_ident(t)::regclass FROM unnest($1::text[]) t)";
    const constraints = (where: string) => values(full, `SELECT conname FROM pg_constraint WHERE ${where} AND ${on}`, [tables]);
    expect(await constraints("contype='f' AND confdeltype<>'r'")).toEqual([]);
    expect((await values(full, `SELECT tgname FROM pg_trigger WHERE NOT tgisinternal AND ${on.replace("conrelid", "tgrelid")}`, [tables])).sort())
      .toEqual(triggers.toSorted());

    // Each rule refuses a bad row and lets the good one beside it in, and no rule goes without a try.
    const tried = rules();
    for (const [constraint, bad, fine] of tried) {
      await expect(undone(full, bad), bad).rejects.toMatchObject({ constraint });
      await undone(full, fine);
    }
    const listed = (like: string) => values(full, `SELECT indexname FROM pg_indexes WHERE schemaname='public' AND tablename=ANY($1)
      AND indexname NOT LIKE '%_pkey' AND indexdef ${like} 'CREATE UNIQUE%'`, [tables]);
    expect([...new Set(tried.map(([constraint]) => constraint).filter(name => !name.endsWith("_pkey")))].sort())
      .toEqual([...await constraints("contype='c'"), ...await listed("LIKE"), "FanClip_as_sent", "PostGone_locked"].sort());
    expect((await listed("NOT LIKE")).sort()).toEqual(indexes);

    // Every move that is drawn works and takes only its own columns, and every other one is refused, for a clip and for a stream.
    const others: Change = { id: "'p-2'", creatorUserId: "'player'", gameId: "'g-2'", lockedFrom: "'shown'", round: "9", why: "'scam'", createdAt: LATER,
      sentAt: LATER, shownAt: LATER, lockedAt: LATER };
    expect([...Object.keys(others), "kind", "state"].sort()).toEqual(Object.keys(good.CreatorPost!).sort());
    for (const kind of ["clip", "stream"] as const) for (const [from, ways] of Object.entries(moves[kind])) {
      const [state = "", was] = from.split(">"), start = row("CreatorPost", post(kind, state, was));
      const another: Change = { ...others, kind: `'${otherKind[kind]}'` };
      for (const to of states.filter(next => next !== state)) {
        const columns = ways[to], move = moved(kind, from, to, columns);
        if (columns === undefined) {
          await expect(undone(full, start + move), `${kind} ${from} to ${to}`).rejects.toThrow(moves[otherKind[kind]][from]?.[to] === undefined
            ? `moving ${[...from.split(">"), to].join(" → ")} is not allowed` : 'violates check constraint "CreatorPost_kind_check"');
          continue;
        }
        // A locked post is `deleted` when its creator deleted it meanwhile, and only then.
        const gone = row("PostGone"), ready = start + (was && to === "deleted" ? gone : "");
        await undone(full, ready + move);
        if (was) await expect(undone(full, start + (to === "deleted" ? "" : gone) + move), `${kind} ${from} to ${to}`).rejects.toThrow("and only then");
        for (const column of Object.keys(another).filter(name => !columns.split(" ").includes(name)))
          await expect(undone(full, `${ready}${move},"${column}"=${another[column]!}`), `${kind} ${from} to ${to}, ${column}`).rejects.toThrow("may only change");
      }
      for (const [column, value] of Object.entries(another).filter(([name]) => name !== "lockedFrom" || was !== "shown"))
        await expect(undone(full, `${start} UPDATE "CreatorPost" SET "${column}"=${value}`), `${kind} ${from}, ${column}`)
          .rejects.toThrow("changes only when its state moves");
    }
    const shown = row("CreatorPost", post("clip", "shown"));
    await expect(undone(full, `${shown} UPDATE "CreatorPost" SET state='locked',"lockedAt"=now(),"lockedFrom"='waiting'`)).rejects.toThrow("says what it was");
    for (const from of ["sent_back", "failed"]) for (const round of ["1", "3"])
      await expect(undone(full, `${row("CreatorPost", post("clip", from))} UPDATE "CreatorPost" SET state='making',round=${round},why=NULL`))
        .rejects.toThrow("one round more");
    await expect(undone(full, `${shown} DELETE FROM "CreatorPost"`)).rejects.toThrow("CreatorPost rows are never deleted");

    // What was sent stays as it was sent, and a deleted clip's words can go.
    const edits: Record<string, Change> = { postId: { postId: "'p-2'" }, round: { round: "2" }, says: { says: "'New words'" }, failed: { failed: "'ours'" },
      type: { type: "'video/webm'" }, bytes: { bytes: "2" }, width: { width: "1" }, height: { height: "1" }, durationMs: { durationMs: "30000" },
      sizes: { sizes: "ARRAY[240]", encodedAt: "now()" }, tries: { tries: "1" } };
    for (const [state, may] of Object.entries(written)) {
      const clip = row("CreatorPost", post("clip", state, state === "locked" ? "shown" : undefined)) + row("FanClip");
      const edit = (change: Change) => undone(full, `${clip} UPDATE "FanClip" SET ${set(change)}`);
      for (const [column, change] of Object.entries(edits))
        if (may.split(" ").includes(column)) await edit(change);
        else await expect(edit(change), `${state}, ${column}`).rejects.toMatchObject({ constraint: "FanClip_as_sent" });
      if (state === "draft" || state === "deleted") await edit({ says: "NULL" });
      else await expect(edit({ says: "NULL" }), state).rejects.toMatchObject({ constraint: "FanClip_as_sent" });
    }

    // A report changes until a person has answered it, and can go after that.
    const report = withPost("CreatorReport"), answer = `UPDATE "CreatorReport" SET "closedAt"=now(),"closedAs"='left_up';`;
    await undone(full, `${report} UPDATE "CreatorReport" SET reason='other',note='It is a repeat',"changedAt"=now(); ${answer} DELETE FROM "CreatorReport";`);
    for (const change of ["reason='other'", "note=NULL", `"closedAs"='taken_down'`, `"closedAt"=NULL,"closedAs"=NULL`])
      await expect(undone(full, `${report} ${answer} UPDATE "CreatorReport" SET ${change}`), change).rejects.toThrow("CreatorReport is append-only: UPDATE");

    // A deletion and the Owner's answer in the same moment: whichever is second sees the first.
    const back = (which: string) => `UPDATE "CreatorPost" SET state='shown',"lockedAt"=NULL,"lockedFrom"=NULL WHERE id='${which}'`;
    const gone = (which: string) => row("PostGone", { postId: `'${which}'` });
    for (const [which, first, next, error] of [["one", gone, back, "and only then"], ["two", back, gone, "is not locked"]] as const) {
      await full.query(row("CreatorPost", { ...post("clip", "locked", "shown"), id: `'${which}'` }));
      await full.query("BEGIN");
      await full.query(first(which));
      const late = beside.query(next(which)).then(() => "went in", (refused: Error) => refused.message);
      await full.query("COMMIT");
      expect(await late).toContain(error);
    }

    // One row in each table: nothing empties the ones that stay, the older Worker still writes, and the rollback refuses.
    await full.query(tables.map(table => row(table, table === "CreatorPost" ? post("clip", "locked", "shown") : {})).join(""));
    const populated = await whole(full);
    const truncates = ["PostGone", "FanClip", "CreatorPost"].map(table => `TRUNCATE "${table}" CASCADE`);
    for (const change of ['UPDATE "PostGone" SET at=now()', 'DELETE FROM "PostGone"', ...truncates])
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
    for (const table of tables) await expect(undone(empty, withPost(table) + rollback)).rejects.toThrow(`slice10a rollback refused: "${table}" holds rows`);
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
    execFileSync("pnpm", ["exec", "prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema", "--exit-code"], {
      env: { PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: address(names[1]), DIRECT_DATABASE_URL: address(names[1]) },
    });
  } finally {
    await Promise.allSettled(open.map(client => client.end()));
    for (const name of names) await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 180_000);
