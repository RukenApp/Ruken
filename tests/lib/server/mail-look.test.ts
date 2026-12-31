import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { codeLook, lookOf, MAIL_TOKENS, mailHtml } from "../../../src/lib/server/mail-look.ts";
import type { MessageWords } from "../../../src/lib/words/messages/index.ts";

const SITE = "https://ruken.io",
  folder = new URL("../../../src/lib/words/messages/", import.meta.url);
const languages = readdirSync(folder).filter(file => !["index.ts", "shape.ts"].includes(file));
const wordsOf = async (file: string) => ((await import(new URL(file, folder).href)) as { words: MessageWords }).words;

it("takes its colours and corners from the site's tokens", () => {
  const css = readFileSync("src/lib/ui/tokens.css", "utf8");
  const token = (name: string) => new RegExp(`\\n  --${name}: ([^;]+);`).exec(css)?.[1];
  expect({
    ground: token("felt"),
    raised: token("felt-raised"),
    soft: token("sage"),
    main: token("pay"),
    link: token("pay-light"),
    button: token("radius-button"),
    box: token("radius-box"),
    text: MAIL_TOKENS.text,
  }).toEqual({ ...MAIL_TOKENS });
});

describe("mailHtml", () => {
  it("escapes what a maker or player typed, and links only to our own site", () => {
    const html = mailHtml(SITE, '<b>Moss</b> & "Co"', {
      lines: ["See https://evil.example/a and https://ruken.io.evil.example and https://ruken.io/help."],
      things: [{ line: "<img src=x>", button: { label: "Open <i>", href: `${SITE}/g/a"onclick="b` } }],
    });
    expect(html).not.toMatch(/<b>|<img|<i>|"onclick="/);
    expect([...html.matchAll(/href="([^"]*)"/g)].map(([, href]) => href)).toEqual([
      SITE,
      `${SITE}/help`,
      `${SITE}/g/a&#34;onclick=&#34;b`,
      SITE,
    ]);
  });

  it("asks for no picture, font or script, so nothing is blocked and nobody is told it was opened", () => {
    expect(mailHtml(SITE, "Hello", { lines: ["Hi."], code: "482913" })).not.toMatch(/<img|<link|<script|url\(|@import/);
  });

  it("breaks a long address or name in every language, so no mail is wider than a phone", () => {
    for (const language of [undefined, "fr", "ko"])
      expect(mailHtml("https://ruken.io", "News", { language })).toContain(
        '<td align="left" style="overflow-wrap:anywhere;',
      );
  });

  it("says its language only when it knows it", () => {
    expect(
      [mailHtml(SITE, "a", { language: "ja" }), mailHtml(SITE, "a", {})].map(html => /<html[^>]*>/.exec(html)?.[0]),
    ).toEqual(['<html lang="ja">', "<html>"]);
  });
});

describe("a mail that is only words", () => {
  it("gets a button from its last address, and doesn't repeat the subject", () => {
    expect(lookOf("You're in", "You're in. Sign in and start playing: https://ruken.io/sign-in", "Sign in")).toEqual({
      lines: ["Sign in and start playing."],
      button: { label: "Sign in", href: `${SITE}/sign-in` },
    });
    expect(lookOf("Hello", "Look: https://ruken.io/help").button?.label).toBe("ruken.io/help");
    expect(lookOf("Hello", "Nothing to press here.")).toEqual({ lines: ["Nothing to press here."] });
    expect(lookOf("Hello", "Change it on https://ruken.io/help").lines).toEqual(["Change it on https://ruken.io/help"]);
  });
});

describe.each(languages)("the account mails in %s", file => {
  it("each have a button and lose none of their words", async () => {
    const w = await wordsOf(file);
    for (const kind of ["already", "passwordChanged", "newSignIn", "signInPaused"] as const) {
      const { lines, button } = lookOf(w[kind].subject, w[kind].body(SITE, "Phone, TX, US"), w[kind].button);
      expect(button).toEqual({
        label: w[kind].button,
        href: `${SITE}${kind === "already" ? "/sign-in" : "/forgot-password"}`,
      });
      expect(lines).toHaveLength(1);
      expect(lines![0]).not.toMatch(/[:：\s]$/);
    }
    expect(lookOf(w.parent.subject("Dana"), w.parent.body("Dana", `${SITE}/parent/x`), w.parent.button).button).toEqual(
      { label: w.parent.button, href: `${SITE}/parent/x` },
    );
    for (const kind of ["phoneChanged", "emailChanged"] as const) {
      const look = lookOf(w[kind].subject, w[kind].body(SITE, "Phone, TX, US"));
      expect(look.button).toBeUndefined();
      expect(look.lines![0]).toContain(SITE);
    }
  });

  it("show the code by itself, with how long it works above and what to do below", async () => {
    const { code } = await wordsOf(file),
      text = code.body("482913"),
      look = codeLook(text, "482913");
    expect(look.code).toBe("482913");
    expect(look.lines![0]).toContain("10");
    expect(look.small?.length).toBeGreaterThan(10);
    expect(text.replaceAll(" ", "").endsWith((look.lines![0]! + look.small!).replaceAll(" ", ""))).toBe(true);
  });
});
