// Slice 10a, section 9.4. Only the guarded preview seed connects to a database or chooses a bucket.
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { isSample } from "../src/features/creators/samples.ts";
import { clipLength } from "../src/features/games/clip-length.ts";
import { fakeEncoder } from "../src/features/games/fake-encoder.ts";
import { ladderSizes } from "../src/features/games/ladders.ts";
import { monthOf, toMonth } from "../src/features/money/calendar.ts";
import { holdCreator } from "../src/features/money/store/holds.ts";
import { lockLedger, monthFor, type LedgerTx } from "../src/features/money/store/ledger.ts";
import type { Prisma, PrismaClient } from "../tests/support/generated/prisma/client.ts";
import { MemoryFileStore } from "../tests/support/memory-file-store.ts";
import { moneyGame, moneyId, seedMoney } from "./seed-money.ts";

const idOf = (name: string) => ("seedcreator" + name.replaceAll("_", "")).padEnd(24, "x");
export const CREATORS = [
  { code: "fern", id: idOf("fern"), adultOn: "2000-01-01" },
  { code: "reed", id: idOf("reed"), adultOn: "2000-01-01" },
  { code: "wren", id: idOf("wren"), adultOn: "2029-10-01" },
] as const;
const [fern, reed, wren] = CREATORS;
const states = ["draft", "making", "waiting", "failed", "sent_back", "shown", "taken_down", "deleted"] as const;
// Draft, waiting and failure fixtures use past dates to stay outside today's countsOf() limits and recent cardsOf() queries.
// Background sweeps on a shared preview may advance them. A rerun preserves those changes.
export const FAN_CLIPS = states.map((state, index) => ({
  id: idOf(state),
  state,
  creatorUserId: state === "draft" ? wren.id : index % 2 ? fern.id : reed.id,
  createdAt: new Date(Date.UTC(2026, 7, 10 + index, 18)),
}));
type Clip = (typeof FAN_CLIPS)[number];
export const CHANNELS = [
  {
    id: idOf("twitch"),
    postId: idOf("twitchstream"),
    place: "twitch",
    name: "reed_ended",
    creatorUserId: reed.id,
    stopped: false,
  },
  {
    id: idOf("kick"),
    postId: idOf("kickstream"),
    place: "kick",
    name: "fern_ended",
    creatorUserId: fern.id,
    stopped: true,
  },
] as const;

// The maker sample runs for 16 seconds. The two catalogue samples are too short for a fan clip.
function sample() {
  const bytes = readFileSync(new URL("../tests/support/maker-clip.mp4", import.meta.url));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (!isSample({ bytes: bytes.length, sha256 })) throw new Error("Unrecognised fan clip sample.");
  const facts = clipLength(bytes);
  if (!facts || facts.durationMs < 15_000 || facts.durationMs > 60_500) throw new Error("Invalid fan clip sample.");
  const { width, height, durationMs } = facts;
  return { bytes, measured: { width, height, durationMs: Math.round(durationMs), sizes: ladderSizes(width, height) } };
}

const encoded = (state: Clip["state"]) => ["waiting", "sent_back", "shown", "taken_down"].includes(state);
const down = (downAt: Date) => ({
  state: "taken_down" as const,
  why: "other_game",
  downById: "seed-staff-lead",
  downAt,
});

async function makeClip(tx: Prisma.TransactionClient, gameId: string, clip: Clip, file: ReturnType<typeof sample>) {
  const { id, state, creatorUserId, createdAt } = clip;
  const where = { id },
    postId = id;
  const after = (minutes: number) => new Date(createdAt.getTime() + minutes * 60_000);
  await tx.creatorPost.create({ data: { id, kind: "clip", creatorUserId, gameId, state: "draft", createdAt } });
  await tx.fanClip.create({ data: { postId, type: "video/mp4", bytes: file.bytes.length } });
  if (state === "deleted") {
    await tx.creatorPost.update({ where, data: { state: "deleted" } });
    return;
  }
  await tx.fanClip.update({
    where: { postId },
    data: {
      uploads: 1,
      round: 1,
      cameAt: after(1),
      says: "One last jump before the lights go out.",
    },
  });
  if (state === "draft") return;

  const sentAt = after(2);
  await tx.fanClipSent.create({ data: { postId, round: 1, at: sentAt } });
  await tx.creatorPost.update({ where, data: { state: "making", sentAt } });
  if (state === "making") return;
  if (state === "failed") {
    await tx.fanClip.update({ where: { postId }, data: { failed: "ours", tries: 3 } });
    await tx.creatorPost.update({ where, data: { state: "failed" } });
    await tx.creatorNotice.create({
      data: {
        id: idOf("failure"),
        userId: creatorUserId,
        postId,
        gameId,
        kind: "failed",
        why: "ours",
        at: after(3),
      },
    });
    return;
  }
  await tx.fanClip.update({ where: { postId }, data: { ...file.measured, encodedAt: after(3) } });
  await tx.creatorPost.update({ where, data: { state: "waiting" } });
  if (state === "waiting") return;
  if (state === "sent_back") {
    await tx.creatorPost.update({ where, data: { state: "sent_back", why: "unsure" } });
    return;
  }
  await tx.creatorPost.update({ where, data: { state: "shown", shownAt: after(4) } });
  if (state === "taken_down") await tx.creatorPost.update({ where, data: down(after(5)) });
}

