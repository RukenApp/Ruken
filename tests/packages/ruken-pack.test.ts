import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

it("installs the tarball outside the workspace and runs npx @ruken/cli --help", () => {
  const cwd = mkdtempSync(join(tmpdir(), "ruken-pack-"));
  try {
    const options = { cwd, encoding: "utf8", env: { ...process.env, npm_config_cache: join(cwd, "cache") } } as const;
    const archive = execFileSync("npm", ["pack", "--silent", resolve("packages/ruken")], options).trim();
    writeFileSync(join(cwd, "package.json"), '{"name":"a-maker","private":true}');
    execFileSync("npm", ["install", "--offline", "--no-audit", "--no-fund", join(cwd, archive)], options);
    const help = execFileSync("npx", ["--no-install", "@ruken/cli", "--help"], options);
    expect(help).toContain("npx @ruken/cli sign-in");
    expect(help).toContain("npx @ruken/cli mcp");
    const tools = execFileSync("npx", ["--no-install", "@ruken/cli", "mcp"], {
      ...options,
      input: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n',
    });
    for (const name of ["set_banner", "add_extra", "show_money", "ask_about_money"])
      expect(JSON.parse(tools).result.tools).toContainEqual(expect.objectContaining({ name }));
    expect(help).toContain("npx @ruken/cli video <game> upright|wide <file>");
    const installed = join(cwd, "node_modules", "@ruken", "cli");
    expect(readFileSync(join(installed, "LICENSE"), "utf8")).toBe(readFileSync("packages/ruken/LICENSE", "utf8"));
    const shut =
      /fan[ _-]?clips?|twitch|kick\.com|live[ _-]?streams?|\bstreams\b|streams?[_-](?:list|unlink)|creator[s]?[ _-]?(?:pool|earnings|pay)|money[ /_-]creators/i;
    for (const entry of readdirSync(installed, { recursive: true, withFileTypes: true })) {
      if (entry.isFile())
        expect(entry.name + "\n" + readFileSync(join(entry.parentPath, entry.name), "utf8"), entry.name).not.toMatch(
          shut,
        );
    }
    expect(help + tools).not.toMatch(shut);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}, 60000);
