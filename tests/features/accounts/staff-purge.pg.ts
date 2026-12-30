import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import pg from "pg";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import type { PrismaClient } from "../../../src/lib/server/db.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase } from "./database.ts";

const at = new Date("2026-12-01T12:00:00Z");
const later = new Date("2027-12-01T12:00:00Z");
const personal = [
  "StaffMember",
  "StaffTick",
  "StaffCodeApp",
  "StaffSession",
  "AccountStrike",
  "AccountHold",
  "PageTakedown",
  "MediaCheck",
  "Appeal",
  "ModerationNotice",
  "StaffAway",
  "StaffPractice",
  "AiLook",
  "AiFlag",
];
const kept = ["BannedPhone", "StaffRecord", "AiCall", "StaffNote", "StaffAsk", "StaffLookOver"];
const objectKeys = (id: string) => [
  `photos/${id}-held.jpg`,
  `pages/banners/${id}-checking.jpg`,
  `photos/${id}-refused.jpg`,
];

/** A row in every table that has a foreign key to the person. */
async function personalRows(prisma: PrismaClient, userId: string) {
  await prisma.staffMember.create({
    data: { userId, job: "checker", addedAt: at, addedById: "lead", endedAt: at, endedWhy: "Moved" },
  });
  await prisma.staffTick.create({ data: { userId, room: "help", givenById: "lead", givenAt: at } });
  await prisma.staffCodeApp.create({
    data: { userId, sealed: new Uint8Array(36), iv: new Uint8Array(12), madeAt: at },
  });
  await prisma.staffSession.create({
    data: {
      userId,
      memberSessionId: "gone",
      tokenHash: `hash-${userId}`,
      madeAt: at,
      seenAt: at,
      expiresAt: later,
      endedAt: at,
    },
  });
  const strike = await prisma.accountStrike.create({
    data: { userId, reason: "scam", givenById: "lead", givenAt: at, fadesAt: later },
  });
  await prisma.accountHold.create({
    data: {
      userId,
      kind: "days",
      reason: "scam",
      fromAt: at,
      until: later,
      strikeId: strike.id,
      madeById: "lead",
    },
  });
  await prisma.pageTakedown.create({ data: { pageUserId: userId, reason: "scam", byId: "lead", at } });
  const [held, checking, refused] = objectKeys(userId) as [string, string, string];
  await prisma.mediaCheck.createMany({
    data: [
      { ownerId: userId, kind: "photo", key: held, state: "held", at },
      { ownerId: userId, kind: "banner", key: checking, state: "checking", at },
      { ownerId: userId, kind: "photo", key: refused, state: "refused", at },
      { ownerId: userId, kind: "link", key: `link-${userId}`, state: "held", at },
    ],
  });
  await prisma.appeal.create({
    data: { userId, subjectKind: "strike", subjectId: strike.id, words: "Please look", askedAt: at },
  });
  await prisma.moderationNotice.create({ data: { userId, kind: "strike", reason: "scam", at } });
  await prisma.staffAway.create({
    data: { userId, fromAt: at, until: later, coverId: userId === "member" ? "other" : "member" },
  });
  await prisma.staffPractice.create({ data: { userId, caseRef: "one", call: "let_in", teamCall: "let_in", at } });
  const look = { kind: "name", thingId: userId, personId: userId, said: "f".repeat(64), at };
  await prisma.aiLook.create({ data: { ...look, state: "done", dueAt: at, doneAt: at, scores: { hateful: 96 } } });
  await prisma.aiFlag.create({
    data: { ...look, reason: "hateful", wouldHide: true, hid: true, kept: "The name we hid" },
  });
}

/** The rows that name the person by id only, as the one who acted and as the one it was about. */
async function lastingRows(prisma: PrismaClient, userId: string) {
  const about = { subjectKind: "account", subjectId: userId };
  await prisma.bannedPhone.create({ data: { phoneHash: "a".repeat(64), at } });
  await prisma.staffRecord.create({
    data: { id: "about", at, actor: "person", actorId: "lead", action: "account.strike", room: "safety", ...about },
  });
  await prisma.staffRecord.create({
    data: { id: "acted", at, actor: "person", actorId: userId, job: "checker", action: "sign_in", room: "desk" },
  });
  await prisma.aiCall.create({
    data: { at, port: "decisions", adapter: "fake", purpose: "sort", askedById: userId, ...about },
  });
  await prisma.staffNote.create({ data: { words: "Watch this one", byId: userId, at, ...about } });
  await prisma.staffAsk.create({ data: { kind: "ban", why: "Fraud", askedById: userId, askedAt: at, ...about } });
  await prisma.staffLookOver.create({ data: { recordId: "acted", byId: userId, agreed: true, at } });
}

