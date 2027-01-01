import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { match as article } from "../../../src/params/article.ts";
import { match as contact } from "../../../src/params/contact.ts";
import { match as story } from "../../../src/params/story.ts";
import { match as topic } from "../../../src/params/topic.ts";
import { createFeedService } from "../../../src/features/feed/service.ts";
import { wall } from "../../../src/features/pages/landing/wall.ts";
import { TestClock } from "../../support/test-clock.ts";

const folders = ["site", "legal", "help", "public", "makerpages", "company", "apps"].map(
  name => "src/lib/words/" + name,
);
function sources(dir: string) {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter(file => /\.(ts|svelte)$/.test(file))
    .map(file => readFileSync(join(dir, file), "utf8"))
    .join("\n");
}

test("every public page link has a destination, including Help's matched routes", () => {
  // A form posts or sends to a handler, which is a place too, but not a page, or to its own page, which starts with "?". Only the form's own address is let off, so a link
  // to the same handler still fails below.
  const posted = new Set<string>();
  const code = [...folders, "src/features/pages"]
    .map(sources)
    .join("\n")
    .replace(/(?: method="post" action=|\bsend\()"(\/[^"]+)"/g, (_, path: string) => {
      posted.add(path);
      return "";
    });
  for (const path of posted) expect(existsSync(join("src/routes", path, "+server.ts")), path).toBe(true);
  // Skip template literal types such as PageHead's path type. Check concrete destinations and Kit route ids.
  const paths = new Set(
    [...code.matchAll(/["'`](\/(?!\$\{string\})[^"'\s`]*)["'`]/g)].map(m => m[1]!.split(/[?#]/)[0]!),
  );
  expect(paths.has("/terms")).toBe(true);
  for (const path of paths) {
    expect(path).not.toMatch(/^\/(?:help\/chat|texts|how-we-decide|inbox(?!\/ruken$))(?:\/|$)/);
    const id = path.split("/").at(-1)!;
    const route =
      path.startsWith("/help/topic/") && topic(id)
        ? "/help/topic/[topic=topic]"
        : path.startsWith("/help/") && article(id)
          ? "/help/[article=article]"
          : path.startsWith("/news/") && story(id)
            ? "/news/[story=story]"
            : path.startsWith("/contact/") && contact(id)
              ? "/contact/[kind=contact]"
              : path;
    // Files to keep, which are addresses and not pages.
    if (path === "/apps/get/" || route === "/(public)/apps/get/[file]") {
      expect(existsSync("src/routes/(public)/apps/get/[file]/+server.ts")).toBe(true);
      continue;
    }
    if (/^\/licenses-(?:site|computer|phone)\.txt$/.test(path)) {
      // scripts/licenses.ts writes the first at each build, and the second into the repository.
      expect(path === "/licenses-site.txt" || existsSync("static" + path), path).toBe(true);
      continue;
    }
    if (path === "/locked/details") {
      expect(existsSync("src/routes/locked/details/+server.ts")).toBe(true);
      continue;
    }
    expect(
      ["src/routes", "src/routes/(public)"].some(dir => existsSync(join(dir, route, "+page.svelte"))),
      path,
    ).toBe(true);
  }
});

test("public words contain no contact details or private hosts", () => {
  for (const folder of folders) {
    const text = sources(folder);
    expect(text).not.toMatch(/[\w.+-]+@[\w.-]+\.[a-z]+|(?:\d[ ()+.-]*){10}|GAME_ADDRESS_PATTERN|GAMES_ROUTE/i);
    for (const host of text.matchAll(/\b[\w.-]+\.(?:dev|io|com|net|games|app|org)\b/gi))
      expect([
        "github.com",
        "itch.io",
        "nodejs.org",
        "ruken.io",
        "thebevyflock.github.io",
        "dev.epicgames.com",
      ]).toContain(host[0]);
  }
});

test("each picture on a public page stays within the individual image budget", () => {
  const dir = "src/features/pages";
  const pictures = readdirSync(dir, { recursive: true, encoding: "utf8" }).filter(file =>
    /\.(?:jpg|png|svg|webp|avif)$/.test(file),
  );
  for (const folder of ["landing", "makerpages", "company"])
    expect(
      pictures.some(file => file.startsWith(folder)),
      folder,
    ).toBe(true);
  for (const name of pictures) expect(statSync(join(dir, name)).size, name).toBeLessThanOrEqual(120000);
});

test("the anonymous feed filters adult games and the wall leaves out upcoming games and playtests", async () => {
  const game = (slug: string, ageRating = "age_3") => ({
    slug,
    id: slug,
    publicId: slug,
    name: slug,
    ageRating,
    makerUserId: "maker",
    oneLine: slug,
    liveSince: new Date("2026-12-01"),
    clips: { wide: [], upright: [{ id: slug, key: slug + "/clip.mp4", ladder: [360] }] },
  });
  const service = createFeedService({
    clock: new TestClock("2026-12-19T00:00:00Z"),
    liveGames: async () => [game("live"), game("adult", "age_18")],
    soonGames: async () => [game("soon")],
    makersOf: async () => new Map(),
    memberBeatsByGame: async () => new Map(),
    media: key => "/media/" + key,
    log: () => {},
  });
  const { clips } = await service.page(null);
  expect(clips.some(clip => clip.soon)).toBe(true);
  const result = await wall(async () => ({
    clips: [...clips, { ...clips[0]!, slug: "trial", soon: undefined, playtestBadge: true }],
  }));
  expect(result.map(game => game.slug)).toEqual(["live"]);
});

test("six distinct posters in feed order, fewer when short, none when unavailable", async () => {
  const clips = Array.from("aabcdefg", slug => ({
    name: slug,
    slug,
    upright: null,
    wide: { poster: slug, files: [] },
  }));
  expect((await wall(async () => ({ clips }))).map(p => p.src)).toEqual(Array.from("abcdef"));
  expect(await wall(async () => ({ clips: [] }))).toEqual([]);
  expect(
    await wall(async () => {
      throw new Error("unavailable");
    }),
  ).toEqual([]);
});
