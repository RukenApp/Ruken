import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { oldAddress } from "../../src/features/shell/old-addresses.ts";
import { sections } from "../../src/features/accounts/settings.ts";
import { articlesOf } from "../../src/features/pages/help/articles.ts";

// RukenApp/RukenAppV1 fc1b05c37a8d881c2c0ed75fd501446e98122d1b, src/routes/**/+page.svelte.
// Also include the server-only play page and the token and health endpoints. Sign-out was POST only.
const addresses = [
  "/",
  "/[handle=handle]",
  "/about",
  "/cookies",
  "/followed",
  "/forgot-password",
  "/g/[game]",
  "/g/[game]/play",
  "/goodbye",
  "/help",
  "/help/get-your-game-on-ruken",
  "/help/github",
  "/help/how-the-feed-works",
  "/help/record-screen",
  "/join",
  "/join/done",
  "/legal/maker-agreement",
  "/make",
  "/make/[game]",
  "/make/[game]/[question=question]",
  "/make/[game]/agreement",
  "/make/[game]/check",
  "/make/[game]/playtesters",
  "/make/[game]/take-off",
  "/make/[game]/throw-away",
  "/make/new",
  "/make/page",
  "/make/page/[room]",
  "/make/page/links",
  "/make/page/links/[link]",
  "/make/page/links/[link]/where",
  "/make/page/links/add",
  "/make/page/links/add/where",
  "/make/page/take-down",
  "/me",
  "/me/computers",
  "/me/delete",
  "/me/link",
  "/me/name",
  "/me/password",
  "/me/reposts",
  "/me/saved",
  "/parent/[token]",
  "/privacy",
  "/search",
  "/settings/feed",
  "/settings/feed/parent",
  "/settings/video",
  "/sign-in",
  "/sign-up",
  "/terms",
  "/your-turn",
  "/make/[game]/play",
  "/p/[token]",
  "/healthz",
];

const sameAddress = new Map([
  ["/g/[game]", "/g/[slug]"],
  ["/me/saved", "/me/[collection]"],
  ["/me/reposts", "/me/[collection]"],
  ["/make/page/links/add", "/make/page/links/[link]"],
  ["/make/page/links/add/where", "/make/page/links/[link]/where"],
]);

test("every V1 address still has a page, a matcher or a tested move", () => {
  expect(new Set(addresses).size).toBe(55);
  for (const address of addresses) {
    const path = address.replace("[game]", "test-game");
    const moved = oldAddress(new URL("https://ruken.io" + path), "GET");
    if (address === "/[handle=handle]") {
      expect(existsSync("src/routes/(missing)/[bare=bare]/+page.server.ts")).toBeTrue();
      continue;
    }
    if (address.startsWith("/help/")) {
      expect(articlesOf() as string[]).toContain(address.slice(6));
      expect(existsSync("src/routes/(public)/help/[article=article]/+page.svelte")).toBeTrue();
      continue;
    }
    const target =
      moved?.replace("/play/test-game", "/play/[slug]").replace("/make/test-game", "/make/[game]") ??
      sameAddress.get(address) ??
      address;
    const section = sections.find(name => target === "/settings/" + name);
    const dir = section ? "/settings/[section]" : target;
    expect(
      ["src/routes", "src/routes/(public)"].some(root =>
        ["/+page.svelte", "/+page.server.ts", "/+server.ts"].some(file => existsSync(root + dir + file)),
      ),
      address,
    ).toBeTrue();
  }
});
