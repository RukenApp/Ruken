import { it, expect } from "bun:test";
import { safeNext, validHandle, suggestHandles, COUNTRIES } from "../../../src/features/accounts/accounts.browser.ts";
import { POST as auth } from "../../../src/routes/api/auth/[...path]/+server.ts";
import { accountsOf } from "../../../src/features/accounts/accounts.ts";
import { purgeDueAccounts, purgePreviewAccounts } from "../../../src/features/accounts/deletion.ts";
import { DELETE as cancelAsk } from "../../../src/routes/api/accounts/parent-ask/+server.ts";
import { POST as purge } from "../../../src/routes/jobs/purge-accounts/+server.ts";
import { GET as texts } from "../../../src/routes/api/test-sink/texts/+server.ts";
import { GET as fake, POST as complete } from "../../../src/routes/api/accounts/age-check/fake/+server.ts";
import { createFakeTexter } from "../../../src/lib/server/text.ts";

it("allows relative destinations only and avoids returning into auth", () => {
  for (const path of ["//bad.test", "/\\bad", "/sign-up?x", "https://bad.test", "/%2fsomewhere", "/a/../sign-in", "/sign-out/", "/forgot-password", "/api/auth/sign-out"])
    expect(safeNext(path)).toBe("/feed");
  expect(safeNext("/play/test-orbit-hop")).toBe("/play/test-orbit-hop");
});

it("reserves complete address segments and suggests three available addresses", async () => {
  for (const handle of ["a.b-c", "player-one", "abc", "a".repeat(30)]) expect(validHandle(handle)).toBe(true);
  for (const handle of ["ab", "a..b", "a.-b", "a".repeat(31), ".aa", "Abc", "abc-"]) expect(validHandle(handle)).toBe(false);
  expect(await suggestHandles("one.two", async name => name !== "one.two1")).toEqual(["one.two2", "one.two3", "one.two4"]);
  expect(COUNTRIES.length).toBeGreaterThanOrEqual(249);
});

it("refuses direct phone verification, invalid job credentials and all production test endpoints", async () => {
  const url = new URL("https://example.test/api/auth/phone-number/verify");
  const event = { url, locals: { root: { auth: { production: true } } } } as never;
  for (const handler of [auth, texts, fake, complete]) expect((await handler(event)).status).toBe(404);
  for (const secret of [undefined, "", "expected"]) {
    for (const authorization of ["", "Bearer wrong", "expected"]) {
      const request = new Request(url, { headers: { authorization } });
      expect((await purge({ request, locals: { root: { jobs: { secret } } } } as never)).status).toBe(404);
    }
  }
});

it("fails closed before purging when the auth secret is missing", async () => {
  const root = { auth: { production: true, secret: "" }, jobs: { secret: "expected" } };
  const accounts = accountsOf(root as never);
  expect(() => accounts.purge()).toThrow("Authentication unavailable");
  for (const run of [purgeDueAccounts, purgePreviewAccounts]) {
    await expect(run({ secret: "" } as never)).rejects.toThrow("Authentication unavailable");
  }
  const request = new Request("https://example.test/jobs/purge-accounts", {
    method: "POST", headers: { authorization: "Bearer expected" },
  });
  expect((await purge({ request, locals: { root } } as never)).status).toBe(503);
});

it("rejects cross-origin cancellation of a signed-in viewer's parent request", async () => {
  const url = new URL("https://example.test/api/accounts/parent-ask");
  const request = new Request(url, { method: "DELETE", headers: { origin: "https://other.test" } });
  const locals = { viewer: { userId: "teen" } };
  expect((await cancelAsk({ request, locals, url } as never)).status).toBe(403);
});

it("the US Minor Outlying Islands use the +1 dialing code", () => {
  expect(COUNTRIES.find(country => country.code === "UM")?.dialing).toBe("+1");
});

it("the preview sink never keeps real numbers", async () => {
  const texter = createFakeTexter();
  expect((await texter.sendCode("+13125550200", "123456")).sent).toBe(false);
  expect(texter.last("+13125550200")).toBeNull();
});
