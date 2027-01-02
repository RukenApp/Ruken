// A person's photo beside their name: when it shows, and that no screen forgets to ask for it.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "bun:test";
import { faceOf } from "../../../src/features/accounts/face.ts";
import { TestClock } from "../../support/test-clock.ts";

const clock = new TestClock("2026-12-20T12:00:00Z"),
  photoKey = "photos/0123456789abcdef.png",
  grown = new Date("2020-01-01"),
  up = { photoKey, listed: true };

it("shows a grown-up's photo while their page is up, and nobody else's", () => {
  expect(faceOf({ status: "active", adultOn: grown, makerPage: up }, clock)).toBe("/media/" + photoKey);
  for (const person of [
    { status: "pending_deletion", adultOn: grown, makerPage: up },
    { adultOn: null, makerPage: up },
    { adultOn: new Date("2026-12-21"), makerPage: up },
    { adultOn: grown, makerPage: null },
    { adultOn: grown, makerPage: { photoKey, listed: false } },
    { adultOn: grown, makerPage: { photoKey: null, listed: true } },
  ])
    expect(faceOf({ status: "active", ...person }, clock)).toBeNull();
});

/** A reported page keeps its photo under a cover until someone taps it, as it can be the reason for the report. */
const COVERED = "features/staff/PageCase.svelte";

it("gives every picture of a person its photo, on every screen, staff's too", () => {
  const without = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map(file => file.replaceAll("\\", "/"))
    .filter(file => file.endsWith(".svelte") && !file.startsWith("stories/") && file !== COVERED)
    .flatMap(file =>
      [...readFileSync(join("src", file), "utf8").matchAll(/<Face\b(?:[^>{]|\{[^}]*\})*>/g)]
        .filter(([tag]) => !/\ssrc=|\{src\}/.test(tag))
        .map(([tag]) => file + ": " + tag),
    );
  expect(without).toEqual([]);
});
