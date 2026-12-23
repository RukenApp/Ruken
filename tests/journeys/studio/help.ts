import type { Page, TestInfo } from "@playwright/test";
import { member } from "../inbox/member.ts";

export async function question(page: Page, info: TestInfo, reader?: Page, areas = reader ? ["865", "866"] : ["864"]) {
  const maker = await member(page, info, areas[0]!);
  const player = reader ? await member(reader, info, areas[1]!) : null;
  const { db, userId: makerUserId } = maker;
  const userId = player?.userId ?? "seed-member-two";
  const publicId = Array.from(crypto.getRandomValues(new Uint8Array(10)), n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32]).join("");
  const slug = "help-" + publicId;
  const { id: gameId } = await db.game.create({ data: { makerUserId, slug, publicId, name: "Moon Jump",
    oneLine: "Jump to the stars.", repoFullName: "preview-maker/game", ageRating: "age_3", playsOn: "phone_and_computer" } });
  const pull = await db.gamePull.create({ data: { id: crypto.randomUUID(), gameId, commitSha: "a".repeat(40),
    fileCount: 1, totalBytes: 10n, connectHosts: [], pulledAt: new Date() } });
  const madeAt = new Date(Date.now() - 60_000);
  await db.game.update({ where: { id: gameId }, data: { state: "live", livePullId: pull.id, releasedAt: madeAt } });
  await db.makerPage.create({ data: { userId: makerUserId, handle: slug, name: "Moon Studio" } });
  const base = { gameId, userId, madeAt, lastAt: madeAt, topic: "save" as const };
  const thread = await db.helpThread.create({ data: { ...base, state: "open",
    messages: { create: { madeAt, userId, fromMaker: false, words: "My last level is missing." } } } });
  return { db, base, thread, player, async finish() {
    await db.helpThread.deleteMany({ where: { gameId } });
    await db.game.update({ where: { id: gameId }, data: { state: "thrown_away", livePullId: null, makerUserId: "ruken-custodian" } });
    await player?.finish();
    await maker.finish();
  } };
}
