import { expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import type { Component } from "svelte";
import { createServer } from "vite";
import { rukenGames, rukenGameTiles } from "../../../src/features/games/ruken-games.ts";
import type { HomePick } from "../../../src/features/pages/home/picks.ts";
import { pickPublicWords } from "../../../src/lib/words/public/index.ts";

const w = pickPublicWords().home;
const pick: HomePick = {
  slug: "second",
  name: "Game second",
  line: "About second.",
  maker: "Night Owl",
  makerAt: "@owl",
  today: true,
  clip: { poster: "/media/poster.jpg", files: [{ size: 360, url: "/media/360.mp4" }] },
  controls: ["gamepad", "touch"],
  stills: [{ src: "/media/a.jpg", alt: "A jump" }],
};

it("has a wide and a tall drawing and one line for each of Ruken's own games, and no more", () => {
  const dir = "src/features/pages/home/art";
  expect(readdirSync(dir).sort()).toEqual(rukenGames.flatMap(({ id }) => [id + "-tall.svg", id + "-wide.svg"]).sort());
  for (const name of readdirSync(dir)) {
    const drawing = readFileSync(join(dir, name), "utf8");
    // The files are served from Ruken's own address, so a drawing may hold no script and load nothing.
    expect(drawing, name).not.toMatch(/<script|<foreignObject|\bon\w+=|href=/i);
    expect(Buffer.byteLength(drawing), name).toBeLessThanOrEqual(120_000);
  }
  expect(Object.keys(w.own).sort()).toEqual(rukenGames.map(({ id }) => id).sort());
});

it("calls Ruken's own games free only for when they're out", () => {
  expect(w.soon.line).toContain("When they're out, they're free");
  const own = w.cost.parts.filter(({ line }) => line.includes("Ruken makes"));
  expect(own).toHaveLength(1);
  expect(own[0]!.line).toContain("when they're out");
});

// As frame.test.ts does: a page comes from the server first, and the catalogue draws in the browser only.
it("draws on the server, with one way to play or watch and only the true sentence about who checks games", async () => {
  const root = join(import.meta.dir, "../../..");
  expect(Bun.spawnSync([join(root, "node_modules/.bin/svelte-kit"), "sync"], { cwd: root }).exitCode).toBe(0);
  const paths = {
    name: "app-paths",
    resolveId: (id: string) => (id === "$app/paths" || id === "$app/state" ? "\0" + id : undefined),
    load: (id: string) =>
      id === "\0$app/state"
        ? "export const page = { data: {} };"
        : id === "\0$app/paths"
          ? 'export const resolve = (route, given) => route.replace("[slug]", given?.slug);'
          : undefined,
  };
  const app = await createServer({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [paths, svelte()],
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
  });
  try {
    const { render } = (await app.ssrLoadModule("svelte/server")) as typeof import("svelte/server");
    const Home = (
      (await app.ssrLoadModule("/src/features/pages/home/Home.svelte")) as {
        default: Component<Record<string, unknown>>;
      }
    ).default;
    const draw = (props: Record<string, unknown>) =>
      render(Home, {
        props: {
          pick,
          games: rukenGameTiles("en"),
          choose: "/how-we-choose",
          makers: "/for-makers",
          ...props,
        },
      }).body.replaceAll("&#39;", "'");

    const page = draw({});
    expect(page).toContain('href="/play/second"');
    expect(page).not.toContain('href="/feed"');
    expect(page).toContain(w.today);
    expect(page).toContain("Plays with: Gamepad, Touch");
    expect(page).toContain(w.check.person);
    expect(page).not.toContain(w.check.ai);
    expect(page).not.toContain(w.whyTitle);
    for (const { id, name } of rukenGames) {
      expect(page).toContain(name);
      expect(page).toContain(w.own[id]);
    }
    expect(draw({ ai: true })).toContain(w.check.ai);
    expect(draw({ ai: true })).not.toContain(w.check.person);
    expect(draw({ pick: { ...pick, today: false } })).toContain(w.pick);

    const none = draw({ pick: null });
    expect(none).toContain('href="/feed"');
    expect(none).toContain(w.watch);
    expect(none).not.toContain("/play/");

    // PageHead: what a page says in its tab, in search, and on the card a shared link shows.
    const PageHead = (
      (await app.ssrLoadModule("/src/features/pages/PageHead.svelte")) as {
        default: Component<Record<string, unknown>>;
      }
    ).default;
    const head = (props: Record<string, unknown>) =>
      render(PageHead, { props: { description: "One line.", path: "/terms?from=a#b", ...props } }).head;
    const own = head({ title: "Terms", image: "/media/poster.jpg" });
    for (const tag of [
      "<title>Terms - Ruken</title>",
      'content="summary_large_image"',
      'href="https://ruken.io/terms"',
    ])
      expect(own).toContain(tag);
    for (const name of ['property="og:', 'name="twitter:'])
      for (const [what, value] of [
        ["title", "Terms - Ruken"],
        ["description", "One line."],
        ["image", "https://ruken.io/media/poster.jpg"],
      ])
        expect(own).toContain(`${name}${what}" content="${value}"`);
    const plain = head({ title: "News - Ruken" });
    expect(plain).toContain("<title>News - Ruken</title>");
    expect(plain).toContain('name="twitter:image" content="https://ruken.io/share.png"');
    expect(plain).toContain('property="og:locale" content="en_US"');
    expect(plain).not.toContain("ld+json");
    expect(head({ title: w.title })).toContain("<title>Ruken - The Everyday Console</title>");
    expect(head({ title: "О нас — Ruken" })).toContain("<title>О нас — Ruken</title>");
    expect(head({ title: "Ruken — консоль" })).toContain("<title>Ruken — консоль</title>");
  } finally {
    await app.close();
  }
}, 30_000);
