// The migration behind fan clips and streams, rehearsed on databases of its own: it only creates, each rule refuses what it should, a post
// starts at its start and goes only where it is drawn to go, the older Worker's writes still go in, and the rollback refuses rows and puts an
// empty database back.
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
const unit = folders.find(folder => folder.endsWith("_slice10a_clips"))!;
const rollback = readFileSync("tests/scripts/rollback/slice10a_clips.sql", "utf8");

type Kind = "clip" | "stream";
type Change = Record<string, string>;
const tables = [
  "CreatorPost",
  "LockedPostDeleted",
  "FanClip",
  "FanClipSent",
  "CreatorMark",
  "CreatorReport",
  "CreatorNotice",
  "FanClipsOff",
  "PostDay",
];
const states = [
  "draft",
  "making",
  "waiting",
  "failed",
  "sent_back",
  "shown",
  "live",
  "ended",
  "taken_down",
  "locked",
  "deleted",
];
const enums: Record<string, string[]> = { CreatorPostKind: ["clip", "stream"], CreatorPostState: states };
/** The functions it adds, each a guard that names its trigger when it refuses. */
const guards = [
  "CreatorPost_moves",
  "CreatorPost_starts",
  "FanClip_changes",
  "FanClip_of_clip",
  "LockedPostDeleted_locked",
];
const triggers = [
  ...guards,
  "CreatorPost_forward_only",
  "CreatorPost_forward_only_truncate",
  "CreatorReport_answered",
  "FanClipSent_append_only",
  "FanClipSent_append_only_truncate",
  "LockedPostDeleted_append_only",
  "LockedPostDeleted_append_only_truncate",
];
const indexes = [
  "CreatorMark_postId_kind_idx",
  "CreatorMark_userId_kind_at_idx",
  "CreatorNotice_at_idx",
  "CreatorNotice_userId_at_idx",
  "CreatorPost_creatorUserId_createdAt_idx",
  "CreatorPost_creatorUserId_shownAt_idx",
  "CreatorPost_gameId_state_shownAt_idx",
  "CreatorPost_state_sentAt_idx",
  "CreatorReport_child_idx",
  "CreatorReport_open_idx",
  "CreatorReport_userId_postId_idx",
  "FanClipSent_at_idx",
];
/** The words there are today, by column. The database only looks at their shape. */
const words = {
  why: [
    "sexual",
    "violence",
    "hateful",
    "scam",
    "private_info",
    "not_for_kids",
    "other",
    "other_game",
    "unsure",
    "music",
    "copied",
    "blurry",
    "shows_you",
  ],
  failed: ["too_short", "too_long", "too_slow", "unreadable", "ours"],
  reason: ["other_game", "not_for_kids", "hateful", "scam", "copied", "other", "child"],
  closedAs: ["left_up", "taken_down", "locked", "gone"],
  kind: ["shown", "sent_back", "failed", "taken_down", "streams_stopped", "streams_on"],
};
const shapeless = ["''", "'a'", "'Music'", "'not ours'", "'_music'", "'blurry2'", "repeat('a',33)"];

/** Where a post may go from each state it isn't locked in. */
const moves: Record<Kind, Record<string, string[]>> = {
  clip: {
    draft: ["making", "deleted"],
    making: ["waiting", "failed", "deleted"],
    waiting: ["shown", "sent_back", "failed", "locked", "deleted"],
    failed: ["making", "locked", "deleted"],
    sent_back: ["making", "shown", "locked", "deleted"],
    shown: ["taken_down", "locked", "deleted"],
    taken_down: ["shown", "locked", "deleted"],
    deleted: [],
  },
  stream: { live: ["ended", "taken_down", "locked"], ended: ["taken_down", "locked"], taken_down: ["ended", "locked"] },
};
/** Where a locked one goes, by what it was. A clip that its creator deleted meanwhile is deleted, whatever it was. */
const back: Record<Kind, Record<string, string[]>> = {
  clip: {
    waiting: ["shown", "sent_back"],
    failed: ["shown", "sent_back"],
    sent_back: ["sent_back"],
    shown: ["shown"],
    taken_down: ["taken_down"],
  },
  stream: { live: ["ended"], ended: ["ended"], taken_down: ["taken_down"] },
};
/** The five ways out of a lock, for either kind. */
const outOfLock = ["shown", "sent_back", "taken_down", "ended", "deleted"];
const starts = { clip: "draft", stream: "live" } as const,
  otherKind = { clip: "stream", stream: "clip" } as const;
