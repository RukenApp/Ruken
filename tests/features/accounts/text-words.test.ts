import { afterAll, describe, expect, it } from "bun:test";
import { readdirSync } from "node:fs";
import { fitsText, fitText, messagesIn } from "../../../src/features/accounts/text-words.ts";
import { spoken } from "../../../src/lib/words/every.ts";
import { addWords, languageOf } from "../../../src/lib/words/languages.ts";
import { words as en } from "../../../src/lib/words/messages/en.ts";

// The address of the real site is the shortest in use; the test site's is the longest.
const SITES = ["https://ruken.io", "https://ruken.ruken-beta.workers.dev"];

const PLAIN_GSM7 = /^[A-Za-z0-9 .,:;?!'"()\-/@#%&*+=<>_$\n]*$/;

describe("the words of each text", () => {
  it("says each one letter for letter", () => {
    expect(en.already.body("https://ruken.io")).toBe(
      "Ruken: you already have a Ruken account. Sign in, or reset your password: https://ruken.io/sign-in",
    );
    expect(en.passwordChanged.body("https://ruken.io")).toBe(
      "Ruken: your password was changed and we signed you out everywhere. Not you? Choose a new one: https://ruken.io/forgot-password",
    );
    expect(en.signInPaused.body("https://ruken.io")).toBe(
      "Ruken: too many wrong passwords, so sign-in is paused for an hour. Not you? Choose a new password: https://ruken.io/forgot-password",
    );
  });

  describe.each(SITES)("on %s", site => {
    it.each([
      ["already", en.already.body(site)],
      ["passwordChanged", en.passwordChanged.body(site)],
      ["signInPaused", en.signInPaused.body(site)],
    ])("%s starts Ruken:, is plain GSM-7, fits one text and holds one link", (_name, text) => {
      expect(text.startsWith("Ruken: ")).toBe(true);
      expect(PLAIN_GSM7.test(text)).toBe(true);
      expect(text.length).toBeLessThanOrEqual(160);
      expect(text.split("http")).toHaveLength(2);
    });
  });
});

describe("fitText", () => {
  const before = "Ruken: ";
  const after = " is out. Play it now: https://ruken.io/g/x";

  it("leaves a name that fits alone", () => {
    expect(fitText(name => before + name + after, "Moon Golf")).toBe(`${before}Moon Golf${after}`);
  });

  it("cuts a long name to exactly one text, keeps the whole link, and ends the name in ...", () => {
    const text = fitText(name => before + name + after, "W".repeat(200));
    expect(text).toHaveLength(160);
    expect(text.endsWith(after)).toBe(true);
    expect(text).toContain("...");
    expect(text.startsWith(before)).toBe(true);
  });

  it("holds a name with an emoji that survives the cut to 70 characters, since the whole text then takes the wider encoding", () => {
    const text = fitText(name => before + name + after, `😀${"W".repeat(100)}`);
    expect(text.length).toBeLessThanOrEqual(70);
    expect(text.endsWith(after)).toBe(true);
    expect(text).toContain("...");
  });

  it("keeps a short emoji name whole when it fits in 70", () => {
    expect(fitText(name => `Ruken: ${name} is out.`, "😀")).toBe("Ruken: 😀 is out.");
  });

  it("counts a euro sign as two places", () => {
    // 7 + 76 euros (152) + 1 = 160 places is the most that fits; one more euro does not.
    const fits = fitText(name => `Ruken: ${name}!`, "€".repeat(76));
    expect(fits).toContain("€".repeat(76));
    const cut = fitText(name => `Ruken: ${name}!`, "€".repeat(77));
    expect(cut).toContain("...");
    expect(cut.endsWith("!")).toBe(true);
  });

  it.each(SITES)("fits with the link of %s", site => {
    const text = fitText(name => `${before}${name} is out. Play it now: ${site}/g/x`, "W".repeat(200));
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text.endsWith(`${site}/g/x`)).toBe(true);
  });

  it("gives words that need the wider encoding themselves two parts", () => {
    const say = (name: string) => `Ruken: игра ${name} из вашего списка желаний вышла. ruken.io/g/x`;
    expect(fitText(say, "Neon Drift")).toBe(say("Neon Drift"));
    expect(fitText(say, "W".repeat(200))).toHaveLength(134);
  });
});

it("keeps every note Ruken texts to one text, or two in letters that need the wider encoding", async () => {
  const files = readdirSync("src/lib/words/messages").filter(file => languageOf(file));
  expect(files).toContain("en.ts");
  for (const file of files) {
    const { words } = (await import(`../../../src/lib/words/messages/${file}`)) as { words: typeof en };
    const { already, passwordChanged, signInPaused, phoneChanged, emailChanged, deleting } = words;
    // Padded, so its length is over a wide text's 70 and only the letters decide.
    for (const { body } of [already, passwordChanged, signInPaused, phoneChanged, emailChanged, deleting])
      for (const site of SITES) expect(fitsText(body(site), !fitsText(body("").padEnd(100))), file).toBe(true);
    expect(fitsText(words.texts.answer("ruken.io/inbox"), true), file).toBe(true);
  }
});

describe("the language of a message", () => {
  spoken.push("zz", "yy");
  addWords({ "./messages/zz.ts": { ...en, locale: "zz" }, "./messages/yy.ts": { ...en, locale: "yy" } });
  afterAll(() => {
    spoken.splice(1);
  });

  it("is the one the person picked, else the page's, else English", async () => {
    const said = async (picked: string | null, page?: string) => (await messagesIn(picked, page)).locale;
    expect([await said("zz", "yy"), await said(null, "yy"), await said("gone", "yy"), await said(null)]).toEqual([
      "zz",
      "yy",
      "yy",
      "en",
    ]);
  });
});