it("purges a person's staff and moderation rows, and keeps the ban, the record and everyone else's rows", async () => {
  const { prisma, url, stop } = await startTestDatabase();
  const db = new pg.Client({ connectionString: url });
  const clock = new TestClock(at.toISOString());
  const files = new MemoryFileStore();
  const deps = {
    prisma,
    clock,
    files,
    secret: "test-secret-that-is-long-enough",
    money: leavers(false, clock, prisma),
  };
  const all = async (table: string) =>
    (await db.query(`SELECT to_jsonb(t) AS row FROM "${table}" t ORDER BY to_jsonb(t)::text`)).rows.map(r => r.row);
  try {
    await db.connect();
    await prisma.user.createMany({
      data: ["member", "other"].map((id, n) => ({
        id,
        name: `Name of ${id}`,
        email: id + "@test.ruken.invalid",
        phoneNumber: `+1312555010${n}`,
      })),
    });
    for (const id of ["member", "other"]) {
      await personalRows(prisma, id);
      for (const key of [...objectKeys(id), `link-${id}`]) await files.put(key, new Uint8Array([1]));
    }
    await lastingRows(prisma, "member");

    // Every column in the database with a foreign key to User, so a table added later is held to this too.
    const naming = (
      await db.query(`SELECT c.conrelid::regclass::text AS table, quote_ident(a.attname) AS column
      FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
      WHERE c.contype = 'f' AND c.confrelid = '"User"'::regclass`)
    ).rows as { table: string; column: string }[];
    const tablesNaming = async (id: string) => {
      const found = new Set<string>();
      for (const { table, column } of naming)
        if ((await db.query(`SELECT FROM ${table} WHERE ${column} = $1`, [id])).rowCount)
          found.add(table.replaceAll('"', ""));
      return [...found].sort();
    };
    expect(await tablesNaming("member")).toEqual([...personal].sort());

    const rowsOf = async (tables: string[], mine: (row: Record<string, unknown>) => boolean) => {
      const found: Record<string, unknown[]> = {};
      for (const table of tables) found[table] = (await all(table)).filter(mine);
      return found;
    };
    const others = () =>
      rowsOf(personal, row => [row.userId, row.ownerId, row.pageUserId, row.personId].includes("other"));
    const lasting = () => rowsOf(kept, () => true);
    const othersBefore = await others();
    const lastingBefore = await lasting();
    for (const rows of [...Object.values(othersBefore), ...Object.values(lastingBefore)]) expect(rows).not.toEqual([]);

    const deleted: string[] = [];
    const remove = files.delete.bind(files);
    files.delete = async key => {
      expect(await prisma.mediaCheck.count({ where: { ownerId: "member" } })).toBe(4);
      deleted.push(key);
      await remove(key);
    };
    await requestDeletion(deps, "member");
    clock.advance(15 * 86400000);
    expect(await purgeDueAccounts(deps)).toBe(1);

    expect(deleted.sort()).toEqual(objectKeys("member").sort());
    for (const key of objectKeys("member")) expect(await files.head(key)).toBeNull();
    for (const key of ["link-member", "link-other", ...objectKeys("other")])
      expect(await files.head(key)).not.toBeNull();
    // The request itself is kept: it is how a finished deletion is known.
    expect(await tablesNaming("member")).toEqual(["DeletionRequest"]);
    expect(await others()).toEqual(othersBefore);
    expect(await lasting()).toEqual(lastingBefore);
    expect(JSON.stringify(lastingBefore)).toContain('"member"');
    for (const detail of ["Name of member", "member@test.ruken.invalid", "+13125550100"])
      expect(JSON.stringify(await lasting())).not.toContain(detail);
  } finally {
    await db.end();
    await stop();
  }
}, 60_000);