// The database requires a live start. Close both streams before commit so a reader can never see one live.
async function makeStream(tx: Prisma.TransactionClient, gameId: string, channel: (typeof CHANNELS)[number]) {
  const { id: channelId, postId, place, name, creatorUserId, stopped } = channel;
  const linkedAt = new Date("2026-08-18T12:00:00Z"),
    startedAt = new Date("2026-08-19T14:00:00Z");
  const seenAt = new Date("2026-08-19T14:29:00Z"),
    endedAt = new Date("2026-08-19T14:30:00Z");
  await tx.creatorChannel.create({
    data: {
      id: channelId,
      userId: creatorUserId,
      place,
      placeUserId: "fake-" + name,
      name,
      linkedAt,
    },
  });
  await tx.creatorPost.create({
    data: {
      id: postId,
      kind: "stream",
      creatorUserId,
      gameId,
      state: "live",
      createdAt: startedAt,
      shownAt: startedAt,
    },
  });
  await tx.liveStream.create({ data: { postId, channelId, place, startedAt, seenAt } });
  await tx.creatorPost.update({ where: { id: postId }, data: stopped ? down(endedAt) : { state: "ended" } });
  await tx.liveStream.update({ where: { postId }, data: { endedAt } });
  if (stopped) await tx.streamsStopped.create({ data: { userId: creatorUserId, postId, at: endedAt } });
}

