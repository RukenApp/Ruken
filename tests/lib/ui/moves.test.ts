// Animations (owner, 2026-12-29 15:58 UTC): on unless the device asks for less motion, and the switch in Settings wins.
import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { hasOwnMove } from "../../../src/features/shell/own-moves.ts";

const css = readFileSync("src/lib/ui/tokens.css", "utf8");
const lines = (rule: RegExp) =>
  rule
    .exec(css)![1]!
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean);

it("turns the same moves off for the device's wish and for the switch", () => {
  const device = lines(/@media \(prefers-reduced-motion: reduce\) \{\s*:root:not\(\[data-motion="on"\]\) \{([^}]*)\}/);
  expect(lines(/\n:root\[data-motion="off"\] \{([^}]*)\}/)).toEqual(device);
  expect(device).toContain("--moves: 0;");
});

it("turns every named move off but the spinner's", () => {
  const off = lines(/\n:root\[data-motion="off"\] \{([^}]*)\}/).map(line => line.split(":")[0]!);
  const named = [...css.matchAll(/^ {2}(--(?:move|press|hover)-[\w-]+):/gm)].map(found => found[1]!);
  const kept = ["--move-spin", "--move-ease", "--move-spring-ease"];
  expect([...new Set(named)].filter(name => !off.includes(name)).sort()).toEqual(kept.sort());
});

it("leaves the feed's tabs, a game that grows from its clip and one page's own changes to themselves", () => {
  expect(hasOwnMove("/feed", "/feed/followed")).toBe(true);
  expect(hasOwnMove("/g/orbit", "/play/orbit")).toBe(true);
  expect(hasOwnMove("/search", "/search")).toBe(true);
  expect(hasOwnMove("/feed", "/g/orbit")).toBe(false);
  expect(hasOwnMove("/play/orbit", "/g/orbit")).toBe(false);
  expect(hasOwnMove("/settings", "/settings/video")).toBe(false);
});
