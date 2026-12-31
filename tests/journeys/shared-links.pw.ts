// What a link to a game or a person shows where it is shared, and what the browser's tab says. The server writes both, so they are read
// without a browser: an app that draws a card for a link runs no script.
import { expect, test } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { HOME_GAME } from "../support/home-game.ts";

/** What the page says about itself in its head, as an app that draws a card reads it. */
function headOf(html: string) {
  const said = (name: string) =>
    html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1]?.replaceAll("&amp;", "&");
  return { title: html.match(/<title>([^<]*)<\/title>/)?.[1], titles: html.match(/<title>/g)?.length, said };
}

test("a shared game shows its picture, its name and its one line", async ({ request }) => {
  const { title, titles, said } = headOf(await (await request.get("/g/" + HOME_GAME.slug)).text());
  expect([title, titles]).toEqual([HOME_GAME.name + " - Ruken", 1]);
  expect(said("og:title")).toBe(HOME_GAME.name + " - Ruken");
  expect(said("og:description")).toBe(HOME_GAME.oneLine);
  expect(said("og:url")).toBe("https://ruken.io/g/" + HOME_GAME.slug);
  expect(said("twitter:card")).toBe("summary_large_image");
  expect(said("og:image:alt")).toContain(HOME_GAME.name);
  // Apps fetch the picture by itself, with nobody signed in.
  const picture = await request.get(new URL(said("og:image")!).pathname);
  expect(picture.status()).toBe(200);
  expect(picture.headers()["content-type"]).toMatch(/^image\//);
});

test("a shared person's page says who it is", async ({ request }) => {
  const { title, titles, said } = headOf(await (await request.get("/@test-pixel")).text());
  expect(titles).toBe(1);
  expect(title).toMatch(/ @test-pixel - Ruken$/);
  expect(said("og:url")).toBe("https://ruken.io/@test-pixel");
  expect(said("og:description")).toBeTruthy();
});

test("a sign-in sheet names the tab and stays out of search", async ({ request }) => {
  for (const [path, name] of [
    ["/sign-in", words.common.signIn],
    ["/sign-up", words.gettingIn.title.signup],
    ["/forgot-password", words.gettingIn.title.forgot],
  ] as const) {
    const answer = await request.get(path);
    expect(answer.headers()["x-robots-tag"], path).toBe("noindex");
    expect(headOf(await answer.text()).title, path).toBe(name + " - Ruken");
  }
  expect((await request.get("/search")).headers()["x-robots-tag"]).toBe("noindex");
  const missing = await request.get("/no-such-page");
  expect(missing.status()).toBe(404);
  expect(headOf(await missing.text()).title).toContain(words.notFound.title.replace("'", "'"));
});