/** The moves from its start to each state. */
const way: Record<Kind, Record<string, string[]>> = {
  clip: {
    draft: [],
    making: ["making"],
    waiting: ["making", "waiting"],
    failed: ["making", "waiting", "failed"],
    sent_back: ["making", "waiting", "sent_back"],
    shown: ["making", "waiting", "shown"],
    taken_down: ["making", "waiting", "shown", "taken_down"],
    deleted: ["deleted"],
  },
  stream: { live: [], ended: ["ended"], taken_down: ["taken_down"] },
};

const LATER = "now() + interval '1 day'";
const good: Record<string, Change> = {
  CreatorPost: {
    id: "'p'",
    kind: "'clip'",
    creatorUserId: "'maker'",
    gameId: "'g'",
    state: "'draft'",
    createdAt: "now()",
  },
  LockedPostDeleted: { postId: "'p'", at: "now()" },
  FanClip: {
    postId: "'p'",
    uploads: "1",
    round: "1",
    cameAt: "now()",
    says: "'Level 4'",
    type: "'video/mp4'",
    bytes: "1",
  },
  FanClipSent: { postId: "'p'", round: "1", at: "now()" },
  CreatorMark: { userId: "'player'", postId: "'p'", kind: "'like'", at: "now()" },
  CreatorReport: {
    id: "'r'",
    userId: "'player'",
    postId: "'p'",
    reason: "'child'",
    madeAt: "now()",
    changedAt: "now()",
  },
  CreatorNotice: { id: "'n'", userId: "'maker'", kind: "'shown'", postId: "'p'", gameId: "'g'", at: "now()" },
  FanClipsOff: { gameId: "'g'", at: "now()" },
  PostDay: { postId: "'p'", day: "'2027-03-01'" },
};
/** What a clip has once its sizes are made. */
const made = {
  sizes: "ARRAY[240,1080]",
  encodedAt: "now()",
  durationMs: "60500",
  width: "1080",
  height: "1920",
  tries: "1",
};
/** What it has before that, as its file came in. */
const blank = {
  sizes: "'{}'",
  encodedAt: "NULL",
  durationMs: "NULL",
  width: "NULL",
  height: "NULL",
  tries: "0",
  failed: "NULL",
};
/** What an upload changes when it starts, and when its file is here. */
const begun = { uploads: '"uploads"+1' },
  came = { ...begun, round: '"uploads"+1', cameAt: "now()", type: "'video/webm'", bytes: "2" };
const row = (table: string, change: Change = {}) => {
  const columns = { ...good[table], ...change };
  return `INSERT INTO "${table}" (${Object.keys(columns)
    .map(name => `"${name}"`)
    .join(",")}) VALUES (${Object.values(columns).join(",")});`;
};
const update = (table: string, change: Change, where = "") =>
  `UPDATE "${table}" SET ${Object.entries(change)
    .map(([name, value]) => `"${name}"=${value}`)
    .join(",")}${where && ` WHERE ${where}`};`;

