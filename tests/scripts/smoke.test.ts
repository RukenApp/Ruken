import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { runSmoke } from "../../scripts/smoke.ts";
import { hiddenNow, type Hidden } from "../../src/lib/hidden.ts";
import { postsOf } from "../../src/features/pages/company/posts.ts";
import { articlesOf, topicsOf } from "../../src/features/pages/help/articles.ts";
import { words as help } from "../../src/lib/words/help/en.ts";
import { words as pages } from "../../src/lib/words/public/en.ts";
import { words } from "../../src/lib/words/en.ts";

const publicSite = "https://ruken.io";
const worker = "https://example.workers.dev";
const local = "http://localhost:4173";

function responses(origin: string, also?: string) {
  const live = origin === publicSite;
  const hides = hiddenNow(live),
    off = (what: Hidden) => hides.has(what);
  const answers = new Map<string, Response>();
  function redirect(from: string, location: string) {
    answers.set(from, new Response(null, { status: 308, headers: { location } }));
  }
  answers.set(origin + "/health", Response.json({ ok: true, db: "ok" }));
  const headers = new Headers({ "cache-control": "private, no-store" });
  if (!live) headers.set("x-robots-tag", "noindex");
  answers.set(origin + "/", new Response(pages.home.title, { headers }));
  for (const path of [
    "/feed",
    "/about",
    "/how-we-choose",
    "/for-makers",
    ...(off("store") ? [] : ["/how-makers-are-paid"]),
    "/press",
    "/news",
    ...postsOf(off).map(id => "/news/" + id),
    "/terms",
    "/privacy",
    "/cookies",
    "/legal/maker-agreement",
    "/help",
    ...articlesOf(off).map(id => "/help/" + id),
    ...topicsOf(off).map(id => "/help/topic/" + id),
  ]) {
    answers.set(origin + path, new Response("ok"));
  }
  answers.set(origin + "/robots.txt", new Response(live ? "Sitemap: https://ruken.io/sitemap.xml" : "Disallow: /"));
  answers.set(origin + "/sitemap.xml", new Response("<loc>https://ruken.io/</loc>"));
  redirect(origin + "/me/computers", "/settings/devices");
  redirect(origin + "/followed", "/feed/followed");
  redirect(origin + "/your-turn", "/feed/your-turn");
  answers.set(origin + "/help/not-a-page", new Response(help.moved, { status: 404 }));
  answers.set(origin + "/no-such-place", new Response(words.notFound.line, { status: 404 }));
  answers.set(origin + "/api/v1/games", Response.json({ problem: "Sign in" }, { status: 401 }));
  if (also) {
    redirect(also + "/", publicSite + "/");
    answers.set(also + "/health", new Response("ok"));
    redirect(also + "/healthz", "/health");
  }
  return answers;
}

test("both origins are validated before sending any request", async () => {
  let calls = 0;
  const fetch = async () => {
    calls++;
    return new Response();
  };
  for (const invalid of [
    "http://example.com",
    "https://user:pass@example.com",
    "https://user@example.com",
    "invalid",
    "file:///tmp",
    "https://example.com/path",
    "https://example.com?query",
    "http://localhost.example.com",
  ]) {
    await expect(runSmoke({ origin: invalid, fetch })).rejects.toThrow("origin");
    await expect(runSmoke({ origin: publicSite, also: invalid, fetch })).rejects.toThrow("origin");
  }
  expect(calls).toBe(0);
});

for (const origin of [publicSite, local, worker, "http://127.0.0.1", "http://[::1]:4173"]) {
  test("checks every address without credentials or redirect following on " + origin, async () => {
    const also = origin === publicSite ? worker : undefined;
    const answers = responses(origin, also);
    const calls: RequestInit[] = [];
    const lines: string[] = [];
    const failures = await runSmoke({
      origin,
      also,
      log: line => lines.push(line),
      fetch: async (url, init) => {
        calls.push(init);
        const answer = answers.get(url);
        answers.delete(url);
        return answer ?? new Response(null, { status: 500 });
      },
    });
    expect(failures).toEqual([]);
    expect(answers.size).toBe(0);
    expect(lines).toHaveLength(calls.length);
    for (const line of lines) expect(line).toMatch(/^PASS [^\n]+$/);
    for (const call of calls) {
      expect(["GET", "HEAD"]).toContain(call.method ?? "");
      expect(call.redirect).toBe("manual");
      expect(call.credentials).toBe("omit");
      const headers = new Headers(call.headers);
      expect(headers.has("authorization")).toBe(false);
      expect(headers.has("cookie")).toBe(false);
    }
  });
}

test("reports each bad response and continues through the second host", async () => {
  const answers = responses(publicSite, worker);
  answers.set(publicSite + "/health", Response.json({ ok: true, db: "failed" }));
  answers.set(publicSite + "/", new Response(pages.home.title));
  answers.set(publicSite + "/feed", new Response("Back soon", { status: 503 }));
  answers.set(publicSite + "/robots.txt", new Response("Disallow: /"));
  answers.set(
    publicSite + "/sitemap.xml",
    new Response("<loc>https://ruken.io/</loc><loc>https://ruken.io.example/</loc>"),
  );
  answers.set(publicSite + "/no-such-place", new Response("Worker error", { status: 404 }));
  answers.set(publicSite + "/api/v1/games", new Response("Unauthorized", { status: 401 }));
  answers.set(worker + "/healthz", Response.redirect(publicSite + "/health", 308));
  const lines: string[] = [];
  const failures = await runSmoke({
    origin: publicSite,
    also: worker,
    fetch: async url => answers.get(url)!,
    log: line => lines.push(line),
  });
  expect(failures.map(line => line.split(" ")[0])).toEqual([
    ...["/health", "/", "/feed", "/robots.txt", "/sitemap.xml", "/no-such-place", "/api/v1/games"].map(
      path => publicSite + path,
    ),
    worker + "/healthz",
  ]);
  expect(lines.filter(line => line.startsWith("FAIL "))).toHaveLength(failures.length);
});

test("rejects indexing on previews and noindex on the public Home", async () => {
  for (const origin of [local, publicSite]) {
    const answers = responses(origin);
    const headers = answers.get(origin + "/")!.headers;
    if (origin === local) headers.delete("x-robots-tag");
    else headers.set("x-robots-tag", "noindex");
    expect(await runSmoke({ origin, fetch: async url => answers.get(url)! })).toEqual([
      origin + "/ — wrong x-robots-tag",
    ]);
  }
});

test("runbooks keep credentials, account and zone IDs and personal contacts out", () => {
  for (const name of ["cutover", "rollback"]) {
    const doc = readFileSync("docs/superpowers/" + name + ".md", "utf8");
    const withoutEvidenceIds = doc
      .replaceAll(/https:\/\/github\.com\/RukenApp\/Ruken\/actions\/runs\/\d+/g, "")
      .replaceAll(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "");
    expect(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(doc)).toBe(false);
    expect(/(?:\+?\d[ ().-]*){10,15}/.test(withoutEvidenceIds)).toBe(false);
    expect(
      /\b[a-f0-9]{32}\b|\b\w{40,}\b|Bearer\s+[\w.-]+|(?:TOKEN|SECRET|PASSWORD|API_KEY|ACCOUNT_ID|ZONE_ID)\s*=\s*["']?[\w-]+/i.test(
        doc,
      ),
    ).toBe(false);
  }
});
