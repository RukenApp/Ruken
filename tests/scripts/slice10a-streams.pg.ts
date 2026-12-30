// The migration behind channels and streams, rehearsed on databases of its own: it only creates, each rule refuses what it should, a stream's
// post, its row and its stop agree at COMMIT, every column changes only when it may, two things in the same moment come one after the other, the older Worker's writes still go in, and the
// rollback refuses rows and puts an empty database back.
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
const unit = folders.find(folder => folder.endsWith("_slice10a_streams"))!;
const rollback = readFileSync("tests/scripts/rollback/slice10a_streams.sql", "utf8");

type Change = Record<string, string>;
/** Changes that don't all name the same columns. In a plain list each would have the others' as well, as `undefined`. */
const each = (...changes: Change[]) => changes;
const tables = ["CreatorChannel", "ChannelAsk", "LiveStream", "StreamsStopped"];
/** The one trigger on an older table. It sees that a stream's post, its row and its stop agree at COMMIT. */
const added = "CreatorPost_stream_whole";
const functions = ["CreatorChannel_moves", added, "LiveStream_moves", "LiveStream_starts", "StreamsStopped_moves"];
/** The triggers that name themselves when they refuse. */
const guards = [...functions, "StreamsStopped_starts"];
const triggers = [
  ...guards.filter(name => name !== added),
  "ChannelAsk_append_only",
  "LiveStream_moves_truncate",
  "StreamsStopped_moves_truncate",
];
const indexes = [
  "ChannelAsk_until_idx",
  "CreatorChannel_gone_idx",
  "CreatorChannel_unlinked_idx",
  "LiveStream_channelId_idx",
  "LiveStream_said_idx",
  "LiveStream_seen_idx",
  "StreamsStopped_userId_idx",
];

const LATER = "now() + interval '1 day'",
  EARLIER = "now() - interval '1 day'";
/** `rosa` plays the maker's game on Twitch. */
const good: Record<string, Change> = {
  CreatorChannel: {
    id: "'c'",
    userId: "'rosa'",
    place: "'twitch'",
    placeUserId: "'123'",
    name: "'rosa_plays'",
    linkedAt: EARLIER,
  },
  ChannelAsk: {
    id: "'a'",
    userId: "'rosa'",
    sessionId: "'s'",
    place: "'twitch'",
    stateHash: "repeat('a',64)",
    verifier: "repeat('b',43)",
    until: LATER,
  },
  LiveStream: {
    postId: "'p'",
    channelId: "'c'",
    place: "'twitch'",
    startedAt: "now()",
    seenAt: "now()",
    title: "'Level 4'",
    watching: "3",
  },
  StreamsStopped: { postId: "'p'", at: "now()", userId: "'rosa'" },
  CreatorPost: {
    id: "'p'",
    kind: "'stream'",
    creatorUserId: "'rosa'",
    gameId: "'g'",
    state: "'live'",
    createdAt: "now()",
    shownAt: "now()",
  },
  LockedPostDeleted: { postId: "'p'", at: "now()" },
  CreatorReport: {
    id: "'r'",
    userId: "'older'",
    postId: "'p'",
    reason: "'child'",
    madeAt: "now()",
    changedAt: "now()",
  },
};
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

const down = { state: "'taken_down'", why: "'other'", downAt: "now()", downById: "'staff'" },
  locked = { state: "'locked'", lockedAt: "now()" };
const over = { state: "'ended'" },
  backUp = { ...over, why: "NULL", downAt: "NULL", downById: "NULL" };
const post = (id = "p", change: Change = {}) => row("CreatorPost", { id: `'${id}'`, ...change });
const move = (change: Change, id = "p") => update("CreatorPost", change, `id='${id}'`);
const channel = (change: Change = {}) => row("CreatorChannel", change),
  stream = (change: Change = {}) => row("LiveStream", change);
const stop = (change: Change = {}) => row("StreamsStopped", change);
const close = (change: Change = {}, id = "p") =>
  update("LiveStream", { endedAt: "now()", ...change }, `"postId"='${id}'`);