/** What a move may change, and what it changes that to. `was` is what a locked post was before. Out of a lock a reason stays as it was. */
function changes(from: string, to: string, was: string, time: string): Change {
  if (from === "locked")
    return {
      lockedAt: "NULL",
      ...(to === "sent_back" && was !== to && { why: "'other'" }),
      ...(to === "shown" && was !== to && { shownAt: time }),
    };
  const up = { why: "NULL", downAt: "NULL", downById: "NULL" },
    each: Record<string, Change> = {
      making: { sentAt: time, why: "NULL" },
      sent_back: { why: "'other'" },
      shown: from === "taken_down" ? up : { shownAt: time, why: "NULL" },
      taken_down: { why: "'other'", downAt: time, downById: "'staff'" },
      ended: up,
      locked: { lockedAt: time },
    };
  return each[to] ?? {};
}
const upload = (id = "p") => update("FanClip", came, `"postId"='${id}'`);
/** The row that says a post's clip was sent. Every move to `making` needs one. */
const sent = (time: string, id = "p") =>
  `INSERT INTO "FanClipSent" ("postId","round","at") SELECT "postId","round",${time} FROM "FanClip" WHERE "postId"='${id}';`;
/** A post's next clip, and that row. */
const send = (first: boolean, time: string, id = "p") =>
  (first ? row("FanClip", { postId: `'${id}'` }) : upload(id)) + sent(time, id);
/** One move, with what it needs beside it. `wrong` is what it changes instead, or too. */
const step = (from: string, to: string, { was = from, time = "now()", id = "p", wrong = {} as Change } = {}) =>
  (to === "making" ? send(from === "draft", time, id) : "") +
  update("CreatorPost", { state: `'${to}'`, ...changes(from, to, was, time), ...wrong }, `id='${id}'`);
/** A post that came to a state by its moves, and went on into its lock. */
function walk(kind: Kind, state: string, { locked = false, id = "p" } = {}) {
  const start = starts[kind],
    path = [start, ...way[kind][state]!, ...(locked ? ["locked"] : [])];
  return (
    row("CreatorPost", {
      id: `'${id}'`,
      kind: `'${kind}'`,
      state: `'${start}'`,
      ...(kind === "stream" && { shownAt: "now()" }),
    }) +
    path
      .slice(1)
      .map((to, i) => step(path[i]!, to, { id }))
      .join("")
  );
}
/** What a row of each table stands on. */
const under = (table: string) =>
  table === "CreatorPost" || table === "FanClipsOff"
    ? ""
    : table === "LockedPostDeleted"
      ? walk("stream", "live", { locked: true })
      : walk("clip", "draft") + (table === "FanClipSent" ? row("FanClip") : "");
const withPost = (table: string, change: Change = {}) => under(table) + row(table, change);

type Rule = [constraint: string, bad: string, fine: string];
const check = (table: string, name: string, bad: Change, fine: Change = {}): Rule => [
  `${table}_${name}_check`,
  withPost(table, bad),
  withPost(table, fine),
];
/** Every word of today goes in, and what isn't shaped like one doesn't. */
const shaped = (constraint: string, list: string[], put: (word: string) => string): Rule[] => [
  ...list.map((word): Rule => [constraint, put(`'${word}!'`), put(`'${word}'`)]),
  ...shapeless.map((bad): Rule => [constraint, put(bad), put("'other'")]),
];
const twice = (table: string, name: string, other: Change, first: Change = {}): Rule => [
  `${table}_${name}`,
  withPost(table, first) + row(table, table === "CreatorReport" ? { ...first, id: "'2'" } : first),
  withPost(table, first) + row(table, { ...first, ...other }),
];

