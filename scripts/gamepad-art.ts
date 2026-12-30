// Brings the approved gamepad help drawing over from the mockups (docs/mockups/player/gamepad.js, built there by
// tools/gamepad.mjs) into the library: the drawing itself as an SVG file, art the token rule does not read, and its
// jobs' leaders, dots and label places as plain numbers. Run it again rather than editing either output:
//   node scripts/gamepad-art.ts
import { readFileSync, writeFileSync } from "node:fs";

const source = readFileSync("docs/mockups/player/gamepad.js", "utf8");
const found = /const PAD = (\{.*\});?\s*$/m.exec(source);
if (found?.[1] === undefined) throw new Error("No PAD drawing in docs/mockups/player/gamepad.js");
const pad = JSON.parse(found[1]) as {
  w: number;
  h: number;
  art: string;
  jobs: Record<string, { d: string; dots: string; at: { x: number; y: number; a: string } }>;
  dim: Record<string, string>;
};

writeFileSync("src/lib/ui/art/gamepad.svg", `${pad.art}\n`);
const jobs = Object.fromEntries(
  Object.entries(pad.jobs).map(([job, { d, dots, at }]) => [
    job,
    { d, dots: [...dots.matchAll(/cx="([\d.]+)" cy="([\d.]+)"/g)].map(m => [Number(m[1]), Number(m[2])]), at },
  ]),
);
writeFileSync(
  "src/lib/ui/art/gamepad.ts",
  `// Made by scripts/gamepad-art.ts from docs/mockups/player/gamepad.js: run it again rather than editing this file.\n` +
    `export const pad = ${JSON.stringify({ w: pad.w, h: pad.h, jobs, dim: pad.dim }, null, 2)} as const;\n\n` +
    `export type PadJob = keyof typeof pad.jobs;\n`,
);
console.log(`gamepad art: ${Object.keys(jobs).length} jobs, ${pad.art.length} characters of drawing`);
