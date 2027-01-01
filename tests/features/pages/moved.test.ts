import { afterAll, expect, it } from "bun:test";
import { join } from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import type { Component } from "svelte";
import { createServer, type ViteDevServer } from "vite";
import { aiLooksFirst } from "../../../src/features/pages/check.ts";
import { articlesOf, topics } from "../../../src/features/pages/help/articles.ts";
import { words } from "../../../src/lib/words/en.ts";
import { words as help } from "../../../src/lib/words/help/en.ts";
import { params } from "../../../src/params/index.ts";
import { load as missingFrame } from "../../../src/routes/(missing)/+layout.server.ts";
import { actions, load as missing } from "../../../src/routes/(missing)/[...missing=stray]/+page.server.ts";
import { articleOf, legalText, textOf } from "../../support/page-text.ts";

const root = join(import.meta.dir, "../../..");
const PUBLIC = "/src/routes/(public)/";
const GUIDE = "/help/get-your-game-on-ruken";

// SvelteKit gives these to a page only inside the app. A page here needs its links and the address it is at.
const shown = { status: 200, url: new URL("https://ruken.io/"), data: {} as Record<string, unknown> };
Object.assign(globalThis, { shownPage: shown });
const KIT: Record<string, string> = {
  "$app/forms": "export const enhance = () => {};",
  "$app/navigation": "export const goto = () => {};",
  "$app/state": "export const page = globalThis.shownPage;",
  "$app/paths": `export const resolve = (id, values = {}) => "/" + id.split("/").filter(part => part && !/^\\(.*\\)$/.test(part))
    .map(part => part.replace(/^\\[(\\w+)(?:=\\w+)?\\]$/, (_, name) => values[name])).join("/");`,
};
const kit = {
  name: "kit-stand-in",
  enforce: "pre" as const,
  resolveId: (id: string) => (id in KIT ? "\0" + id : undefined),
  load: (id: string) => KIT[id.slice(1)],
};

let site: Promise<ViteDevServer> | undefined;
async function start() {
  // As frame.test.ts does: Vite reads the settings file only `svelte-kit sync` writes.
  expect(Bun.spawnSync([join(root, "node_modules/.bin/svelte-kit"), "sync"], { cwd: root }).exitCode).toBe(0);
  return createServer({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [kit, svelte()],
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
}
/** A component as the server sends it. */
async function draw(path: string, props: Record<string, unknown> = {}): Promise<string> {
  const app = await (site ??= start());
  const { render } = (await app.ssrLoadModule("svelte/server")) as typeof import("svelte/server");
  return render(((await app.ssrLoadModule(path)) as { default: Component<Record<string, unknown>> }).default, { props })
    .body;
}
afterAll(async () => (await site)?.close());

/** The frame has the foot, and the root frame has <main>. A page inside them brings its title and nothing of theirs. */
function fitsTheFrame(html: string, name: string) {
  expect(html.match(/<h1[\s>]/g), name).toHaveLength(1);
  expect(html, name).not.toMatch(/<(?:main|footer)[\s>]/);
}

it.each([
  ["terms", "terms", {}],
  [
    "privacy",
    "privacy",
    {
      data: {
        pays: false,
        shares: false,
        team: true,
        editors: true,
        history: true,
        asStudio: true,
        deeper: true,
        notices: true,
        playerEmails: true,
      },
    },
  ],
  ["cookies", "cookies", { data: { consent: { errors: false, analytics: false, day: null } } }],
  ["maker-agreement", "legal/maker-agreement", {}],
] as const)(
  "keeps every word of %s as it was before the move",
  async (name, path, props) => {
    const html = await draw(PUBLIC + path + "/+page.svelte", props);
    expect(articleOf(html)).toEqual(legalText(name));
    fitsTheFrame(html, name);
  },
  30_000,
);

it("says what is kept of how someone is paid only where someone can be", async () => {
  const lines = (pays: boolean) =>
    draw(PUBLIC + "privacy/+page.svelte", { data: { pays, shares: false } }).then(articleOf);
  const off = await lines(false),
    on = await lines(true);
  expect(on.filter(line => !off.includes(line))).toEqual([
    "How you're paid. Coinflow keeps your bank details and checks who you are. We keep the last 4 numbers and your bank's country, or your wallet address, until you delete your account.",
    "If you can be paid. We keep whether your ID check passed, whether you pay tax in the US or somewhere else, and whether your tax form is done. We never see your ID or your tax number. We delete this when you delete your account.",
  ]);
  expect(off.join(" ")).not.toMatch(/Coinflow|wallet|tax form/);
  const { load } = await import("../../../src/routes/(public)/privacy/+page.server.ts");
  const asked = (production: boolean) =>
    load({ locals: { root: { auth: { production }, translator: { name: "off" } } } } as unknown as Parameters<
      typeof load
    >[0]);
  expect([asked(true), asked(false)]).toMatchObject([{ pays: false }, { pays: true }]);
}, 30_000);

it("draws every Help page to stand in the frame", async () => {
  const data = { title: "Help", description: "Help" };
  fitsTheFrame(await draw(PUBLIC + "help/+page.svelte", { data }), "help");
  for (const topic of topics) {
    const html = await draw(PUBLIC + "help/topic/[topic=topic]/+page.svelte", { data: { ...data, topic } });
    fitsTheFrame(html, topic);
    expect(textOf(html)).toContain(help.home);
    expect(html).toContain('href="/help"');
  }
  for (const article of articlesOf())
    fitsTheFrame(
      await draw(PUBLIC + "help/[article=article]/+page.svelte", { data: { ...data, article, from: null } }),
      article,
    );
}, 30_000);

it("leads from an answer back to the guide that opened it, and otherwise to its topic", async () => {
  const back = async (from: string | null) =>
    /<a [^>]*href="([^"]+)"/.exec(
      await draw("/src/features/pages/help/HelpAnswer.svelte", { article: "github", from }),
    )?.[1];
  expect(await back(GUIDE)).toBe(GUIDE);
  for (const from of [null, "/help/topic/making", "/feed", "https://example.com"])
    expect(await back(from)).toBe("/help/topic/making");
}, 30_000);