export async function seedCreators(db: PrismaClient, gameId: string, offGameId: string) {
  const file = sample();
  await db.$transaction(
    async tx => {
      // Posts can change state but never disappear. Leave later unlinks, unmarks and changes of switch alone.
      if (await tx.creatorPost.findUnique({ where: { id: idOf("shown") } })) return;
      const at = new Date("2026-08-20T12:00:00Z");
      for (const clip of FAN_CLIPS) await makeClip(tx, gameId, clip, file);
      for (const channel of CHANNELS) await makeStream(tx, gameId, channel);
      await tx.creatorMark.createMany({
        data: (["like", "save", "repost"] as const).map(kind => ({
          userId: reed.id,
          postId: idOf("shown"),
          kind,
          at,
        })),
      });
      await tx.fanClipsOff.createMany({ data: [{ gameId: offGameId, at }], skipDuplicates: true });
      await tx.gamePulse.createMany({ data: [{ gameId, at }], skipDuplicates: true });
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

const studio = moneyId("lantern"),
  partner = moneyId("wilhelmina");
export const CREATOR_MONTH = toMonth("2026-08");
export const POOL_ASKS = { askId: idOf("pool"), openId: idOf("change") };
const holdAt = new Date("2026-11-12T18:00:00Z");
const pool = { studioUserId: studio, percent: 10, clips: 50 };

// Players one and five play Lantern on August 22. Let makeFinal count them through shareCreators
// and deduct their creators' money before it splits the studio's share.
export async function seedCreatorMoney(db: PrismaClient, players: readonly { id: string }[], now: number) {
  const november = monthOf(holdAt.getTime());
  if (november >= monthOf(now)) throw new Error("The creator seed needs November 2026 to be over.");
  const { askId, openId } = POOL_ASKS;
  await db.$transaction(async own => {
    const tx = own as unknown as LedgerTx;
    await lockLedger(tx);
    if ((await tx.ledgerPeriod.count()) || (await tx.poolAsk.count({ where: { id: askId } }))) return;
    const at = new Date("2026-07-25T17:00:00Z");
    await tx.poolAsk.create({
      data: {
        ...pool,
        id: askId,
        askedAt: at,
        answers: {
          create: [studio, partner].map(userId => ({ userId, answer: "yes" as const, answeredAt: at })),
        },
      },
    });
    await tx.poolVersion.create({ data: { ...pool, id: idOf("version"), askId, fromPeriod: CREATOR_MONTH, at } });
    await tx.poolAsk.update({ where: { id: askId }, data: { state: "agreed", endedAt: at } });
    const gameId = moneyGame("lantern");
    await tx.playerBrought.createMany({
      data: [
        { gameId, playerUserId: players[0]!.id, postId: idOf("shown"), at: new Date("2026-08-16T17:00:00Z") },
        { gameId, playerUserId: players[4]!.id, postId: CHANNELS[0].postId, at: new Date("2026-08-19T14:10:00Z") },
      ],
    });
  });

  await seedMoney(db, players);

  // A pool question blocks a change of shares. Ask only after the money seed has made July's split.
  // The question and hold commit together. Keep any later answer or release on a shared preview.
  await db.$transaction(async own => {
    const tx = own as unknown as LedgerTx;
    await lockLedger(tx);
    if (!(await tx.poolAsk.count({ where: { id: askId } })) || (await tx.poolAsk.count({ where: { id: openId } })))
      return;
    if ((await monthFor(tx, november)) !== november) throw new Error("November is closed to the creator hold.");
    // Lantern made $22.48 on this game. Its 10% rounds down to $2.24, split equally.
    const owed = 112;
    const counted = await tx.playerCounted.count({
      where: {
        studioUserId: studio,
        period: CREATOR_MONTH,
        cents: owed,
        OR: [
          { creatorUserId: fern.id, playerUserId: players[0]!.id },
          { creatorUserId: reed.id, playerUserId: players[4]!.id },
        ],
      },
    });
    if (counted !== 2) throw new Error("Expected two equal creator shares from Lantern.");
    const held = await holdCreator(
      tx,
      { creator: reed.id, studio, month: CREATOR_MONTH, people: [players[4]!.id], says: "plays", owed },
      "seed-staff-money",
      holdAt,
    );
    if (typeof held === "string" || held.cents !== owed) throw new Error("Expected to hold Reed's $1.12 from Lantern.");
    // Keep openId in November with the hold. If /jobs/sweep-commands runs, forgetAsks() closes it. A rerun preserves that change.
    await tx.poolAsk.create({
      data: {
        ...pool,
        id: openId,
        clips: 70,
        askedAt: holdAt,
        answers: {
          create: [{ userId: studio, answer: "yes", answeredAt: holdAt }, { userId: partner }],
        },
      },
    });
  });
}

// A shared preview may have moved on. Never restore a deleted or locked file, or write over a replacement.
export async function unchangedClips(db: PrismaClient) {
  const rows = await db.fanClip.findMany({
    where: { postId: { in: FAN_CLIPS.map(clip => clip.id) }, round: 1, cameAt: { not: null } },
    select: { postId: true, post: { select: { state: true } } },
  });
  return FAN_CLIPS.filter(clip => rows.some(row => row.postId === clip.id && row.post.state === clip.state));
}

/** Use the same encoder as a preview upload, including the still and sound only for the clip awaiting a look. */
export async function uploadCreatorSamples(put: (key: string, file: string) => Promise<void>, clips = FAN_CLIPS) {
  const { bytes } = sample();
  const files = new MemoryFileStore();
  const encoder = fakeEncoder(files, {
    async updateGameClip() {
      throw new Error("Expected a fan clip.");
    },
  });
  for (const { id, state } of clips) {
    if (state === "deleted") continue;
    const key = `fan/${id}/1/original.mp4`;
    await files.put(key, bytes);
    if (encoded(state)) await encoder.stream(key, state === "waiting");
  }
  const dir = mkdtempSync(join(tmpdir(), "ruken-fan-"));
  try {
    for (const key of files.keys()) {
      const file = join(dir, basename(key));
      const stored = await files.get(key);
      if (!stored) throw new Error("Missing fan clip sample.");
      writeFileSync(file, new Uint8Array(await new Response(stored.body).arrayBuffer()));
      await put(key, file);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
