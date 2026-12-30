// The name test (spec 2026-12-12, criterion 2): every block, card and machine the map names exists by that name,
// exported from src/lib/ui/index.ts or as a machine in src/lib/machines/, with a story in the catalogue. Names come from
// components.md sections 2 to 9 and the page files' "Shared:" lines, read as the spec says. Until B3 it checks only the
// names of the units built so far (UNIT below); a later unit moves UNIT on, and B3 checks everything.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const UNIT: "B1" | "B2" | "B3" = "B3";

const MAP = "docs/superpowers/map";
const map = readFileSync(join(MAP, "components.md"), "utf8");

/** The text of one numbered section of components.md. */
function section(number: number): string {
  const start = map.indexOf(`\n## ${number}. `);
  const end = map.indexOf("\n## ", start + 1);
  return map.slice(start, end === -1 ? undefined : end);
}

/** Splits a run of names on ", " and " and ", as the spec reads them. */
const split = (text: string) =>
  text
    .split(/, | and /)
    .map(name => name.trim())
    .filter(Boolean);

/** A bold name with a comma and a lower-case word after it is a variant of the name before the comma. */
function boldNames(text: string): string[] {
  return [...text.matchAll(/\*\*([^*]+)\*\*/g)].flatMap(m => {
    const bold = m[1] ?? "";
    if (/^[A-Z]\w*, [a-z]/.test(bold)) return [bold.split(",")[0] ?? bold];
    return split(bold);
  });
}

// "Card on glass" has no comma and is a variant of Card; "Moves" in section 8 is a rule, not a block.
const VARIANTS: Record<string, string> = { "Card on glass": "Card" };
const NOT_BLOCKS = new Set(["Moves"]);

const ALIASES: Record<string, string> = {
  ShowMore: "LoadMore",
  CodeField: "CodeBoxes",
  CountryPicker: "PickerList",
  DayPicker: "Calendar",
};

// Words in "Shared:" lines that are prose, not names (each with where it comes from).
const PROSE = new Set([
  "No", // play.md: "Switch-like Yes and No", the Play card's two answers drawn like a Switch
]);

const blockNames = new Set<string>();
for (const number of [2, 3, 4, 5, 6, 7, 8])
  for (const name of boldNames(section(number))) {
    const named = VARIANTS[name] ?? name;
    if (!NOT_BLOCKS.has(named)) blockNames.add(named);
  }

const machineNames = [...section(9).matchAll(/^### ([^:\n]+)/gm)].map(m => (m[1] ?? "").trim());

for (const file of readdirSync(MAP).filter(name => name.endsWith(".md"))) {
  const line = /^Shared: (.+)$/m.exec(readFileSync(join(MAP, file), "utf8"))?.[1];
  if (line === undefined) continue;
  for (const piece of split(line.replace(/\([^)]*\)/g, "").replace(/\.$/, ""))) {
    const first = piece.split(/[\s-]/)[0] ?? "";
    if (!/^[A-Z][A-Za-z]+$/.test(first) || PROSE.has(first)) continue;
    blockNames.add(ALIASES[first] ?? first);
  }
}

// What each unit builds (spec "Plan"); a name in neither B1 nor B2 is B3's.
const B1 = new Set([
  ...boldNames(section(2)),
  ...boldNames(section(4)),
  ...boldNames(section(8)).filter(name => name !== "GamepadKeyboard" && !NOT_BLOCKS.has(name)),
  "Card",
  "ConfirmCard",
  "GamepadHelpCard",
]);
const B2 = new Set([...boldNames(section(5)), "PriceList"]);
const unitOf = (name: string) => (B1.has(name) ? "B1" : B2.has(name) ? "B2" : "B3");
const due = (name: string) => unitOf(name) <= UNIT;

const exported = new Set(
  [...readFileSync("src/lib/ui/index.ts", "utf8").matchAll(/export \{ default as (\w+) \}/g)].map(m => m[1]),
);
const stories = readdirSync("src/stories")
  .filter(name => name.endsWith(".stories.svelte"))
  .flatMap(name =>
    [...readFileSync(join("src/stories", name), "utf8").matchAll(/<Story[^>]* name="([^"]+)"/g)].map(m => m[1] ?? ""),
  );
const machineFiles = new Set(readdirSync("src/lib/machines").map(name => name.replace(/\.ts$/, "")));

describe("every name the map gives", () => {
  test("is read from the map at all", () => {
    expect(blockNames.size).toBeGreaterThan(80);
    expect(machineNames).toEqual([
      "Loader",
      "Command",
      "Form",
      "Code",
      "Upload",
      "Check",
      "Payment",
      "Second yes",
      "Player",
    ]);
  });

  test("is a block in the library, with a story", () => {
    const missing = [...blockNames]
      .filter(due)
      .filter(
        name =>
          !exported.has(name) ||
          !stories.some(story => story === name || story.startsWith(`${name},`) || story.startsWith(`${name} `)),
      );
    expect(missing).toEqual([]);
  });

  test("is a machine, for every machine section 9 draws, and the Card machine", () => {
    const missing = [...machineNames, "Card"].filter(name => !machineFiles.has(name.toLowerCase().replace(/ /g, "-")));
    expect(missing).toEqual([]);
  });
});
