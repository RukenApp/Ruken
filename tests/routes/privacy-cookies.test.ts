import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path/posix";
import { cookieList } from "../../src/features/pages/legal/cookies.ts";
import { words } from "../../src/lib/words/legal/en.ts";
import { cookiePolicy, WELCOME_BACK_COOKIE } from "../../src/features/accounts/cookies.ts";
import { COVERED_SINCE } from "../../src/features/kit/covered.ts";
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
/** Rows whose code isn't on main, by the mark above their words. Every mark is gone once the pages' dates move (legal-words.test.ts). */
const waiting = [...read("src/lib/words/legal/en.ts").matchAll(/NOT LIVE YET \([^)]+\)[^\n]*\n\s*(\w+): \{ purpose:/g)]
  .map(([, key]) => listed.find(({ purpose }) => purpose === words.storage[key as keyof typeof words.storage].purpose)!.name);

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
      if (path.endsWith("/accounts/auth.ts") && ["rk_session_data", "rk_account_data", "rk_dont_remember"].includes(name)) {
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
      else if (path.endsWith("/shell/forget-events.ts") && key === "owed(whose)") written.add(/const owed = .* => "(\w+):" \+ whose;/.exec(source)![1]!);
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
  expect([...mentioned]).toContain("rk_session");
  expect([...mentioned].filter(name => !written.has(name))).toEqual([]);
  expect([...written].sort()).toEqual(names.filter(name => written.has(name) || !waiting.includes(name)));
  for (const item of listed) {
    expect(item.purpose.trim()).toBeTruthy();
    expect(item.duration.trim()).toBeTruthy();
  }
});

test("legal words contain no contact details, games host or credentials", () => {
  for (const path of files("src/lib/words/legal")) {
    expect(read(path)).not.toMatch(/@|(?:\d[ .()+-]*){10}|https?:\/\/|\b[\w-]+\.(?:dev|io|com|net|games)\b|SECRET|PRIVATE|GAME_ADDRESS_PATTERN/i);
  }
});