it("says who looks at a game first in step 4 of the maker guide, and changes nothing else", async () => {
  const guide = async (props = {}) =>
    textOf(await draw("/src/features/pages/help/HelpAnswer.svelte", { article: "get-your-game-on-ruken", ...props }));
  const rest =
    " Your game's page in Studio says when you'll hear. If we send it back, it says what to fix. Fix it and send it again.";
  const today = ["4. Wait for a person to look", "A person checks every game." + rest];
  const later = [
    "4. Wait to hear",
    "Our AI looks first and turns down only the obvious noes, such as a game that doesn't start or has ads. A person plays everything else." +
      rest,
  ];
  const off = await guide({ aiFirst: false }),
    on = await guide({ aiFirst: true });
  const step = off.indexOf(today[0]!);
  expect(off.slice(step, step + 2)).toEqual(today);
  expect(on.slice(step, step + 2)).toEqual(later);
  expect(on.toSpliced(step, 2)).toEqual(off.toSpliced(step, 2));
  expect(await guide()).toEqual(aiLooksFirst ? on : off);
}, 30_000);

it("shows a wrong address to a visitor in the public frame and to a member in the app's", async () => {
  for (const [status, copy] of [
    [404, words.notFound],
    [500, words.pageBroke],
  ] as const)
    for (const signedIn of [false, true]) {
      Object.assign(shown, { status, url: new URL("https://ruken.io/no/such/place"), data: { signedIn } });
      const html = await draw("/src/routes/(missing)/+error.svelte");
      expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(textOf(html)).toEqual(expect.arrayContaining([copy.title, copy.line, words.notFound.home]));
      expect(html.includes("data-public-frame")).toBe(!signedIn);
      // Signing in to see that nothing is here would help nobody.
      expect(html.includes('href="/sign-in?next=%2Ffeed"')).toBe(!signedIn);
    }
}, 30_000);

it("leaves the app's rows out for a visitor at a wrong address only", async () => {
  const frame = (viewer: object | null) => missingFrame({ locals: { viewer } } as never);
  expect(await frame(null)).toEqual({ topRow: false, menu: false, sideMenu: true });
  expect(await frame({ userId: "someone" })).toEqual({});
});

it("answers a wrong address with 404, kept nowhere, whether it was visited or sent a form", async () => {
  const headers: Record<string, string> = {};
  const event = { setHeaders: (more: Record<string, string>) => Object.assign(headers, more) } as never;
  await expect((async () => missing(event))()).rejects.toMatchObject({ status: 404 });
  expect(headers).toEqual({ "cache-control": "no-store" });
  await expect((async () => actions.default!(event))()).rejects.toMatchObject({ status: 404 });
});

it("leaves the addresses of machines, staff and files to answer for themselves", async () => {
  const takes = async (path: string) => !(await params.stray["~standard"].validate(path)).issues;
  for (const path of ["no/such/place", "nope", "apiary", "staffing/x", "mediator", "jobsworth", "g/a/b/c", "help"])
    expect(await takes(path), path).toBe(true);
  for (const path of ["api", "api/x", "api/v1/x", "jobs/x", "media", "media/x/y.mp4", "staff", "staff/x", "webhooks/x"])
    expect(await takes(path), path).toBe(false);
});
