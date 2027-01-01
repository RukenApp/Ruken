import { expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { minAgeIn, OPEN_COUNTRIES } from "../../../src/features/accounts/countries.ts";
import { ADULT_AGE, MIN_AGE, YOUNGER_PLACES } from "../../../src/lib/account-rules.ts";
import { words as legal } from "../../../src/lib/words/legal/en.ts";
import { words as inbox } from "../../../src/lib/words/inbox/en.ts";
import { colourCodes, shown } from "../../../src/features/pages/company/colours.ts";
import { dayOf, longDay, newestFirst, posts } from "../../../src/features/pages/company/posts.ts";
import { devices, fileOf, screens, TAKEN, type Device } from "../../../src/features/pages/company/screens.ts";
import { publicMenu } from "../../../src/features/pages/frame/menu.ts";
import { homeFacts } from "../../../src/features/pages/facts.ts";
import { jsonLd } from "../../../src/features/pages/json-ld.ts";
import { words } from "../../../src/lib/words/company/en.ts";
import { words as site } from "../../../src/lib/words/site/en.ts";
import { words as help } from "../../../src/lib/words/help/en.ts";
import { words as makerPages } from "../../../src/lib/words/makerpages/en.ts";
import { pickPublicWords } from "../../../src/lib/words/public/index.ts";
import { match } from "../../../src/params/story.ts";

it("says who looks at a game in the words How we choose uses", () => {
  expect(words.looks).toEqual(makerPages.looks);
});

it("says what Ruken never does in Help's words", () => {
  const said: readonly string[] = help.feed[1].lines.flatMap(line => line.split(/(?<=\.) /));
  for (const line of words.about.nevers) expect(said).toContain(line);
});

it("says how old someone must be while Ruken is 18+, and who joins with an email", () => {
  // The Terms name one group of places where a phone number will do. It is where people under 18 could join, too.
  const phone = OPEN_COUNTRIES.filter(({ emailOnly }) => !emailOnly);
  expect(phone.map(({ code, name }) => (code === "US" ? "the " + name : name)).join(" and ")).toBe(YOUNGER_PLACES);
  expect(phone.every(({ code }) => minAgeIn(code, null) === MIN_AGE)).toBe(true);
  expect(OPEN_COUNTRIES.every(({ code, emailOnly }) => !emailOnly || minAgeIn(code, null) === ADULT_AGE)).toBe(true);
  expect<string>(words.about.ages).toBe(`Ruken is for people ${ADULT_AGE} and up.`);
  expect<string>(legal.terms.who.bullets[0]).toBe(
    `You must be ${ADULT_AGE} or older to make an account, wherever you live.`,
  );
  // No public page asks a younger person in, in any place.
  for (const pages of [legal, words, help, site])
    expect(JSON.stringify(pages)).not.toMatch(/\b1[34] (?:and up|or older)/);
});

it("names every open country in the Terms and Privacy, and has a help line for each", () => {
  const names = OPEN_COUNTRIES.map(({ code, name }) => (code === "US" ? "the " + name : name));
  const START = "Sign-up is open in ";
  for (const bullets of [legal.terms.who.bullets, legal.privacy.texts.bullets] as readonly (readonly string[])[]) {
    const said = bullets.find(line => line.startsWith(START))!;
    expect(
      said
        .slice(START.length, -1)
        .split(/, | and /)
        .toSorted(),
    ).toEqual(names.toSorted());
  }
  // Canada shares the United States' number.
  for (const { code } of OPEN_COUNTRIES) if (code !== "CA") expect(inbox.care.help).toHaveProperty(code);
});

// Section 7 of the public pages spec: each of these isn't true today, or nothing backs it.
it("leaves out what isn't true today", () => {
  const said = JSON.stringify(words);
  for (const untrue of [
    /plays every game sent/i,
    /is a copy/i,
    /look again/i,
    /big stores/i,
    /every device/i,
    /mcthaydt/i,
    /two years/i,
    /Ready in/,
    /child safety|staff/i,
  ])
    expect(said).not.toMatch(untrue);
  // No page names a price or says how makers earn while the store is out of sight (src/lib/hidden.ts).
  expect(said).not.toMatch(/\$\d|membership|get paid/);
  // Nobody is paid yet, and none of Ruken's own games is out.
  for (const text of [words.about.makers, words.press.paragraph])
    expect(text).toContain("When they're out, they're free forever, with no sign-in");
  expect(words.press.paragraph).toContain("Ruken is free until launch.");
});

it("lists the news with the newest first, and each post has an address, a day and its words", () => {
  const days = newestFirst.map(id => posts[id].on);
  expect(days).toEqual(days.toSorted().reverse());
  expect(Object.keys(posts).toSorted()).toEqual([...newestFirst].toSorted());
  expect(Object.keys(words.news.posts)).toEqual([...newestFirst]);
  for (const id of newestFirst) {
    expect(match(id)).toBe(true);
    // A last link needs both its words and its address.
    expect("more" in words.news.posts[id], id).toBe(posts[id].more !== undefined);
  }
  for (const other of ["", "Open", "opens", "staff"]) expect(match(other)).toBe(false);
  expect(dayOf("friends", "en")).toBe("December 21, 2026");
  expect(dayOf("open", "en")).toBe("December 20, 2026");
});

it("shows the colours the app itself is drawn in", () => {
  const tokens = readFileSync("src/lib/ui/tokens.css", "utf8");
  const codes = colourCodes(tokens);
  expect(Object.keys(codes)).toEqual([...shown]);
  for (const name of shown) {
    expect(tokens.split("\n")).toContain(`  --${name}: ${codes[name]};`);
    expect(words.press.named[name]).toBeString();
  }
  expect(() => colourCodes(tokens.replace("--sage:", "--moss:"))).toThrow("--sage");
});

/** A JPEG's width and height, from the piece of the file that says them. */
function sizeOf(path: string) {
  const bytes = readFileSync(path);
  for (let at = 2; at < bytes.length; at += 2 + bytes.readUInt16BE(at + 2))
    if ([0xc0, 0xc1, 0xc2].includes(bytes[at + 1]!))
      return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
  throw new Error(path + " is no JPEG");
}

it("has each picture of the Press kit twice, sharp to keep and small to show, and none left over", () => {
  expect(screens).toHaveLength(8);
  expect(Object.keys(words.press.shots).toSorted()).toEqual(screens.toSorted());
  expect(readdirSync("static/press").toSorted()).toEqual(screens.map(fileOf).toSorted());
  for (const name of screens) {
    const { screen, sharp, small } = devices[name.split("-")[1] as Device];
    expect(sizeOf("static/press/" + fileOf(name)), name).toEqual({
      width: screen.width * sharp,
      height: screen.height * sharp,
    });
    const folder = name.startsWith("feed-") ? "makerpages/art/" : "company/art/screens/";
    expect(sizeOf("src/features/pages/" + folder + name + ".jpg"), name).toEqual({ ...small });
  }
  expect(TAKEN).toMatch(/^202\d-\d\d-\d\d$/);
});

it("writes the first of a month the French way", () => {
  expect(longDay("2027-01-01", "fr")).toBe("1er janvier 2027");
  expect(longDay("2027-01-11", "fr")).toBe("11 janvier 2027");
  expect(longDay("2027-01-01", "en")).toBe("January 1, 2027");
});

it("says in the Press kit how old someone must be", () => {
  expect(words.press.paragraph).toContain(words.about.ages);
  expect<string>(words.press.facts.age.text).toBe(`${ADULT_AGE} and up`);
});

it("gives out the icon the site itself uses", () => {
  expect(readFileSync("src/features/pages/company/art/ruken-icon.png").equals(readFileSync("static/icon.png"))).toBe(
    true,
  );
});

it("puts the three pages, Get the apps and Contact in the menu's own part of More", () => {
  const w = pickPublicWords();
  expect(
    publicMenu(w)
      .more.find(({ label }) => label === w.menu.ruken)
      ?.links.map(({ href }) => href),
  ).toEqual(["/about", "/news", "/press", "/apps", "/contact"]);
});

it("keeps a name that looks like code as text in the facts for search engines", () => {
  const name = "</script><script>alert(1)</script> & \u2028\u2029";
  const block = jsonLd({ "@type": "NewsArticle", headline: name });
  const [, inside] = /^<script type="application\/ld\+json">(.*)<\/script>$/.exec(block)!;
  expect(inside).not.toMatch(/[<>&\u2028\u2029]/);
  expect(JSON.parse(inside!)).toEqual({ "@context": "https://schema.org", "@type": "NewsArticle", headline: name });
});

it("says what Ruken is in Home's facts, with no score and no number of players", () => {
  const { "@context": context, "@graph": graph } = JSON.parse(jsonLd(homeFacts).replace(/<[^>]*>/g, ""));
  expect(context).toBe("https://schema.org");
  expect(graph).toEqual([
    { "@type": "Organization", name: "Ruken", url: "https://ruken.io/", logo: "https://ruken.io/icon.png" },
    { "@type": "WebSite", name: "Ruken", url: "https://ruken.io/" },
  ]);
});
