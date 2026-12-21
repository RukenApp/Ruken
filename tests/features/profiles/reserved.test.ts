import { expect, it } from "bun:test";
import { readdirSync } from "node:fs";
import { RESERVED_HANDLES } from "../../../src/features/profiles/handle.ts";

it("reserves every fixed top-level route as a maker address", () => {
  for (const folder of readdirSync("src/routes", { withFileTypes: true })) {
    if (!folder.isDirectory() || folder.name.includes("[") || folder.name.startsWith("(")) continue;
    expect(RESERVED_HANDLES.has(folder.name), folder.name).toBe(true);
  }
});

it("keeps icon and manifest addresses out of maker handles", () => {
  for (const name of ["icon.svg", "icon.png", "icon-32.png", "apple-touch-icon.png", "favicon.ico", "site.webmanifest"]) {
    expect(RESERVED_HANDLES.has(name), name).toBe(true);
  }
});