const changed = (change: Change) => update("CreatorChannel", change, "id='c'");
const unlink = changed({ unlinkedAt: "now()", askedAt: "NULL", goneAt: "NULL", answer: "NULL" }),
  relink = changed({ unlinkedAt: "NULL", linkedAt: "now()" });
const letOn = update(
  "StreamsStopped",
  { endedAt: "now()", endedById: "'staff'" },
  `"postId"='p' AND "endedAt" IS NULL`,
);
/** What the sweep does with a stop 12 months after the account was closed, and with a channel whose time has come. */
const sweepEnds = letOn.replace("'staff'", "'system'");
const forget = update("LiveStream", { channelId: "NULL", startedAt: "NULL" }, `"postId"='p'`),
  drop = "DELETE FROM \"CreatorChannel\" WHERE id='c';";
/** What COMMIT asks, asked now. So each state below is one that a commit left. */
const asked = "SET CONSTRAINTS ALL IMMEDIATE;",
  commit = asked + "SET CONSTRAINTS ALL DEFERRED;";
const live = channel() + post() + stream() + commit,
  ended = live + move(over) + close() + commit,
  kept = ended + unlink;
const wrong = live + move(down) + close(),
  takenDown = wrong + stop() + commit,
  inLock = live + move(locked) + close() + stop() + commit;
/** The Owner says that a locked stream isn't harm. One that was taken down before goes back to that. */
const notHarm = move({ ...over, lockedAt: "NULL" }),
  stillDown = move({ state: "'taken_down'", lockedAt: "NULL" });
/** A clip that waits for its look. */
const clip =
  post("p", { kind: "'clip'", state: "'draft'", shownAt: "NULL" }) +
  `INSERT INTO "FanClip" ("postId",uploads,round,"cameAt",type,bytes) VALUES ('p',1,1,now(),'video/mp4',1);
  INSERT INTO "FanClipSent" ("postId",round,at) VALUES ('p',1,now());` +
  move({ state: "'making'", sentAt: "now()" }) +
  move({ state: "'waiting'" });
const closed = (user: string) =>
  `UPDATE "User" SET name='',email='gone-${user}@test.ruken.invalid',"phoneNumber"=NULL,status='deleted' WHERE id='${user}';`;
const answered = { closedAt: "now()", closedAs: "'left_up'" };
const ready = channel() + post();
/** What has to be there first. */
const under: Record<string, string> = { LiveStream: ready, StreamsStopped: wrong };
const withRows = (table: string, change: Change = {}) => (under[table] ?? "") + row(table, change);

type Rule = [constraint: string, bad: string, fine: string];
const check = (table: string, name: string, bad: Change, fine: Change = {}): Rule => [
  `${table}_${name}_check`,
  withRows(table, bad),
  withRows(table, fine),
];

