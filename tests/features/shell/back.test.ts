import { expect, it } from "bun:test";
import { safeFromPath } from "../../../src/features/shell/back.ts";

it.each([
  null,
  undefined,
  "",
  "feed",
  " /feed",
  "https://evil.com",
  "javascript:alert(1)",
  "//evil.com",
  "///evil.com",
  "/\\evil.com",
  "/a\\b",
  "/%2f%2fevil.com",
  "/%2Fevil.com",
  "/%255cevil.com",
  "/%252Fevil.com",
  "/\t/evil.com",
  "/\r/evil.com",
  "/\n/evil.com",
  "/%00",
  "/%0a",
  "/%7F",
  "/bad%ZZ",
  "/[slug]",
  "/(group)//evil.com",
])("rejects unsafe Back destination %j", raw => {
  expect(safeFromPath(raw)).toBeNull();
});

it.each(["/", "/feed", "/help/topic/playing", "/help?q=100%25", "/help?q=press%20A#buttons", "/privacy?from=%2Fhelp"])(
  "keeps the original local path %s",
  path => {
    expect(safeFromPath(path)).toBe(path);
  },
);
