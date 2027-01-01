import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path/posix";
import { cookieList } from "../../src/features/pages/legal/cookies.ts";
import { words } from "../../src/lib/words/legal/en.ts";
import { cookiePolicy, WELCOME_BACK_COOKIE } from "../../src/features/accounts/cookies.ts";
import { COVERED_SINCE } from "../../src/features/kit/covered.ts";
import { isPostHogName } from "../../src/features/shell/analytics-storage.ts";
import { CONSENT_COOKIE } from "../../src/features/shell/consent.ts";

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return ["generated", "node_modules", "dist"].includes(entry.name) ? [] : files(path);
    return /\.(?:[cm]?[jt]sx?|svelte)$/.test(path) ? [path] : [];
  });
}
const read = (path: string) => readFileSync(path, "utf8");
const listed = cookieList(words);
const names = listed.map(item => item.name).sort();

test("Privacy and Cookies name exactly the browser writes, including ones without an rk_ prefix", () => {
  const written = new Set<string>();
  const mentioned = new Set<string>();
  // Its row must be there once `COVERED_SINCE` is set. Until then it may be missing, because no page in production writes it: layout-inbox.test.ts.
  if (COVERED_SINCE === null && !names.includes("rk_events_owed")) names.push("rk_events_owed");
  names.sort();
  for (const path of ["src", "cloudflare", "packages/ruken"].flatMap(files)) {
    if (path === "src/features/pages/legal/cookies.ts") continue;
    const source = read(path);
    expect(source, path).not.toMatch(/rememberMe:\s*false/);
    for (const [name] of source.matchAll(/\brk_\w+/g)) {
      // EdgeTab keeps its place in memory. Only the old parser's comment mentions this key.
      if (path.endsWith("/menu-tab.ts") && name === "rk_menu_tab" && !/["']rk_menu_tab/.test(source)) continue;
      // Better Auth's cache is disabled and sign-in never requests a temporary session.
      if (
        path.endsWith("/accounts/auth.ts") &&
        ["rk_session_data", "rk_account_data", "rk_dont_remember"].includes(name)
      ) {
        expect(source).toContain("cookieCache: { enabled: false }");
        continue;
      }
      mentioned.add(name);
    }
    for (const [, raw] of source.matchAll(/(?:cookies\s*\.\s*set|\.setCookie|\.setItem)\s*\(\s*([^,]+)/g)) {
      const key = raw!.trim();
      // copyAuthCookies forwards Better Auth's Set-Cookie headers. Its session name comes from cookiePolicy.
      if (path.endsWith("/accounts/cookies.ts") && key === "name") {
        expect(read("src/features/accounts/auth.ts")).toContain("session_token: { name: cookies.sessionCookieName }");
        written.add(cookiePolicy("http://localhost").sessionCookieName);
      } else if (key === "WELCOME_BACK_COOKIE") written.add(WELCOME_BACK_COOKIE);
      else if (path.endsWith("/shell/forget-events.ts") && key === "owed(whose)")
        written.add(/const owed = .* => "(\w+):" \+ whose;/.exec(source)![1]!);
      else {
        const literal = /^["']([^"']+)["']$/.exec(key)?.[1];
        const constant = source.match(new RegExp("const " + key + ' = "([^"]+)"'))?.[1];
        expect(literal ?? constant, path + " " + key).toBeDefined();
        written.add((literal ?? constant)!);
      }
    }
    for (const [, rhs] of source.matchAll(/document\.cookie\s*=\s*([^\n]+)/g)) {
      if (rhs!.includes("Max-Age=0")) continue;
      if (rhs!.startsWith("consentCookie(")) written.add(CONSENT_COOKIE);
      else if (rhs!.startsWith("pair +")) written.add(source.match(/const pair = "([^=]+)=/)![1]!);
      else throw new Error(path + " unrecognised cookie write");
    }
    expect(source, path).not.toMatch(/(?:local|session)Storage\s*(?:\[[^\]]+\]|\.\w+)\s*=(?!=)/);
  }
  // PostHog writes its own, named for the project's key, once the person says yes. Ruken only takes it away again.
  const posthog = "ph_…_posthog";
  expect(isPostHogName(posthog)).toBe(true);
  expect(read("src/features/shell/analytics.ts")).toContain("posthog.init(key, posthogOptions())");
  written.add(posthog);
  expect([...mentioned]).toContain("rk_session");
  expect([...mentioned].filter(name => !written.has(name))).toEqual([]);
  expect([...written].sort()).toEqual(names);
  for (const item of listed) {
    expect(item.purpose.trim()).toBeTruthy();
    expect(item.duration.trim()).toBeTruthy();
  }
});

test("legal words contain no contact details, games host or credentials", () => {
  for (const path of files("src/lib/words/legal")) {
    // The command's own name on npm is the one "@" that isn't an email address, the Terms name the site they cover, and a private picture is no secret of ours.
    expect(read(path).replaceAll(/npx @ruken\/cli|(?<![.\w-])ruken\.io(?![.\w-])|a private picture/g, "")).not.toMatch(
      /@|(?:\d[ .()+-]*){10}|https?:\/\/|\b[\w-]+\.(?:dev|io|com|net|games)\b|SECRET|PRIVATE|GAME_ADDRESS_PATTERN/i,
    );
  }
});
