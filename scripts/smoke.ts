import { pathToFileURL } from "node:url";
import { words as help } from "../src/lib/words/help/en.ts";
import { postsOf } from "../src/features/pages/company/posts.ts";
import { articlesOf, topicsOf } from "../src/features/pages/help/articles.ts";
import { words as pages } from "../src/lib/words/public/en.ts";
import { hiddenNow, type Hidden } from "../src/lib/hidden.ts";
import { words } from "../src/lib/words/en.ts";

type Options = {
  origin: string;
  also?: string;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  log?: (line: string) => void;
};

function validate(value: string) {
  const url = URL.canParse(value) && new URL(value);
  if (
    !url ||
    !/^https?:\/\/[^/?#@\\\s]+\/?$/i.test(value) ||
    url.username ||
    url.password ||
    (url.protocol !== "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  ) {
    throw new Error("Expected an HTTPS origin or local HTTP origin without credentials");
  }
  return url.origin;
}

type Inspect = (headers: Headers, body: string) => string | undefined;

export async function runSmoke(options: Options) {
  const origin = validate(options.origin);
  const also = options.also === undefined ? undefined : validate(options.also);
  const live = new URL(origin).hostname === "ruken.io";
  const hides = hiddenNow(live),
    off = (what: Hidden) => hides.has(what);
  const request = options.fetch ?? fetch;
  const failures: string[] = [];

  async function check(base: string, path: string, status = 200, inspect?: Inspect) {
    const url = base + path;
    let problem: string | undefined;
    try {
      const response = await request(url, {
        method: "GET",
        redirect: "manual",
        credentials: "omit",
        signal: AbortSignal.timeout(15000),
      });
      const body = await response.text();
      problem =
        response.status === status ? inspect?.(response.headers, body) : `expected ${status}, got ${response.status}`;
    } catch {
      problem = "request failed or response unreadable";
    }
    if (problem) failures.push(`${url} — ${problem}`);
    options.log?.(problem ? `FAIL ${url} — ${problem}` : `PASS ${url} (${status})`);
  }

  function redirect(base: string, path: string, target: string) {
    return check(base, path, 308, headers => {
      const location = headers.get("location");
      if (!location || new URL(location, base + path).href !== new URL(target, base).href)
        return "expected redirect to " + target;
    });
  }

  await check(origin, "/health", 200, (_, body) => {
    const health = JSON.parse(body);
    if (health?.ok !== true || health.db !== "ok") return "expected healthy app and database";
  });
  await check(origin, "/", 200, (headers, body) => {
    if (!body.includes(pages.home.title)) return "missing Home's title";
    if (headers.get("cache-control") !== "private, no-store") return "expected private, no-store";
    if (headers.get("x-robots-tag") !== (live ? null : "noindex")) return "wrong x-robots-tag";
  });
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
    ...topicsOf(off).map(id => "/help/topic/" + id),
    ...articlesOf(off).map(id => "/help/" + id),
  ]) {
    await check(origin, path);
  }
  await check(origin, "/robots.txt", 200, (_, body) => {
    const rule = live ? "Sitemap: https://ruken.io/sitemap.xml" : "Disallow: /";
    if (!body.split(/\r?\n/).includes(rule)) return "expected " + rule;
  });
  await check(origin, "/sitemap.xml", 200, (_, body) => {
    const locations = [...body.matchAll(/<loc>(.*?)<\/loc>/gs)];
    if (live && (!locations.length || locations.some(([, url]) => !url?.startsWith("https://ruken.io/")))) {
      return "expected only public sitemap addresses";
    }
  });
  await redirect(origin, "/me/computers", "/settings/devices");
  await redirect(origin, "/followed", "/feed/followed");
  await redirect(origin, "/your-turn", "/feed/your-turn");
  for (const [path, copy] of [
    ["/help/not-a-page", help.moved],
    ["/no-such-place", words.notFound.line],
  ] as const) {
    await check(origin, path, 404, (_, body) => {
      if (!body.includes(copy)) return "missing app error page";
    });
  }
  await check(origin, "/api/v1/games", 401, (headers, body) => {
    if (!/^application\/json(?:;|$)/i.test(headers.get("content-type") ?? "") || !JSON.parse(body)?.problem) {
      return "expected JSON refusal";
    }
  });
  if (also) {
    await redirect(also, "/", "https://ruken.io/");
    await check(also, "/health");
    await redirect(also, "/healthz", "/health");
  }
  return failures;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.length !== 1 && !(args.length === 3 && args[1] === "--also")) {
    console.error("Usage: bun scripts/smoke.ts <origin> [--also <workers.dev origin>]");
    process.exitCode = 1;
  } else {
    runSmoke({ origin: args[0]!, also: args[2], log: console.log })
      .then(failures => {
        if (failures.length) process.exitCode = 1;
      })
      .catch(error => {
        console.error(error.message);
        process.exitCode = 1;
      });
  }
}