/** Each rule, with SQL it refuses and SQL beside it that goes in. */
function rules(): Rule[] {
  const long = (length: number) => `repeat('é',${length})`,
    closed = { closedAt: "now()", closedAs: "'left_up'" };
  /** The last move to a state, with something wrong in it. */
  const last = (name: string, start: string, from: string, to: string, wrong: Change, was = from): Rule => [
    `CreatorPost_${name}`,
    start + step(from, to, { was, wrong }),
    start + step(from, to, { was }),
  ];
  const waiting = walk("clip", "waiting"),
    shown = walk("clip", "shown"),
    down = walk("clip", "taken_down"),
    sentBack = walk("clip", "sent_back");
  const stream = { kind: "'stream'", state: "'live'", shownAt: "now()" },
    inLock = walk("clip", "shown", { locked: true });
  const again = sentBack + step("sent_back", "making", { time: LATER }),
    making = (sentAt: string) => update("CreatorPost", { state: "'making'", why: "NULL", sentAt });
  /** A change to a clip's row that is refused, and one beside it that isn't. */
  const clip = (start: string, bad: Change, fine: Change = { ...made, failed: "'ours'" }): Rule => [
    "FanClip_changes",
    start + update("FanClip", bad),
    start + update("FanClip", fine),
  ];
  const noFile = { cameAt: "NULL" },
    draft = walk("clip", "draft") + row("FanClip"),
    empty = { uploads: "0", round: "0", ...noFile };
  const everyState = [
    ["draft", draft] as const,
    ["deleted", walk("clip", "deleted") + row("FanClip")] as const,
    ...Object.keys(way.clip)
      .filter(state => state !== "draft" && state !== "deleted")
      .map(state => [state, walk("clip", state)] as const),
    ...Object.keys(back.clip).map(was => ["locked", walk("clip", was, { locked: true })] as const),
  ];
  const newWords = { says: "'Level 5'" },
    noWords = { says: "NULL" },
    canChange = ["draft", "sent_back", "failed"];
  const never: Change[] = [
    { round: '"round"-1' },
    { uploads: '"uploads"-1' },
    { type: "'video/webm'" },
    { bytes: "2" },
    { cameAt: LATER },
    { postId: "'p-2'" },
    { ...came, ...noFile },
  ];
  /** Each other change, and the states it goes in. New words come with a new clip, or while the one that is here was never sent. */
  const open: [Change, string[]][] = [
    [came, canChange],
    [begun, canChange],
    [{ ...came, ...newWords }, canChange],
    [newWords, ["draft"]],
    [noWords, ["draft", "deleted"]],
  ];
  return [
    ...(["clip", "stream"] as const).flatMap(kind =>
      states
        .filter(state => state !== starts[kind])
        .map((state): Rule => [
          "CreatorPost_starts",
          row("CreatorPost", { kind: `'${kind}'`, state: `'${state}'` }),
          walk(kind, starts[kind]),
        ]),
    ),
    ["CreatorPost_kind_check", down + step("taken_down", "ended"), down + step("taken_down", "shown")],
    [
      "CreatorPost_kind_check",
      walk("stream", "taken_down") + step("taken_down", "shown"),
      walk("stream", "taken_down") + step("taken_down", "ended"),
    ],
    check("CreatorPost", "locked", { lockedAt: "now()" }),
    last("locked_check", shown, "shown", "locked", { lockedAt: "NULL" }),
    last("locked_check", inLock, "locked", "shown", { lockedAt: "now()" }, "shown"),
    check("CreatorPost", "times", { sentAt: "now()" }),
    check("CreatorPost", "times", { shownAt: "now()" }),
    check("CreatorPost", "times", { ...stream, sentAt: "now()" }, stream),
    check("CreatorPost", "times", { ...stream, shownAt: "NULL" }, stream),
    last("times_check", waiting, "waiting", "shown", { shownAt: "NULL" }),
    last("times_check", walk("clip", "waiting", { locked: true }), "locked", "shown", { shownAt: "NULL" }, "waiting"),
    check("CreatorPost", "why", { why: "'other'" }),
    last("why_check", waiting, "waiting", "sent_back", { why: "NULL" }),
    last("why_check", shown, "shown", "taken_down", { why: "NULL", downAt: "NULL", downById: "NULL" }),
    last("why_check", down, "taken_down", "shown", { why: "'other'", downAt: "now()", downById: "'staff'" }),
    ...shaped("CreatorPost_why_check", words.why, why => waiting + step("waiting", "sent_back", { wrong: { why } })),
    // One that was taken down says when and by whom, and no other one does.
    check("CreatorPost", "down", { downAt: "now()", downById: "'staff'" }),
    check("CreatorPost", "down", { ...stream, why: "'other'" }, stream),
    ...["downAt", "downById"].map(name => last("down_check", shown, "shown", "taken_down", { [name]: "NULL" })),
    last("down_check", down, "taken_down", "shown", { downAt: "now()", downById: "'staff'" }),
    // A clip goes to be made with a row of its own that says it was sent then: not without one, with the last one's, or with one for another clip.
    ...[
      walk("clip", "draft") + row("FanClip") + making("now()"),
      sentBack + making("now()"),
      sentBack + send(false, LATER) + making("now()"),
      sentBack + send(false, LATER) + making("NULL"),
      sentBack + row("FanClipSent", { round: "2", at: LATER }) + making(LATER),
      sentBack + upload() + update("FanClip", noFile) + sent(LATER) + making(LATER),
    ].map((bad): Rule => ["CreatorPost_moves", bad, again]),
    // What is shown is the clip that was sent. One that came in after that isn't, by a person's look or by the Owner's answer.
    ...["sent_back", "failed"].map((was): Rule => {
      const after = was === "failed" ? step(was, "locked") + step("locked", "shown", { was }) : step(was, "shown");
      return ["CreatorPost_moves", walk("clip", was) + upload() + after, walk("clip", was) + after];
    }),

    // In every state: a clip's file and words change only while another one can take its place, and the file only with its number, which goes up.
    ...everyState.flatMap(([state, start]) => [
      ...never.map(bad => clip(start, bad)),
      ...open.map(([change, goesIn]) =>
        goesIn.includes(state) ? clip(start, { bytes: "2" }, change) : clip(start, change),
      ),
    ]),
    // Another file starts with nothing measured, and one that was never sent can go again.
    ...Object.keys(blank).map(column =>
      clip(
        sentBack + update("FanClip", { ...made, failed: "'ours'" }),
        { ...came, ...blank, [column]: `"${column}"` },
        { ...came, ...blank },
      ),
    ),
    ["FanClip_changes", sentBack + update("FanClip", noFile), sentBack + upload() + update("FanClip", noFile)],
    ["FanClip_changes", shown + update("FanClip", noFile), draft + update("FanClip", noFile)],
    // The words that were looked at stay, until another clip is here.
    ...["sent_back", "failed"].flatMap((was): Rule[] =>
      [newWords, noWords].map(change => [
        "FanClip_changes",
        walk("clip", was) + update("FanClip", { ...begun, ...change }),
        walk("clip", was) + upload() + update("FanClip", change),
      ]),
    ),
    ["FanClip_of_clip", walk("stream", "live") + row("FanClip"), withPost("FanClip")],
    ...[{ round: "2" }, { round: "-1" }, { round: "0" }].map(bad => check("FanClip", "round", bad, empty)),
    check("FanClipSent", "round", { round: "0" }, { round: "2" }),
    ...shaped("FanClip_failed_check", words.failed, failed => withPost("FanClip", { failed })),
    check("FanClip", "says", { says: long(101) }, { says: long(100) }),
    check("FanClip", "says", { says: "''" }, { says: "NULL" }),
    check("FanClip", "bytes", { bytes: "95000001" }, { bytes: "95000000" }),
    check("FanClip", "bytes", { bytes: "0" }),
    check("FanClip", "durationMs", { durationMs: "14999" }, { durationMs: "15000" }),
    check("FanClip", "durationMs", { durationMs: "60501" }, { durationMs: "60500" }),
    check("FanClip", "sizes", { ...made, sizes: "'{}'" }, { ...made, sizes: "'{}'", encodedAt: "NULL" }),
    check("FanClip", "sizes", { ...made, sizes: "ARRAY[144]" }, { ...made, encodedAt: "NULL" }),
    ...shaped("CreatorReport_reason_check", words.reason, reason => withPost("CreatorReport", { reason })),
    ...shaped("CreatorReport_closed_check", words.closedAs, closedAs =>
      withPost("CreatorReport", { ...closed, closedAs }),
    ),
    ...[{ closedAt: "NULL" }, { closedAs: "NULL" }].map(wrong =>
      check("CreatorReport", "closed", { ...closed, ...wrong }, closed),
    ),
    check("CreatorReport", "note", { note: long(501) }, { note: long(500) }),
    ...shaped("CreatorNotice_kind_check", words.kind, kind => withPost("CreatorNotice", { kind, why: "'other'" })),
    ...shaped("CreatorNotice_why_check", [...words.why, ...words.failed], why =>
      withPost("CreatorNotice", { kind: "'sent_back'", why }),
    ),
    ...["sent_back", "failed", "taken_down"].map(kind =>
      check("CreatorNotice", "why", { kind: `'${kind}'` }, { kind: `'${kind}'`, why: "'other'" }),
    ),
    ...["watched", "played"].map(count => check("PostDay", "counts", { [count]: "-1" }, { [count]: "2" })),

    // One report of a post for each person, answered or not, and one more that it could harm a child.
    twice("CreatorReport", "child_key", { id: "'2'", userId: "'older'" }),
    twice("CreatorReport", "child_key", { id: "'2'", reason: "'other'" }, closed),
    twice("CreatorReport", "other_key", { id: "'2'", reason: "'child'" }, { reason: "'other'", ...closed }),
    twice("CreatorReport", "other_key", { id: "'2'", userId: "'older'" }, { reason: "'scam'" }),
    twice("CreatorMark", "pkey", { kind: "'save'" }),
    twice("PostDay", "pkey", { day: "'2027-03-02'" }),
    // A clip is sent once, and no two of a post at the same time.
    ...(
      [
        ["pkey", { at: LATER }],
        ["postId_at_key", { round: "2" }],
      ] as const
    ).map(([name, bad]): Rule => [
      "FanClipSent_" + name,
      withPost("FanClipSent") + row("FanClipSent", bad),
      withPost("FanClipSent") + row("FanClipSent", { round: "2", at: LATER }),
    ]),
    ...["FanClipsOff", "FanClip", "LockedPostDeleted"].map((table): Rule => [
      `${table}_pkey`,
      withPost(table) + row(table),
      withPost(table),
    ]),
    // A post that isn't locked gets no such row.
    ...(["clip", "stream"] as const).flatMap(kind =>
      Object.keys(moves[kind]).map((state): Rule => [
        "LockedPostDeleted_locked",
        walk(kind, state) + row("LockedPostDeleted"),
        walk(kind, "taken_down", { locked: true }) + row("LockedPostDeleted"),
      ]),
    ),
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
  expect(/^LOCK TABLE (.+) IN ACCESS EXCLUSIVE MODE$/.exec(held!)?.[1]?.replaceAll('"', "").split(", ").sort()).toEqual(
    tables.toSorted(),
  );
  expect(guard).toStartWith("DO $$");
  expect(drops.toSorted()).toEqual(
    [
      ...tables.map(table => `DROP TABLE "${table}"`),
      ...guards.map(name => `DROP FUNCTION "${name}"()`),
      ...Object.keys(enums).map(name => `DROP TYPE "${name}"`),
    ].sort(),
  );
});

