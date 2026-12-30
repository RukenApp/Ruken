// The No connection screen kept inside the phone apps is made from the site's own words, colours and letters
// (apps/phone/scripts/screens.ts). What it does on a phone is tested there (AppTest.java).
import { beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { screens } from "../../apps/phone/scripts/screens.ts";
import { words as app } from "../../src/lib/words/app/en.ts";
import { words as site } from "../../src/lib/words/en.ts";

const www = join(mkdtempSync(join(tmpdir(), "ruken-www-")), "www");
const page = () => readFileSync(join(www, "offline.html"), "utf8");

describe("the phone apps' own screen", () => {
  beforeAll(() => screens(www));

  test("says the site's words, in every language that has them", () => {
    const [, json = ""] = /<script id="words" type="application\/json">(.*)<\/script>/.exec(page()) ?? [];
    const words = JSON.parse(json);
    const languages = readdirSync("src/lib/words/app")
      .filter(file => !["index.ts", "shape.ts"].includes(file))
      .map(file => file.slice(0, -3));
    expect(Object.keys(words).sort()).toEqual(languages.sort());
    expect(words.en).toEqual({ ...site.noConnection, again: site.common.tryAgain, network: app.openNetwork });
  });

  test("every word the page shows is there, and nothing is left to fill in", () => {
    const shown = [...page().matchAll(/data-word="(\w+)"/g)].map(found => found[1]!);
    expect(shown.sort()).toEqual(["again", "line", "network", "still", "title"]);
    expect(page()).not.toMatch(/%[a-z]+%/);
  });

  test("needs nothing from the network", () => {
    const css = readFileSync(join(www, "tokens.css"), "utf8");
    const files = [...page().matchAll(/(?:src|href)="([^"]+)"/g), ...css.matchAll(/url\("([^"]+)"\)/g)].map(
      found => found[1]!,
    );
    expect(files.length).toBeGreaterThan(3);
    for (const file of files) expect(existsSync(join(www, file)), file).toBe(true);
  });
});
