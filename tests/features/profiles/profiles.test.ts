import { expect, it } from "bun:test";
import { pickProfileWords } from "../../../src/lib/words/profiles/index.ts";
import { validHandle } from "../../../src/features/accounts/accounts.browser.ts";
import { match } from "../../../src/params/at.ts";
import { cleanLinkUrl, linkProblem, readLink, siteNameOf } from "../../../src/features/profiles/links.ts";
import { socialSiteOf } from "../../../src/features/profiles/social.ts";
import { isPhotoKey, photoKeyFor, photoProblem, PHOTO_MAX_BYTES } from "../../../src/features/profiles/photo.ts";
import previews from "../../../src/stories/wada-editor.json";
import { contrast, offeredThemes, pageLook, themes } from "../../../src/features/profiles/themes.ts";
import { readPageDownReason, readPageReport } from "../../../src/features/profiles/page-reports.ts";
import icons from "../../../src/features/profiles/library/social-icons.json";
import sample from "../../../src/stories/wada-2.json";

it("selects profile words by language with an English fallback", () => {
  const english = pickProfileWords("en");
  expect(english.pageReport.title).toBe("Report this page");
  expect(english.makerPage.gameOn("Steam")).toBe("A game on Steam");
  expect(pickProfileWords(["zz", " EN_us "])).toBe(english);
  expect(pickProfileWords("zz")).toBe(english);
});

it("only an @ and a Slice 3 handle can reach the maker route", () => {
  for (const handle of ["one.two-3", "123", "aa", "x".repeat(30), "x".repeat(31), "r-k", ".abc", "a-.b", "a.b", "a@b"])
    expect(match("@" + handle)).toBe(validHandle(handle));
  for (const bad of ["feed", "sign-in", "@", "@ab", "@a..b", "@abc-", "@ABC", "@" + "a".repeat(31)])
    expect(match(bad)).toBe(false);
});

it("keeps parsed HTTPS addresses and rejects credentials, short hosts and oversized input", () => {
  expect(cleanLinkUrl(" HTTPS://EXAMPLE.ORG/a b ")).toBe("https://example.org/a%20b");
  for (const url of [
    "http://a.b",
    "https://x@y.test",
    "https://a:b@c.d",
    "https://localhost",
    "data:,",
    "https://a.b/" + "é".repeat(90),
  ])
    expect(cleanLinkUrl(url)).toBeNull();
  const url = "https://example.org/";
  for (const title of [" ", "a".repeat(61)]) expect(linkProblem({ title, url })).toBeTruthy();
  expect(linkProblem({ title: "a".repeat(60), url: url.padEnd(500, "a") })).toBeNull();
  expect(linkProblem({ title: "name", url: url.padEnd(501, "a") })).toBeTruthy();
  expect(siteNameOf("https://store.steampowered.com/app/1")).toBe("Steam");
  expect(siteNameOf("https://pixel.itch.io/")).toBe("itch.io");
  expect(readLink({ url, title: "Site", kind: "social" })).toEqual({
    problem: "We don't have an icon for that site yet. Add it as a link.",
  });
});

it("recognizes ten sites at host boundaries and has their paths", () => {
  const hosts = [
    "youtube.com",
    "twitch.tv",
    "discord.gg",
    "x.com",
    "bsky.app",
    "instagram.com",
    "tiktok.com",
    "steamcommunity.com",
    "pixel.itch.io",
    "github.com",
  ];
  expect(Object.keys(icons)).toEqual(hosts.map(host => socialSiteOf("https://" + host) ?? ""));
  expect(socialSiteOf("https://notyoutube.com")).toBeNull();
  expect(socialSiteOf("https://github.com.example")).toBeNull();
});

it("offers readable pairs and the catalogue shows a real server palette", () => {
  expect(pageLook(0)).toBeNull();
  expect(pageLook(999)).toBeNull();
  expect(pageLook(2)).toEqual(sample);
  expect(offeredThemes().slice(0, 6)).toEqual(previews);
  for (const theme of themes()) {
    expect(contrast(theme.ground, theme.text)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(theme.button, theme.buttonText)).toBeGreaterThanOrEqual(4.5);
  }
});

it("keeps all five displayed colour pairs readable for every offered theme", () => {
  expect(themes()).toHaveLength(135);
  for (const { id } of themes()) {
    const { text, bg, card, soft, main } = pageLook(id)!;
    for (const [ink, ground] of [
      [text, bg],
      [text, card],
      [soft, bg],
      [soft, card],
      [bg, main],
    ] as const)
      expect(contrast(ink, ground), `Theme ${id}: ${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
  }
});

it("checks all three signatures, key shape and the five MB boundary", () => {
  for (const [contentType, data] of [
    ["image/jpeg", [255, 216, 255]],
    ["image/png", [137, 80, 78, 71, 13, 10, 26, 10]],
    ["image/webp", [82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]],
  ] as const) {
    const bytes = new Uint8Array(PHOTO_MAX_BYTES + 1);
    bytes.set(data);
    expect(isPhotoKey(photoKeyFor("0123456789abcdef", contentType))).toBe(true);
    expect(photoProblem({ contentType, bytes })).toBeTruthy();
    expect(photoProblem({ contentType, bytes: bytes.subarray(0, PHOTO_MAX_BYTES) })).toBeNull();
    expect(photoProblem({ contentType, bytes: bytes.subarray(1) })).toBeTruthy();
  }
  expect(isPhotoKey("photos/../123.jpg")).toBe(false);
});

it("accepts only page reasons and at most 500 characters of plain text", () => {
  for (const reason of [
    "child_harm",
    "private_picture",
    "danger",
    "sexual",
    "hateful",
    "scam",
    "copied",
    "other",
  ] as const)
    expect(readPageReport({ reason, note: "  " })).toEqual({ reason, note: null });
  expect(readPageReport({ reason: "other", note: "🌿".repeat(500) })).toBeTruthy();
  for (const note of [1, "\0", "a".repeat(501)]) expect(readPageReport({ reason: "other", note })).toBeNull();
  expect(readPageReport({ reason: "broken" })).toBeNull();
  // The owner of a page is never told that somebody said it harms a child, so staff can't pick that for them.
  expect(["child_harm", "private_picture", "danger", "broken"].map(readPageDownReason)).toEqual([
    null,
    null,
    null,
    null,
  ]);
  expect(readPageDownReason("copied")).toBe("copied");
});