/** Each rule, with SQL it refuses and SQL beside it that goes in. */
function rules(): Rule[] {
  const long = (length: number) => `repeat('é',${length})`,
    next = post("p-2") + stream({ postId: "'p-2'" });
  const starts = (bad: string): Rule => ["LiveStream_starts", bad, live];
  const moves = (bad: string, fine: string): Rule => ["LiveStream_moves", bad, fine];
  const channels = (bad: string, fine: string): Rule => ["CreatorChannel_moves", bad, fine];
  const stops = (bad: string, fine = takenDown): Rule => ["StreamsStopped_starts", bad, fine];
  const whole = (bad: string, fine: string): Rule => [added, bad, fine];
  const again = { at: LATER },
    report = (change: Change = {}) => row("CreatorReport", change);
  const shapeless = ["''", "'a'", "'Twitch'", "'you tube'", "'_kick'", "'kick2'", "repeat('a',33)"];
  return [
    ...["CreatorChannel", "ChannelAsk"].flatMap(table =>
      shapeless.map(place => check(table, "place", { place }, { place: "'another_place'" })),
    ),
    ...shapeless.map(answer => check("CreatorChannel", "answer", { answer }, { answer: "'another_answer'" })),
    ...["placeUserId", "name"].flatMap(column =>
      ["''", long(101)].map(bad => check("CreatorChannel", "names", { [column]: bad }, { [column]: long(100) })),
    ),
    ...each({ askedAt: "now()" }, { goneAt: "now()" }, { answer: "'live'" }).map((said): Rule => [
      "CreatorChannel_unlinked_check",
      channel(said) + changed({ unlinkedAt: "now()" }),
      channel(said) + unlink,
    ]),
    ...["repeat('a',63)", "repeat('a',65)", "repeat('A',64)", "repeat('g',64)"].map(stateHash =>
      check("ChannelAsk", "proof", { stateHash }, { stateHash: "repeat('0',64)" }),
    ),
    ...["repeat('b',42)", "repeat('b',129)", "repeat('+',43)"].map(verifier =>
      check("ChannelAsk", "proof", { verifier }, { verifier: "repeat('b',124)||'-._~'" }),
    ),
    check("LiveStream", "said", { title: "''" }, { title: "NULL", watching: "NULL" }),
    check("LiveStream", "said", { title: long(301) }, { title: long(300) }),
    check("LiveStream", "said", { watching: "-1" }, { watching: "0" }),
    check("LiveStream", "channel", { startedAt: "NULL" }),
    ...["channelId", "startedAt"].map((column): Rule => [
      "LiveStream_channel_check",
      kept + update("LiveStream", { [column]: "NULL" }),
      kept + forget,
    ]),
    check("StreamsStopped", "ended", { endedById: "'staff'" }),
    ["StreamsStopped_ended_check", takenDown + update("StreamsStopped", { endedAt: "now()" }), takenDown + letOn],

    // One channel, one member, until the sweep has deleted it. One channel of each place for them, and an unlinked one doesn't count.
    [
      "CreatorChannel_place_placeUserId_key",
      channel() + channel({ id: "'2'", userId: "'older'" }),
      channel() + channel({ id: "'2'", userId: "'older'", place: "'kick'" }),
    ],
    [
      "CreatorChannel_place_placeUserId_key",
      kept + channel({ id: "'2'", userId: "'older'" }),
      kept + forget + drop + channel({ id: "'2'", userId: "'older'" }),
    ],
    [
      "CreatorChannel_linked_key",
      channel() + channel({ id: "'2'", placeUserId: "'456'" }),
      channel() + channel({ id: "'2'", place: "'kick'" }),
    ],
    [
      "CreatorChannel_linked_key",
      kept + channel({ id: "'2'", placeUserId: "'456'" }) + relink,
      kept + channel({ id: "'2'", placeUserId: "'456'" }),
    ],
    [
      "ChannelAsk_stateHash_key",
      row("ChannelAsk") + row("ChannelAsk", { id: "'2'", userId: "'older'" }),
      row("ChannelAsk") + row("ChannelAsk", { id: "'2'", stateHash: "repeat('c',64)" }),
    ],
    // One open stream for a channel, and the next one once that is over.
    ["LiveStream_open_key", live + next, ended + next],
    ["LiveStream_pkey", live + stream(), live],
    ["StreamsStopped_open_key", takenDown + stop(again), takenDown + letOn + stop(again)],
    ["StreamsStopped_pkey", takenDown + letOn + stop(), takenDown + letOn],

    // A stream starts open, for a live post, on a linked channel of the same person at the same place.
    starts(channel() + post() + move(over) + stream()),
    starts(channel() + clip + stream()),
    starts(channel() + post("p", { creatorUserId: "'older'" }) + stream()),
    starts(ready + stream({ place: "'kick'" })),
    starts(ready + stream({ endedAt: "now()" })),
    starts(ready + stream({ channelId: "NULL" })),
    starts(ready + stream({ channelId: "'none'" })),
    starts(channel() + stream()),
    ["LiveStream_starts", kept + next, kept + relink + next],
    // Its post moves first, and it ends then and not before.
    ...[over, down, locked].map(to =>
      moves(
        live + move(to) + update("LiveStream", { seenAt: LATER }),
        live + move(to) + close() + (to === over ? "" : stop()),
      ),
    ),
    moves(live + close() + move(over), ended),
    moves(live + update("LiveStream", { seenAt: EARLIER }), live + update("LiveStream", { seenAt: LATER })),
    // It keeps its channel while that is linked, while it is locked, while its stop is open, and while a report about a child has no answer.
    moves(ended + forget, kept + forget),
    moves(inLock + unlink + forget, inLock + unlink + notHarm + letOn + forget),
    moves(inLock + unlink + notHarm + forget, takenDown + unlink + letOn + forget),
    moves(takenDown + unlink + forget, takenDown + letOn + unlink + forget),
    moves(kept + report() + forget, kept + report({ reason: "'other'" }) + forget),
    moves(kept + report() + forget, kept + report(answered) + forget),
    // A channel is unlinked before it goes, with no stream of it open. The same person links it again by a new yes.
    channels(live + unlink, ended + unlink),
    channels(inLock + next + unlink, inLock + unlink),
    channels(channel() + drop, channel() + unlink + drop),
    channels(kept + changed({ unlinkedAt: "NULL" }), kept + relink),
    channels(kept + changed({ unlinkedAt: "NULL", linkedAt: "now()", userId: "'older'" }), kept + relink),
    channels(
      channel({ goneAt: "now()" }) + changed({ goneAt: LATER }),
      channel({ goneAt: "now()" }) + changed({ goneAt: "NULL" }) + changed({ goneAt: LATER }),
    ),

    // A stop is about a stream of theirs that was wrong, and ends once the Owner has answered.
    stops(live + stop()),
    stops(ended + stop(), inLock),
    stops(clip + move(locked) + stop()),
    stops(wrong + stop({ userId: "'older'" })),
    stops(wrong + stop({ endedAt: "now()", endedById: "'staff'" })),
    ["StreamsStopped_moves", inLock + letOn, inLock + notHarm + letOn],
    ["StreamsStopped_moves", takenDown + move(locked) + letOn, takenDown + move(locked) + stillDown + letOn],
    // For a closed account the sweep ends it, and then the channel goes. A locked stream outlives that.
    moves(
      takenDown + unlink + closed("rosa") + forget,
      takenDown + unlink + closed("rosa") + sweepEnds + forget + drop,
    ),
    [
      "StreamsStopped_moves",
      inLock + unlink + closed("rosa") + sweepEnds,
      inLock + unlink + closed("rosa") + notHarm + sweepEnds + forget + drop,
    ],

    // At COMMIT a stream's post has its row, and that is open only while the post is live.
    whole(ready, live),
    whole(live + move(over), ended),
    whole(wrong.replace(close(), "") + stop(), takenDown),
    // One that is locked or was just taken down has an open stop, whatever it was before and whatever stop there was.
    whole(wrong, takenDown),
    whole(live + move(locked) + close(), inLock),
    whole(ended + move(down), ended + move(down) + stop()),
    whole(ended + move(locked), ended + move(locked) + stop()),
    whole(wrong + stop() + letOn, takenDown + letOn),
    whole(takenDown + letOn + commit + move(locked), takenDown + letOn + commit + move(locked) + stop(again)),
    whole(
      takenDown + letOn + move(backUp) + commit + move(down),
      takenDown + letOn + move(backUp) + commit + move(down) + stop(again),
    ),
    // Nothing else asks for one: a stop that ends, a post that is put back, before or after that, and the Owner's answer.
    ...[
      takenDown + move(backUp),
      takenDown + move(backUp) + commit + letOn,
      takenDown + move(locked),
      takenDown + letOn + commit + move(backUp),
      inLock + notHarm,
      inLock + notHarm + commit + letOn,
      takenDown + letOn + commit + move(locked) + stop(again) + commit + stillDown + commit + letOn,
    ].map(fine => whole(ready, fine)),
    // Nor does a closed account: a live stream ends, one with such a report is locked, and a channel goes a week later.
    whole(
      live + closed("rosa") + move(over),
      live + move(over) + close() + unlink + closed("rosa") + commit + forget + drop,
    ),
    whole(
      live + report() + move(locked) + close() + unlink + closed("rosa"),
      live +
        report() +
        move(locked) +
        close() +
        stop() +
        row("LockedPostDeleted") +
        unlink +
        closed("rosa") +
        commit +
        notHarm +
        letOn +
        commit +
        update("CreatorReport", answered) +
        forget +
        drop,
    ),
  ];
}

