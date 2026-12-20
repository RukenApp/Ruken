import { expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { COMMANDS } from "../../packages/ruken/cli.js";

const directory = "packages/ruken/parity";
type Row = { id: string; command: string; mcp: string | null; built: boolean; actions: string[] };
const rows: Row[] = readdirSync(directory).filter(name => name.endsWith(".json") && name !== "not-carried.json")
  .flatMap(name => JSON.parse(readFileSync(join(directory, name), "utf8")));
const exceptions: { action: string; why: string }[] = JSON.parse(readFileSync(join(directory, "not-carried.json"), "utf8"));

it("covers every maker endpoint, form action and game state action", async () => {
  const covered = new Set(rows.flatMap(row => row.actions));
  for (const { action, why } of exceptions) {
    expect(why.length).toBeGreaterThan(0);
    covered.add(action);
  }
  const actions = [];
  for (const folder of ["make", "api/make"]) {
    const root = join("src/routes", folder);
    for (const file of readdirSync(root, { recursive: true, encoding: "utf8" })) {
      if (!/\+(page\.server|server)\.ts$/.test(file)) continue;
      const route = join(folder, dirname(file));
      const module = await import("../../" + join(root, file));
      const methods = Object.keys(module).filter(name => /^[A-Z]+$/.test(name));
      for (const action of [...methods, ...Object.keys(module.actions ?? {})]) actions.push(route + "#" + action);
      if (route === "api/make/[game]/state") {
        const source = readFileSync(join(root, file), "utf8");
        for (const match of source.matchAll(/case "([^"]+)":/g)) actions.push(route + "#" + match[1]);
      }
    }
  }
  expect(actions.length).toBeGreaterThan(30);
  expect(actions.filter(action => !covered.has(action))).toEqual([]);
  const pending = new Set([
    "reviews", "reviews-answer", "reviews-report", "talks", "talks-start", "talks-pin", "talks-close", "talks-report",
  ]);
  for (const row of rows) {
    if (row.built === false && pending.delete(row.id)) continue;
    expect(row.built).toBe(true);
    expect(COMMANDS.some(command => command.name === row.command.split(" ")[0]), row.command).toBe(true);
  }
});

it("offers exactly the parity tools over stdio", () => {
  const reply = execFileSync("node", ["packages/ruken/bin.js", "mcp"], {
    input: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n', encoding: "utf8",
  });
  const tools = JSON.parse(reply).result.tools.map((tool: { name: string }) => tool.name);
  expect(tools.sort()).toEqual([...new Set(rows.map(row => row.mcp).filter(Boolean))].sort());
  for (const command of ["agree", "throw-away", "page take-down"])
    expect(rows.find(row => row.command === command)?.mcp).toBeNull();
});
