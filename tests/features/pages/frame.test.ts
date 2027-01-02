import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import type { Component } from "svelte";
import { createServer } from "vite";
import { aiLooksFirst } from "../../../src/features/pages/check.ts";
import { socials } from "../../../src/features/pages/socials.ts";
import { betaWords } from "../../../src/lib/words/invites/front.ts";
import { pickPublicWords } from "../../../src/lib/words/public/index.ts";
import { pickSiteWords } from "../../../src/lib/words/site/index.ts";
import { load } from "../../../src/routes/(public)/+layout.server.ts";

it("says a person looks at every game for as long as ruken.io's AI is off", () => {
  const [, live] =
    /\nfunction livePorts\([^]*?\n {4}ai: \{ decisions: (\w+)\([^]*?\n\}\n/.exec(
      readFileSync("src/lib/server/root.ts", "utf8"),
    ) ?? [];
  expect(live, "root.ts names ruken.io's AI").toBeString();
  expect(aiLooksFirst).toBe(live !== "createOffDecisions");
});

it("closes each page with the words the old pages close with", () => {
  expect(pickPublicWords().closing).toBe(pickSiteWords().foot.closing);
});

it("keeps every public page out of shared caches and draws none of the app's own rows", async () => {
  const headers: Record<string, string> = {};
  const data = await load({ setHeaders: (more: Record<string, string>) => Object.assign(headers, more) } as never);
  expect(headers).toEqual({ "cache-control": "private, no-store" });
  expect(data).toEqual({ topRow: false, menu: false, sideMenu: true });
});

// The catalogue draws in the browser only, and a page comes from the server first.
it("draws on the server, with the way in for a visitor and the way back for a member", async () => {
  const root = join(import.meta.dir, "../../..");
  // As languages.test.ts does: Vite reads the settings file only `svelte-kit sync` writes.
  expect(Bun.spawnSync([join(root, "node_modules/.bin/svelte-kit"), "sync"], { cwd: root }).exitCode).toBe(0);
  // SvelteKit gives the page its data only inside the app.
  const shown = { data: {} as Record<string, unknown> };
  Object.assign(globalThis, { framePage: shown });
  const state = {
    name: "app-state",
    resolveId: (id: string) => (id === "$app/state" ? "\0app-state" : undefined),
    load: (id: string) => (id === "\0app-state" ? "export const page = globalThis.framePage;" : undefined),
  };
  const app = await createServer({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [state, svelte()],
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  try {
    const { render } = (await app.ssrLoadModule("svelte/server")) as typeof import("svelte/server");
    const Frame = (
      (await app.ssrLoadModule("/src/features/pages/frame/PublicFrame.svelte")) as {
        default: Component<Record<string, unknown>>;
      }
    ).default;
    const draw = (signedIn: boolean) => render(Frame, { props: { path: "/about", signedIn, children: () => {} } }).body;
    expect(draw(false)).toContain('href="/sign-in?next=%2Fabout"');
    expect(draw(false)).toContain('href="/cookies"');
    for (const { label, href } of socials) expect(draw(true)).toMatch(new RegExp(`href="${href}"[^>]*>${label}</a>`));
    expect(draw(true)).not.toContain("/sign-in");
    expect(draw(true)).toContain(pickPublicWords().back);
    expect(draw(false)).not.toContain("Private beta");
    // While Ruken is invite only, both wordmarks say so, and the menu's box offers the wait list.
    shown.data = { inviteOnly: true, beta: betaWords("en") };
    expect(draw(false).match(/<small[^>]*>Private beta</g)).toHaveLength(2);
    expect(draw(false)).toContain('href="/sign-up"');
    expect(draw(false)).not.toContain('href="/join"');
    // Someone who waits has an account already.
    shown.data = { inviteOnly: true, beta: betaWords("en", true), waiting: true };
    expect(draw(false)).not.toContain('href="/sign-up"');
    expect(draw(false)).toContain(betaWords("en").waiting.title);
  } finally {
    await app.close();
  }
}, 30_000);