/** Another value for each column of a table. */
const others: Record<string, Change> = {
  CreatorChannel: {
    id: "'c-2'",
    userId: "'older'",
    place: "'kick'",
    placeUserId: "'456'",
    name: "'rosa_again'",
    linkedAt: LATER,
    askedAt: LATER,
    goneAt: LATER,
    answer: "'live'",
    unlinkedAt: LATER,
  },
  ChannelAsk: {
    id: "'a-2'",
    userId: "'older'",
    sessionId: "'s-2'",
    place: "'kick'",
    stateHash: "repeat('c',64)",
    verifier: "repeat('d',43)",
    until: "now()",
  },
  LiveStream: {
    postId: "'p-2'",
    channelId: "'c-2'",
    place: "'kick'",
    startedAt: LATER,
    seenAt: LATER,
    title: "'Level 5'",
    watching: "4",
    endedAt: LATER,
  },
  StreamsStopped: { postId: "'p-2'", at: LATER, userId: "'older'", endedAt: LATER, endedById: "'staff-2'" },
};
const none = (...columns: string[]) => columns.map((column): Change => ({ [column]: "NULL" }));
const words = none("title", "watching"),
  both: Change = { channelId: "NULL", startedAt: "NULL" };
/** Each state a row can be in, what changes beside it if anything, and the only other changes that go in then. `not`: more that don't. */
const phases: { name: string; table: string; start: string; along?: Change; goes: Change[]; not?: Change[] }[] = [
  {
    name: "linked",
    table: "CreatorChannel",
    start: channel(),
    goes: each(
      { name: "'rosa_again'" },
      { askedAt: LATER },
      { goneAt: LATER },
      { answer: "'live'" },
      { unlinkedAt: LATER },
    ),
  },
  {
    name: "gone",
    table: "CreatorChannel",
    start: channel({ askedAt: "now()", goneAt: "now()", answer: "'gone'" }),
    goes: [
      ...each({ name: "'rosa_again'" }, { askedAt: LATER }, { answer: "'live'" }),
      ...none("askedAt", "goneAt", "answer"),
    ],
  },
  {
    name: "being unlinked",
    table: "CreatorChannel",
    start: ended,
    along: { unlinkedAt: "now()" },
    goes: each({ unlinkedAt: LATER }),
  },
  { name: "unlinked", table: "CreatorChannel", start: kept, goes: [], not: none("unlinkedAt") },
  {
    name: "being linked again",
    table: "CreatorChannel",
    start: kept,
    along: { unlinkedAt: "NULL", linkedAt: "now()" },
    goes: each({ name: "'rosa_again'" }, { linkedAt: LATER }),
  },
  { name: "there", table: "ChannelAsk", start: row("ChannelAsk"), goes: [] },
  {
    name: "open",
    table: "LiveStream",
    start: live,
    goes: [...each({ seenAt: LATER }, { title: "'Level 5'" }, { watching: "4" }), ...words],
    not: [both],
  },
  {
    name: "ending",
    table: "LiveStream",
    start: live + move(over),
    along: { endedAt: "now()" },
    goes: [...each({ endedAt: LATER }), ...words],
    not: [both],
  },
  {
    name: "over",
    table: "LiveStream",
    start: ended,
    goes: words,
    not: [...none("endedAt", "channelId", "startedAt"), both],
  },
  {
    name: "over and unlinked",
    table: "LiveStream",
    start: kept,
    goes: [...words, both],
    not: none("endedAt", "channelId", "startedAt"),
  },
  {
    name: "emptied",
    table: "LiveStream",
    start: kept + update("LiveStream", { ...both, title: "NULL", watching: "NULL" }),
    goes: [],
    not: each({ channelId: "'c'" }, { channelId: "'c'", startedAt: "now()" }),
  },
  {
    name: "ending",
    table: "StreamsStopped",
    start: takenDown,
    along: { endedAt: "now()", endedById: "'staff'" },
    goes: each({ endedAt: LATER }, { endedById: "'staff-2'" }),
  },
  {
    name: "ended",
    table: "StreamsStopped",
    start: takenDown + letOn,
    goes: [],
    not: [{ endedAt: "NULL", endedById: "NULL" }],
  },
];