it("adds only new objects, moves a post only as drawn, refuses to drop rows, restores empty tables exactly and applies again", async () => {
  const id = crypto.randomUUID().replaceAll("-", "");
  // `full` gets rows that nothing can take out again, so the rollback runs on `empty`.
  const names = [`ruken_slice10a_full_${id}`, `ruken_slice10a_empty_${id}`] as const;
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
    const before = await whole(full),
      untouched = await whole(empty);

    // Everything new is there, and every older table is as it was.
    await full.query(sql(unit));
    const now = await whole(full);
    expect(now.tables.map(table => table.tablename as string).sort()).toEqual(
      [...before.tables.map(table => table.tablename as string), ...tables].sort(),
    );
    expect(now.types.filter(type => !before.types.some(old => old.typname === type.typname))).toEqual(
      Object.entries(enums).map(([typname, labels]) => ({ typname, labels })),
    );
    expect(
      now.functions
        .filter(made => !before.functions.includes(made))
        .map(made => /FUNCTION public\."(\w+)"/.exec(made)?.[1])
        .sort(),
    ).toEqual(guards);
    expect(now.functions).toEqual(expect.arrayContaining(before.functions));
    expect(await fingerprint(full, tables)).toEqual(before.tables);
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
    const tried = rules();
    for (const [constraint, bad, fine] of tried) {
      await expect(undone(full, bad), bad).rejects.toMatchObject({ constraint });
      await undone(full, fine);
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
    expect((await listed("NOT LIKE")).sort()).toEqual(indexes);

    // Every move that is drawn works and takes only its own columns, and every other one is refused, for a clip and for a stream.
    const others: Change = {
      id: "'p-2'",
      creatorUserId: "'player'",
      gameId: "'g-2'",
      why: "'scam'",
      downById: "'staff-2'",
      createdAt: LATER,
      sentAt: LATER,
      shownAt: LATER,
      downAt: LATER,
      lockedAt: LATER,
    };
    expect([...Object.keys(others), "kind", "state"].sort()).toEqual(
      (
        await values(
          full,
          "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='CreatorPost'",
        )
      ).sort(),
    );
    for (const kind of ["clip", "stream"] as const) {
      const from: { state: string; was?: string; gone?: boolean; ways: string[] }[] = [
        ...Object.entries(moves[kind]).map(([state, ways]) => ({ state, ways })),
        ...Object.entries(back[kind]).flatMap(([was, ways]) => [
          { state: "locked", was, ways },
          { state: "locked", was, gone: true, ways: kind === "clip" ? ["deleted"] : ways },
        ]),
      ];
      const another: Change = { ...others, kind: `'${otherKind[kind]}'` };
      for (const { state, was = state, gone, ways } of from) {
        const start = walk(kind, was, { locked: state === "locked" }) + (gone ? row("LockedPostDeleted") : "");
        const name = [kind, state, was, gone ? "given up" : ""].filter(Boolean).join(" ");
        const drawn = state === "locked" ? outOfLock : [...(moves.clip[state] ?? []), ...(moves.stream[state] ?? [])];
        for (const to of states.filter(next => next !== state)) {
          if (!ways.includes(to)) {
            await expect(
              undone(full, start + update("CreatorPost", { state: `'${to}'` })),
              `${name} to ${to}`,
            ).rejects.toThrow(
              !drawn.includes(to)
                ? `moving ${state} → ${to} is not allowed`
                : state === "locked"
                  ? "from its lock it goes to"
                  : 'violates check constraint "CreatorPost_kind_check"',
            );
            continue;
          }
          const move = (wrong: Change = {}) => start + step(state, to, { was, time: LATER, wrong }),
            own = Object.keys(changes(state, to, was, LATER));
          await undone(full, move());
          for (const column of Object.keys(another).filter(one => !own.includes(one)))
            await expect(
              undone(full, move({ [column]: another[column]! })),
              `${name} to ${to}, ${column}`,
            ).rejects.toThrow("may only change");
        }
        for (const [column, value] of Object.entries(another))
          await expect(
            undone(full, start + update("CreatorPost", { [column]: value })),
            `${name}, ${column}`,
          ).rejects.toThrow("changes only when its state moves");
      }
    }
    await expect(undone(full, `${row("CreatorPost")} DELETE FROM "CreatorPost"`)).rejects.toThrow(
      "CreatorPost rows are never deleted",
    );

    // A clip's own row changes while its post stands still: a lock empties `encodedAt`, and the clip is made again.
    await undone(
      full,
      walk("clip", "shown", { locked: true }) +
        update("FanClip", made) +
        update("FanClip", { encodedAt: "NULL" }) +
        update("FanClip", { sizes: "'{}'", tries: "2" }) +
        update("FanClip", { sizes: "ARRAY[240]", encodedAt: "now()" }),
    );

    // A report changes until a person has answered it, and can go after that. Once it is answered only a wrong call can be put right.
    const report = withPost("CreatorReport"),
      answer = (closedAs: string) => update("CreatorReport", { closedAt: "now()", closedAs: `'${closedAs}'` });
    const edited = update("CreatorReport", { reason: "'other'", note: "'It is a repeat'", changedAt: LATER });
    await undone(full, report + edited + answer("left_up") + 'DELETE FROM "CreatorReport";');
    const leftUp = { closedAs: "'left_up'" },
      again = { closedAt: "NULL", closedAs: "NULL" },
      down = { closedAs: "'taken_down'" };
    for (const wrong of ["taken_down", "locked"])
      await undone(full, report + answer(wrong) + update("CreatorReport", leftUp));
    const late: [string, Change][] = [
      ["left_up", { reason: "'other'" }],
      ["left_up", down],
      ["left_up", again],
      ["gone", leftUp],
      ["locked", down],
      ["locked", again],
      ["taken_down", { ...leftUp, note: "'other'" }],
      ["taken_down", { ...leftUp, reason: "'other'" }],
      ["taken_down", { ...leftUp, closedAt: LATER }],
    ];
    for (const [as, change] of late)
      await expect(
        undone(full, report + answer(as) + update("CreatorReport", change)),
        as + JSON.stringify(change),
      ).rejects.toThrow("CreatorReport is append-only: UPDATE");

    // Two at once, a deletion and the Owner's answer or a new file and the Post of another tab: the second waits for the first, and then sees it.
    const [{ pid }] = (await beside.query<{ pid: number }>("SELECT pg_backend_pid() AS pid")).rows as [{ pid: number }];
    const isHeld = async () =>
      (await admin.query("SELECT 1 FROM pg_stat_activity WHERE pid=$1 AND wait_event_type='Lock'", [pid])).rowCount;
    const cleared = (which: string) => step("locked", "shown", { was: "shown", id: which });
    const gone = (which: string) => row("LockedPostDeleted", { postId: `'${which}'` });
    const posts = (which: string) =>
      sent(LATER, which) + update("CreatorPost", { state: "'making'", why: "NULL", sentAt: LATER }, `id='${which}'`);
    const locked = (id: string) => walk("clip", "shown", { locked: true, id }),
      refilled = (id: string) => walk("clip", "sent_back", { id }) + upload(id);
    for (const [which, start, first, next, error] of [
      ["one", locked, gone, cleared, "it goes to deleted"],
      ["two", locked, cleared, gone, "is not locked"],
      ["three", refilled, posts, upload, "while it is making"],
      ["four", refilled, upload, posts, "no row says that this clip was sent then"],
    ] as const) {
      await full.query(start(which));
      await full.query("BEGIN");
      await full.query(first(which));
      const other = beside.query(next(which)).then(
        () => "went in",
        (refused: Error) => refused.message,
      );
      for (const end = Date.now() + 5000; !(await isHeld()); await Bun.sleep(5))
        if (Date.now() > end) throw new Error("nothing waits: " + which);
      await full.query("COMMIT");
      expect(await other).toContain(error);
    }

    // One row in each table: nothing empties the ones that stay, the older Worker still writes, and the rollback refuses.
    const walked = ["CreatorPost", "FanClip", "FanClipSent"],
      kept = ["LockedPostDeleted", "FanClipSent"];
    await full.query(
      walk("clip", "shown", { locked: true }) +
        tables
          .filter(table => !walked.includes(table))
          .map(table => row(table))
          .join(""),
    );
    const populated = await whole(full),
      truncates = [...kept, "CreatorPost"].map(table => `TRUNCATE "${table}" CASCADE`);
    for (const change of [
      ...kept.flatMap(table => [`UPDATE "${table}" SET at=now()`, `DELETE FROM "${table}"`]),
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
      await expect(undone(empty, withPost(table) + rollback)).rejects.toThrow(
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
