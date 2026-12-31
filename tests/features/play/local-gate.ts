// Wrangler runs under Node. Give this test its own local bucket and an available port.
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getPlatformProxy } from "wrangler";
import { GAMES, uploadSamples } from "../../../scripts/seed-preview.ts";
import { previewFile, sampleRepo } from "../../../src/features/gamefiles/fake-github.ts";
import { makePass, newPassId } from "../../../src/features/play/pass.ts";
import type { R2Bucket } from "../../../src/lib/files/r2-store.ts";
import { APP_ORIGIN, LOCAL_PASS_SECRET, startGamesGate } from "../../support/games-gate.ts";

const state = mkdtempSync(join(tmpdir(), "ruken-gate-"));
try {
  const game = GAMES[0];
  const bucket = {
    configPath: "cloudflare/games/wrangler.jsonc",
    persist: { path: join(state, "v3") },
    remoteBindings: false,
  };
  const proxy = await getPlatformProxy<{ GAME_FILES: R2Bucket }>(bucket);
  try {
    await uploadSamples(async (_, key, file) => {
      if (key === `files/${game.publicId}/${game.pullId}/index.html`)
        await proxy.env.GAME_FILES.put(key, readFileSync(file));
    });
  } finally {
    await proxy.dispose();
  }
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const address = probe.address();
  probe.close();
  assert(address && typeof address !== "string");
  const gate = await startGamesGate(address.port, state);
  try {
    const origin = `http://localhost:${gate.port}`;
    assert.notEqual(origin, APP_ORIGIN);
    const claims = {
      id: newPassId(),
      game: game.publicId,
      pull: game.pullId,
      connect: ["scores.example.org"],
      expiresAtMs: Date.now() + 60_000,
    };
    const path = (pass: string) => `${origin}/g-${game.publicId}/${pass}/`;
    const url = path(makePass(claims, LOCAL_PASS_SECRET));
    const response = await fetch(url, { headers: { cookie: "irrelevant=yes" } });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.equal(html, new TextDecoder().decode(previewFile(sampleRepo).bytes));
    const headers = response.headers;
    assert.equal(
      headers.get("content-security-policy"),
      `default-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data: https://ruken.io/kit.js ${APP_ORIGIN}/kit.js https://scores.example.org wss://scores.example.org; connect-src 'self' blob: data: https://scores.example.org wss://scores.example.org; frame-src 'self' blob: data:; object-src 'none'; base-uri 'self'; form-action 'none'; sandbox allow-scripts allow-same-origin allow-pointer-lock; frame-ancestors ${APP_ORIGIN}`,
    );
    assert.equal(
      headers.get("permissions-policy"),
      "gamepad=(self), fullscreen=(self), autoplay=(self), clipboard-write=(self), web-share=(self), camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    );
    assert.equal(headers.get("cross-origin-resource-policy"), "same-origin");
    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.equal(headers.get("referrer-policy"), "no-referrer");
    assert.equal(headers.get("x-robots-tag"), "noindex");
    assert.equal(headers.get("set-cookie"), null);
    assert.match(headers.get("cache-control") ?? "", /^private, no-cache$/);
    const range = await fetch(url, { headers: { range: "bytes=0-8" } });
    assert.equal(range.status, 206);
    assert.equal(await range.text(), html.slice(0, 9));
    assert.equal((await fetch(url, { headers: { range: "bytes=999999-" } })).status, 416);
    assert.equal((await fetch(url, { headers: { "if-none-match": headers.get("etag")! } })).status, 304);
    assert.equal((await fetch(url, { headers: { "sec-fetch-dest": "document" } })).status, 403);
    assert.equal((await fetch(url, { headers: { "service-worker": "script" } })).status, 403);
    for (const [mark, status] of [
      [true, 410],
      [false, 200],
    ] as const) {
      const local = await getPlatformProxy<{ GAME_FILES: R2Bucket }>(bucket);
      if (mark) await local.env.GAME_FILES.put(`off/${game.publicId}`, new Uint8Array([1]));
      else await local.env.GAME_FILES.delete(`off/${game.publicId}`);
      await local.dispose();
      assert.equal((await fetch(url)).status, status);
    }
    for (const pass of [
      makePass(claims, "wrong"),
      makePass({ ...claims, expiresAtMs: 0 }, LOCAL_PASS_SECRET),
      makePass({ ...claims, game: GAMES[1].publicId }, LOCAL_PASS_SECRET),
    ])
      assert.equal((await fetch(path(pass))).status, 403);
  } finally {
    await gate.stop();
  }
} finally {
  rmSync(state, { recursive: true, force: true });
}