/** What the Worker of one version back writes: a clip, a report of it, and a deleted account. */
const olderWrites = (user: string) =>
  clip.replaceAll("'p'", `'p-${user}'`).replaceAll("'rosa'", `'${user}'`) +
  row("CreatorReport", { id: `'r-${user}'`, postId: `'p-${user}'` }) +
  closed(user);
const existing = `
  INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now()
    FROM unnest(ARRAY['maker','rosa','older','gone','one','two','three','four','five','six','seven']) AS id;
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','testorbit2','test-orbit','maker','Orbit',now());
  ${olderWrites("gone")}
`;
/** Tries a query with what COMMIT asks at its end, and puts everything back. Slice 10's own rehearsal needs `undone()` without that. */
const tries = (db: pg.Client, query: string) => undone(db, `${query} ${asked}`);

it("only creates, and its rollback locks, checks and then drops", () => {
  expect(() => audit(sql(unit))).not.toThrow();
  // It puts one trigger on an older table, and the audit lets no other one by.
  expect(() => audit(sql(unit).replaceAll(added, "CreatorPost_other"))).toThrow("Not one of the seven kinds");
  // Deleting an account writes to `User` before its posts. A file that locked them the other way round could deadlock with it.
  expect(/REFERENCES "(User|CreatorPost)"/.exec(sql(unit))?.[1]).toBe("User");
  const [begin, timeout, held, guard, ...drops] = statementsOf(rollback);
  expect([begin, timeout, drops.pop()]).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'", "COMMIT"]);
  expect(/^LOCK TABLE (.+) IN ACCESS EXCLUSIVE MODE$/.exec(held!)?.[1]?.replaceAll('"', "").split(", ").sort()).toEqual(
    [...tables, "CreatorPost"].sort(),
  );
  expect(guard).toStartWith("DO $$");
  expect(drops.toSorted()).toEqual(
    [
      ...tables.map(table => `DROP TABLE "${table}"`),
      ...functions.map(name => `DROP FUNCTION "${name}"()`),
      `DROP TRIGGER "${added}" ON "CreatorPost"`,
    ].sort(),
  );
  expect(drops.indexOf(`DROP TRIGGER "${added}" ON "CreatorPost"`)).toBeLessThan(
    drops.indexOf(`DROP FUNCTION "${added}"()`),
  );
});

