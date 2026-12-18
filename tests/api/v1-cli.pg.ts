import { beforeAll, afterAll, it, expect } from "bun:test";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { RequestHandler } from "@sveltejs/kit";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import { accountsOf, COMPUTER_WORDS } from "../../src/features/accounts/accounts.ts";
import { sha256 } from "../../src/features/accounts/computer-keys.ts";
import { POST as start } from "../../src/routes/api/v1/sign-in/start/+server.ts";
import { POST as finish } from "../../src/routes/api/v1/sign-in/finish/+server.ts";
import { GET as me } from "../../src/routes/api/v1/me/+server.ts";
import { DELETE as signOut } from "../../src/routes/api/v1/me/key/+server.ts";

let db: TestDatabase;
let userId: string;
const root = {
  auth: { production: false, secret: "test-secret", baseURL: "http://localhost" },
  placeOf: () => ({ city: null, country: null }),
} as unknown as App.Locals["root"];
const routes: Record<string, RequestHandler> = {
  "POST /api/v1/sign-in/start": start, "POST /api/v1/sign-in/finish": finish,
  "GET /api/v1/me": me, "DELETE /api/v1/me/key": signOut,
};

beforeAll(async () => {
  db = await startTestDatabase();
  const user = await db.prisma.user.create({ data: {
    name: "Player", phoneNumber: "+13125550112", email: "player@test.ruken.invalid",
    makerPage: { create: { name: "Player", handle: "player.one", listed: false } },
  } });
  userId = user.id;
});
afterAll(async () => { await db?.stop(); });

async function dispatch(request: Request) {
  const url = new URL(request.url);
  const handler = routes[request.method + " " + url.pathname];
  if (!handler) return new Response(null, { status: 404 });
  const event = { request, url, locals: { root }, getClientAddress: () => "127.0.0.1" } as never;
  return databasePerRequest(() => db.prisma, () => {})({ event, resolve: async () => handler(event) });
}

it("runs the pinned CLI against the account endpoints, with a real Yes and a one-use key", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ruken-cli-"));
  const file = join(dir, "key");
  const service = accountsOf(root, db.prisma);
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: dispatch });
  const origin = "http://localhost:" + server.port;
  async function cli(command: string) {
    const child = Bun.spawn(["node", "packages/ruken/bin.js", command], {
      env: { PATH: process.env.PATH, RUKEN_URL: origin, RUKEN_NO_BROWSER: "1", RUKEN_KEY_FILE: file, RUKEN_POLL_MS: "100" },
      stdout: "pipe", stderr: "pipe", timeout: 12000,
    });
    let out = "";
    let approved = false;
    try {
      for await (const chunk of child.stdout) {
        out += new TextDecoder().decode(chunk);
        const code = /[A-Z]{4}-[A-Z]{4}/.exec(out)?.[0];
        if (code && !approved) {
          expect((await service.lookAtSignIn(code, "127.0.0.1")).found).toBe(true);
          expect(await service.answerSignIn({ code, userId, yes: true })).toBe("yes");
          approved = true;
        }
      }
      expect(await child.exited).toBe(0);
      return out;
    } finally {
      if (child.exitCode === null) child.kill();
    }
  }
  try {
    expect(await cli("sign-in")).toContain("Signed in as @player.one. You can close the browser.");
    const key = readFileSync(file, "utf8").trim();
    expect(key).toMatch(/^rk_[a-z2-7]{52}$/);
    expect(await db.prisma.computerKey.count({ where: { userId, keyHash: sha256(key) } })).toBe(1);
    expect(await cli("whoami")).toContain("You're signed in as @player.one.");
    expect(await cli("sign-out")).toContain("Signed out. This computer can't use your Ruken any more.");
    expect(existsSync(file)).toBe(false);
    const response = await dispatch(new Request(origin + "/api/v1/me", { headers: { authorization: "Bearer " + key } }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ problem: COMPUTER_WORDS.signInAgain });
  } finally {
    await server.stop(true);
    rmSync(dir, { recursive: true, force: true });
  }
}, 20000);

it("pins start, pending, slow, declined, incorrect and expired answers", async () => {
  const service = accountsOf(root, db.prisma);
  const post = (path: string, body: unknown) => dispatch(new Request("http://localhost/api/v1/sign-in/" + path,
    { method: "POST", body: JSON.stringify(body) }));
  for (const scenario of ["waiting", "no", "wrong", "expired"]) {
    const started = await post("start", {});
    expect(started.status).toBe(200);
    const input = await started.json();
    expect(input.link).toBe("http://localhost/me/link?code=" + input.code);
    expect(input.secondsLeft).toBeGreaterThan(598);
    expect(input.wait).toBe(COMPUTER_WORDS.slowDown);
    if (scenario === "no") await service.answerSignIn({ code: input.code, userId, yes: false });
    if (scenario === "wrong") input.deviceSecret = "incorrect";
    if (scenario === "expired") await db.prisma.computerSignIn.update({ where: { code: input.code }, data: { expiresAt: new Date(0) } });
    const result = await post("finish", input);
    if (scenario === "waiting") {
      expect(result.status).toBe(202);
      expect(await result.json()).toEqual({ waiting: true });
      const again = await post("finish", input);
      expect(again.status).toBe(429);
      expect(await again.json()).toEqual({ problem: COMPUTER_WORDS.slowDown });
    } else {
      expect(result.status).toBe(scenario === "no" ? 403 : 404);
      expect(await result.json()).toEqual({ problem: scenario === "no" ? COMPUTER_WORDS.pressedNo :
        scenario === "expired" ? COMPUTER_WORDS.codeRanOut : COMPUTER_WORDS.wrongCode });
    }
  }
});