/** Two people with every row and file, and the first one's 14 days over. */
async function dueMember() {
  const { prisma, stop } = await startTestDatabase();
  const clock = new TestClock(at.toISOString());
  const files = new MemoryFileStore();
  const deps = {
    prisma,
    clock,
    files,
    secret: "test-secret-that-is-long-enough",
    money: leavers(false, clock, prisma),
  };
  try {
    await prisma.user.createMany({
      data: ["member", "other"].map(id => ({ id, name: id, email: id + "@test.ruken.invalid" })),
    });
    for (const id of ["member", "other"]) {
      await personalRows(prisma, id);
      for (const key of objectKeys(id)) await files.put(key, new Uint8Array([1]));
    }
    await requestDeletion(deps, "member");
    clock.advance(15 * 86400000);
  } catch (error) {
    await stop();
    throw error;
  }
  const counts = async (id: string) => [
    await prisma.staffMember.count({ where: { userId: id } }),
    await prisma.staffTick.count({ where: { userId: id } }),
    await prisma.staffCodeApp.count({ where: { userId: id } }),
    await prisma.staffSession.count({ where: { userId: id } }),
    await prisma.accountStrike.count({ where: { userId: id } }),
    await prisma.accountHold.count({ where: { userId: id } }),
    await prisma.pageTakedown.count({ where: { pageUserId: id } }),
    await prisma.mediaCheck.count({ where: { ownerId: id } }),
    await prisma.appeal.count({ where: { userId: id } }),
    await prisma.moderationNotice.count({ where: { userId: id } }),
    await prisma.staffAway.count({ where: { userId: id } }),
    await prisma.staffPractice.count({ where: { userId: id } }),
    await prisma.aiLook.count({ where: { personId: id } }),
    await prisma.aiFlag.count({ where: { personId: id } }),
  ];
  const left = async (id: string) =>
    (await Promise.all(objectKeys(id).map(key => files.head(key)))).filter(Boolean).length;
  return { prisma, files, deps, counts, left, stop };
}
const everyRow = [1, 1, 1, 1, 1, 1, 1, 4, 1, 1, 1, 1, 1, 1];

it("keeps every row when a file delete fails, and the next run finishes", async () => {
  const { prisma, files, deps, counts, left, stop } = await dueMember();
  try {
    const remove = files.delete.bind(files);
    let calls = 0;
    files.delete = async key => {
      if (++calls === 2) throw new Error("the bucket is down");
      await remove(key);
    };
    await expect(purgeDueAccounts(deps)).rejects.toThrow("1 account(s) could not be deleted; 0 were.");
    expect(calls).toBe(2);
    expect(await left("member")).toBe(2);
    expect(await counts("member")).toEqual(everyRow);
    expect(await prisma.deletionRequest.count({ where: { userId: "member", purgedAt: null } })).toBe(1);

    expect(await purgeDueAccounts(deps)).toBe(1);
    expect(await left("member")).toBe(0);
    expect(await counts("member")).toEqual(everyRow.map(() => 0));
    expect(await counts("other")).toEqual(everyRow);
    expect(await left("other")).toBe(3);
  } finally {
    await stop();
  }
}, 60_000);

it("lets one of two runs at once finish the account", async () => {
  const { prisma, files, deps, counts, left, stop } = await dueMember();
  try {
    // Neither run goes on until both have read the same keys.
    const remove = files.delete.bind(files);
    const both = Promise.withResolvers<undefined>();
    let calls = 0;
    files.delete = async key => {
      if (++calls === 2) both.resolve(undefined);
      await both.promise;
      await remove(key);
    };
    const finished = await Promise.all([purgeDueAccounts(deps), purgeDueAccounts(deps)]);
    expect(finished.sort()).toEqual([0, 1]);
    expect(calls).toBe(6);
    expect(await left("member")).toBe(0);
    expect(await counts("member")).toEqual(everyRow.map(() => 0));
    expect(await counts("other")).toEqual(everyRow);
    expect(await left("other")).toBe(3);
    expect(await prisma.user.findUniqueOrThrow({ where: { id: "member" } })).toMatchObject({ status: "deleted" });
  } finally {
    await stop();
  }
}, 60_000);

it("clears what an older version left of accounts it deleted, by the step in rollback.md, and nothing of anyone else", async () => {
  const { prisma, stop } = await dueMember();
  try {
    const step = readFileSync("docs/superpowers/rollback.md", "utf8").match(
      /#### Accounts deleted while an older version ran[^#]*?```sql\n([^`]+)```/,
    )![1]!;
    const left = async () => [
      (await prisma.aiFlag.findMany()).map(({ personId }) => personId).sort(),
      (await prisma.aiLook.findMany()).map(({ personId }) => personId).sort(),
    ];
    const everyone = await left();
    expect(everyone[0]).toContain("member");
    const run = async () => {
      for (const statement of step.split(";").filter(text => text.trim())) await prisma.$executeRawUnsafe(statement);
    };
    await run();
    expect(await left()).toEqual(everyone);
    await prisma.user.update({ where: { id: "member" }, data: { status: "deleted" } });
    await run();
    await run();
    expect(await left()).toEqual(everyone.map(ids => ids.filter(id => id !== "member")));
  } finally {
    await stop();
  }
}, 60_000);