it("adds only new objects, changes a row only as drawn, refuses to drop rows, restores empty tables exactly and applies again", async () => {
  const id = crypto.randomUUID().replaceAll("-", "");
  // `full` gets rows that nothing can take out again, so the rollback runs on `empty`.
  const names = [`ruken_slice10a_streams_full_${id}`, `ruken_slice10a_streams_empty_${id}`] as const;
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

    // Everything new is there, no type is, and every older table is as it was but for the one trigger, which the catalog lists as a constraint too.
    await full.query(sql(unit));
    const now = await whole(full);
    expect(now.tables.map(table => table.tablename as string).sort()).toEqual(
      [...before.tables.map(table => table.tablename as string), ...tables].sort(),
    );
    expect(now.types).toEqual(before.types);
    expect(
      now.functions
        .filter(made => !before.functions.includes(made))
        .map(made => /FUNCTION public\."(\w+)"/.exec(made)?.[1])
        .sort(),
    ).toEqual(functions.toSorted());
    expect(now.functions).toEqual(expect.arrayContaining(before.functions));
    const without = (list: unknown[]) => list.filter(one => !JSON.stringify(one).includes(added));
    const older = await fingerprint(full, tables),
      posts = older.find(table => table.tablename === "CreatorPost");
    expect([
      posts.triggers.length - without(posts.triggers).length,
      posts.constraints.length - without(posts.constraints).length,
    ]).toEqual([1, 1]);
    expect(
      older.map(table =>
        table === posts
          ? { ...table, triggers: without(table.triggers), constraints: without(table.constraints) }
          : table,
      ),
    ).toEqual(before.tables);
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
      await expect(tries(full, bad), bad).rejects.toMatchObject({ constraint });
      await tries(full, fine);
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

    // In each state only the drawn changes go in, column by column.
    for (const table of tables)
      expect(Object.keys(others[table]!).sort(), table).toEqual(
        (
          await values(
            full,
            "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1",
            [table],
          )
        ).sort(),
      );
    for (const { name, table, start, along = {}, goes, not = [] } of phases) {
      const same = (one: Change) => goes.some(other => JSON.stringify(other) === JSON.stringify(one));
      for (const change of goes) await tries(full, start + update(table, { ...along, ...change }));
      for (const change of [
        ...Object.entries(others[table]!).map(([column, value]): Change => ({ [column]: value })),
        ...not,
      ].filter(one => !same(one)))
        await expect(
          tries(full, start + update(table, { ...along, ...change })),
          `${table} ${name}: ${JSON.stringify(change)}`,
        ).rejects.toMatchObject(
          table === "ChannelAsk"
            ? { code: "23001" }
            : { constraint: expect.stringMatching(new RegExp(`^${table}_(?:moves|unlinked_check|channel_check)$`)) },
        );
    }

    // What stays can't be deleted. A trip out can, and a channel once no stream names it.
    for (const [start, table] of [
      [live, "LiveStream"],
      [kept + forget, "LiveStream"],
      [takenDown, "StreamsStopped"],
      [takenDown + letOn, "StreamsStopped"],
    ] as const)
      await expect(undone(full, `${start} DELETE FROM "${table}"`)).rejects.toThrow(`${table} rows are never deleted`);
    await expect(undone(full, kept + drop)).rejects.toMatchObject({ constraint: "LiveStream_channelId_fkey" });
    await tries(full, `${row("ChannelAsk")} DELETE FROM "ChannelAsk";`);

    // Two things in the same moment: the second waits for the first, and then sees it.
    const [{ pid }] = (await beside.query<{ pid: number }>("SELECT pg_backend_pid() AS pid")).rows as [{ pid: number }];
    const isHeld = async () =>
      (await admin.query("SELECT 1 FROM pg_stat_activity WHERE pid=$1 AND wait_event_type='Lock'", [pid])).rowCount;
    /** The same rows for somebody else. */
    const of = (who: string, text: string) =>
      text
        .replaceAll("'rosa'", `'${who}'`)
        .replaceAll("'123'", `'${who}'`)
        .replace(/'(c|p|p-2|r)'/g, (_, name: string) => `'${who}-${name}'`);
    const next = post("p-2") + stream({ postId: "'p-2'" }),
      stillOpen = "a stream of it is still open",
      waits = "it keeps its channel until a person has answered";
    const races: [who: string, start: string, first: string, then: string, error: string][] = [
      ["one", ended, unlink, next, "it starts open, for a live post, on a linked channel"],
      ["two", ended, next, unlink, stillOpen],
      ["three", kept, row("CreatorReport"), forget, waits],
      ["four", kept, move(locked) + stop(), forget, waits],
      ["five", takenDown, move(locked), letOn, "the Owner answers first"],
      ["six", kept, relink, forget, "its channel is linked"],
      ["seven", takenDown + letOn + unlink, stop({ at: LATER }), forget, waits],
    ];
    for (const [who, start, first, then, error] of races) {
      await full.query(of(who, start));
      await full.query("BEGIN");
      await full.query(of(who, first));
      const other = beside.query(of(who, then)).then(
        () => "went in",
        (refused: Error) => refused.message,
      );
      for (const until = Date.now() + 5000; !(await isHeld()); await Bun.sleep(5))
        if (Date.now() > until) throw new Error("nothing waits: " + who);
      await full.query("COMMIT");
      expect(await other, who).toContain(error);
    }

    // Rows in each table: nothing empties the ones that stay, the older Worker still writes, and the rollback refuses.
    await full.query(takenDown + row("ChannelAsk"));
    const populated = await whole(full);
    for (const table of ["LiveStream", "StreamsStopped", "CreatorChannel", "CreatorPost"])
      await expect(full.query(`TRUNCATE "${table}" CASCADE`), table).rejects.toThrow("is append-only");
    for (const user of ["older", "rosa"]) await tries(full, olderWrites(user));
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
