// Writes the game Home picks (home-game.ts) into the journeys' database and bucket: live, with a wide clip, three
// pictures and its files.
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { clip, pictures, TEST_EMAIL_DOMAIN } from "../../scripts/seed-preview.ts";
import { previewFile, sampleRepo } from "../../src/features/gamefiles/fake-github.ts";
import { scanFiles } from "../../src/features/gamefiles/scan.ts";
import { ladderFolderOf } from "../../src/features/games/ladders.ts";
import { servedTypeFor } from "../../src/lib/files/content-types.ts";
import type { PrismaClient } from "./generated/prisma/client.ts";
import { HOME_GAME } from "./home-game.ts";

const MAKER = "journey-maker-home";
const START = new Date("2026-12-01T12:00:00Z");
const CLIP = clip(HOME_GAME, "wide", "5eed00000000ab02");
const PICTURES = pictures(HOME_GAME.publicId);
const FILE = previewFile(sampleRepo);

/** Writes the game's rows. A second run finds them and changes only the short name, when Home has a new pick. */
export async function seedHomeGame(db: PrismaClient) {
  const { id, publicId, pullId, slug, name, oneLine, maker } = HOME_GAME;
  await db.user.upsert({
    where: { id: MAKER },
    update: {},
    create: {
      id: MAKER,
      name: maker,
      email: `home-maker@${TEST_EMAIL_DOMAIN}`,
      countryCode: "US",
      adultOn: new Date("2000-01-01"),
      makerPage: { create: { handle: "test-home-maker", name: maker, listed: false } },
    },
  });
  await db.game.upsert({ where: { id }, update: { slug }, create: { id, publicId, slug, name, makerUserId: MAKER } });
  const bytes = FILE.bytes.length;
  await db.gamePull.upsert({
    where: { id: pullId },
    update: {},
    create: {
      id: pullId,
      gameId: id,
      commitSha: "b".padStart(40, "0"),
      fileCount: 1,
      totalBytes: bytes,
      connectHosts: [],
      pulledAt: START,
      createdAt: START,
      files: { create: { path: FILE.path, bytes, contentType: servedTypeFor(FILE.path).contentType } },
      scan: { create: { scannedAt: START, ...scanFiles([FILE], { playsOffline: true, connectHosts: [] }) } },
    },
  });
  for (const { file, ...picture } of PICTURES) {
    await db.gamePicture.upsert({
      where: { key: picture.key },
      update: {},
      create: {
        gameId: id,
        ...picture,
        contentType: "image/jpeg",
        bytes: statSync(file).size,
        width: 800,
        height: 450,
      },
    });
  }
  const { id: clipId, shape, key, file, metadata } = CLIP;
  await db.gameClip.upsert({
    where: { id: clipId },
    update: {},
    create: { id: clipId, gameId: id, shape, key, contentType: "video/mp4", bytes: statSync(file).size, ...metadata },
  });
  await db.game.update({
    where: { id },
    data: {
      state: "live",
      livePullId: pullId,
      oneLine,
      about: oneLine,
      releasedAt: START,
      ageRating: "age_3",
      playsOn: "phone_and_computer",
      repoFullName: sampleRepo,
      madeWith: "custom_web",
      playsOffline: true,
      controls: ["gamepad", "touch", "keyboard_mouse"],
      playerModes: ["alone"],
      languages: ["en"],
      genres: ["jumping"],
      moods: ["cozy"],
      serverAreas: ["anywhere"],
      goodToKnow: ["one_hand"],
      contentAnswers: {
        fighting: "none",
        scary: "none",
        language: "none",
        drugs: "none",
        nudity: "none",
        gambling: "none",
        jokes: "none",
        lootBoxes: "none",
      },
    },
  });
}

/** Puts the game's clip, pictures and files where the app reads them. */
export async function uploadHomeGame(put: (key: string, bytes: Uint8Array, contentType: string) => Promise<unknown>) {
  const send = (key: string, bytes: Uint8Array) => put(key, bytes, servedTypeFor(key).contentType);
  await send(CLIP.key, readFileSync(CLIP.file));
  for (const name of [...CLIP.metadata.ladder.map(size => `${size}.mp4`), "poster.jpg", "facts.json"])
    await send(ladderFolderOf(CLIP.key) + name, readFileSync(join(CLIP.folder, name)));
  for (const { key, file } of PICTURES) await send(key, readFileSync(file));
  await send(`files/${HOME_GAME.publicId}/${HOME_GAME.pullId}/${FILE.path}`, FILE.bytes);
}
