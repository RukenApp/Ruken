// The layer rule (build: imports go down, no cycles): shared code under src/lib imports no feature, the machines and the
// gamepad layer are plain TypeScript with no Svelte, so pages and tests can use them anywhere, and the app's own layers
// sit above the library: the server helpers, then the shell feature, then the routes (spec slice 1, step 5). Routes never
// touch Prisma, and only the composition root knows Cloudflare (REVIEW.md; spec section 11).
import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { presses } from "./features/staff/presses.ts";
import { NOT_BUILT } from "./features/staff/presses/row.ts";

/** The layers, lowest first: a file may import only from its own layer or one below it. */
const LAYERS = [
  "src/lib/machines",
  "src/lib/pad",
  "src/lib/words",
  "src/lib/ui",
  "src/lib/files",
  "src/lib/server",
  "src/features/shell",
  "src/features/record",
  "src/features/accounts",
  "src/features/membership",
  "src/features/people",
  "src/features/games",
  "src/features/play",
  "src/features/actions",
  "src/features/sends",
  "src/features/feed",
  "src/features/gamefiles",
  "src/features/checks",
  "src/features/profiles",
  "src/features/playtest",
  "src/features/reviews",
  "src/features/talks",
  "src/features/gethelp",
  "src/features/inbox",
  "src/features/you",
  "src/features/studio",
  "src/features/staff",
  "src/features/pages",
  "src/routes",
] as const;

const BARRELS = [
  "record", "accounts", "membership", "people", "games", "play", "actions", "sends", "feed", "gamefiles",
  "checks", "profiles", "playtest", "reviews", "talks", "gethelp", "inbox", "you", "studio", "staff",
];

/** Prisma's own code, generated or not, and the one file that holds the request's client. */
const PRISMA = /(^@prisma\/|^prisma$|generated\/prisma|server\/db(\.ts)?$|^pg$)/;

function files(dir: string, extensions = /\.(ts|svelte)$/): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "generated") return [];
    return statSync(path).isDirectory() ? files(path, extensions) : extensions.test(name) ? [path] : [];
  });
}

const imports = (path: string) =>
  [...readFileSync(path, "utf8").matchAll(/import\s*["']([^"']+)["']|(?:import|export)[^"']*?from\s+["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']/g)].map(
    (m) => m[1] ?? m[2] ?? m[3] ?? "",
  );

const staticImports = (path: string) =>
  [...readFileSync(path, "utf8").matchAll(/import\s*["']([^"']+)["']|(?:import|export)(?!\s*\()[^"']*?from\s+["']([^"']+)["']/g)]
    .map(m => m[1] ?? m[2]!);

/** Where an import lands, as a path from the repo root: relative imports and SvelteKit's $lib alias. */
function target(path: string, from: string): string | undefined {
  if (from.startsWith(".")) return join(path, "..", from);
  if (from === "$lib" || from.startsWith("$lib/")) return join("src/lib", from.slice("$lib".length));
  return undefined;
}

describe("the layer rule", () => {
  it("the PRIVATE contract imports only its four files and the Temporal polyfill", () => {
    const contract = new Set([
      "src/lib/clock.ts",
      "src/lib/random.ts",
      "src/features/feed/ranker.ts",
      "src/features/feed/public-ranker.ts",
    ]);
    const wrong: string[] = [];
    for (const path of contract) {
      const { importedFiles } = ts.preProcessFile(readFileSync(path, "utf8"), true, true);
      for (const { fileName: from } of importedFiles) {
        if (from === "@js-temporal/polyfill") continue;
        if (!from.startsWith(".") || !contract.has(join(path, "..", from))) wrong.push(`${path} -> ${from}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("the encoder object depends only on Workers, ladders and file storage", () => {
    const path = "cloudflare/encoder/durable-object.ts";
    expect(imports(path).filter((from) => {
      const to = target(path, from);
      return from !== "cloudflare:workers" && to !== "src/features/games/ladders.ts" && !to?.startsWith("src/lib/files/");
    })).toEqual([]);
  });

  it("the games Worker reaches only the gate, pass and file helpers", () => {
    const visited = new Set<string>();
    function visit(path: string) {
      if (visited.has(path)) return;
      visited.add(path);
      for (const { fileName: from } of ts.preProcessFile(readFileSync(path, "utf8"), true, true).importedFiles) {
        if (path === "src/features/play/pass.ts" && from === "node:crypto") continue;
        const to = target(path, from);
        expect(to, path + " -> " + from).toMatch(/^src\/(features\/play\/(gate|pass)\.ts$|lib\/files\/)/);
        if (to) visit(to);
      }
    }
    visit("cloudflare/games/worker.ts");
  });

  it("src/lib imports no feature", () => {
    const wrong = files("src/lib").flatMap((path) =>
      imports(path)
        .filter((from) => from.includes("features/"))
        .map((from) => `${path} -> ${from}`),
    );
    expect(wrong).toEqual([]);
  });

  it.each(["src/lib/machines", "src/lib/pad", "src/lib/words", "src/lib/files"])("%s has no Svelte in it", (dir) => {
    const wrong = files(dir).flatMap((path) =>
      imports(path)
        .filter((from) => from === "svelte" || from.startsWith("svelte/") || from.endsWith(".svelte"))
        .map((from) => `${path} -> ${from}`),
    );
    expect(wrong).toEqual([]);
  });

  it("each library layer imports only from itself or the layers below it", () => {
    const layerOf = (path: string) => LAYERS.findIndex((layer) => path.startsWith(layer + "/"));
    const wrong: string[] = [];
    for (const [index, layer] of LAYERS.entries())
      for (const path of files(layer))
        for (const from of imports(path)) {
          const to = target(path, from);
          if (to === undefined) continue;
          const at = layerOf(to);
          if (at > index) wrong.push(`${path} -> ${to}`);
        }
    expect(wrong).toEqual([]);
  });

  it("only feature repositories outside shell, pages and you, and staff's store, may reach Prisma or the database client", () => {
    const wrong = [...files("src/routes"), ...files("src/features")].flatMap((path) =>
      imports(path)
        .filter((from) => PRISMA.test(from))
        .filter((from) => !/^src\/features\/(?:(?!shell\/|pages\/|you\/|staff\/)[^/]+\/repository|staff\/store\/[^/]+)\.ts$/.test(path) ||
          !/(generated\/prisma|lib\/server\/db(\.ts)?$)/.test(from))
        .map((from) => `${path} -> ${from}`),
    );
    expect(wrong).toEqual([]);
  });

  it.each(BARRELS)("other features and routes use the %s barrels", (name) => {
    const dir = `src/features/${name}/`;
    const wrong: string[] = [];
    for (const path of files("src")) {
      if (path.startsWith(dir)) continue;
      for (const from of imports(path)) {
        const to = target(path, from);
        if (to?.startsWith(dir) && ![dir + name + ".ts", dir + name + ".browser.ts"].includes(to))
          wrong.push(`${path} -> ${to}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("only the composition root reads the platform's env or names a binding", () => {
    // The staff AI and the checks have no vendor yet. The names their secrets will take are held for the root now.
    const BINDING = /\bplatform\??\.env\b|\b(GITHUB_APP_(?:ID|SLUG|CLIENT_ID|CLIENT_SECRET|PRIVATE_KEY)|(?:GEMINI|ANTHROPIC|PICTURE_CHECK|LINK_CHECK)_API_KEY|HYPERDRIVE|GAME_FILES|MEDIA|ENCODER|PRIVATE|ASSETS)\b|cloudflare:workers/;
    const wrong = files("src")
      // Type declarations name nothing at run time (src/cloudflare.d.ts types Cloudflare's module for the root).
      .filter((path) => path !== join("src/lib/server/root.ts") && !path.endsWith(".d.ts"))
      .flatMap((path) =>
        readFileSync(path, "utf8")
          .split("\n")
          // V1's pinned comment describes the binding without reading it.
          .filter((line) => path !== "src/features/feed/ranker.ts" ||
            line !== "// reached by the `PRIVATE` binding; when that is missing, slow or broken the open ranker (public-ranker.ts) answers")
          .filter((line) => BINDING.test(line))
          .map((line) => `${path}: ${line.trim()}`),
      );
    expect(wrong).toEqual([]);
    // SvelteKit 3 has no `platform.env`: the root reads the request's bindings from Cloudflare's module.
    expect(readFileSync("src/lib/server/root.ts", "utf8")).toContain('from "cloudflare:workers"');
  });
});

it.each(["feed", "play"])("%s receives playtest state from routes only", name => {
  for (const path of files("src/features/" + name))
    for (const from of imports(path)) expect(target(path, from) ?? "", path).not.toStartWith("src/features/playtest/");
});

const outsideFeed = /^src\/(?:features\/(?:people\/.*\.svelte$|you\/)|lib\/words\/people\/)/;

it.each(BARRELS)("the %s browser barrel cannot reach server code, repositories or Prisma", (name) => {
  const source = new Set(files("src"));
  const visited = new Set<string>();
  function visit(path: string) {
    if (visited.has(path)) return;
    if (name === "feed") expect(path).not.toMatch(outsideFeed);
    if (name === "feed") expect(path).not.toStartWith("src/features/playtest/");
    visited.add(path);
    if (name === "feed") expect(path).not.toMatch(/^src\/(features\/(profiles|checks|studio|staff|record|pages|inbox|gethelp)|lib\/words\/(maker|staff|site|legal|help|inbox|gethelp))\//);
    for (const from of imports(path)) {
      const to = target(path, from);
      expect(PRISMA.test(from) || /(^|\/)repository(\.ts)?$|^src\/lib\/server\//.test(to ?? ""), path + " -> " + from).toBe(false);
      if (!to) continue;
      const next = [to, to + ".ts", to + "/index.ts"].find((file) => source.has(file));
      if (next) visit(next);
    }
  }
  visit(`src/features/${name}/${name}.browser.ts`);
  if (name === "feed") expect([...visited].filter(path => path.startsWith("src/features/gamefiles/"))).toEqual([]);
});

it("keeps tap-only cards and their words out of the feed's first load", () => {
  const source = new Set(files("src"));
  const visited = new Set<string>();
  const card = /^src\/(?:features\/(?:feed\/TasteCard|actions\/PostReport)|lib\/ui\/(?:ShareCard|ReportCard))\.svelte$/;
  function visit(path: string) {
    if (visited.has(path)) return;
    visited.add(path);
    expect(path).not.toMatch(/^src\/(?:features\/(?:sends|reviews|talks|you|pages|inbox|gethelp|staff|record)|lib\/words\/(?:actions|sends|gamepage|reviews|talks|you|site|legal|help|inbox|gethelp|staff))\//);
    expect(path).not.toMatch(outsideFeed);
    for (const from of staticImports(path)) {
      const to = target(path, from);
      if (!to) continue;
      // Unit D moves the original ShareCard import behind a tap when it adds TasteCard.
      const existingShare = !source.has("src/features/feed/TasteCard.svelte") &&
        path === "src/features/feed/FeedScreen.svelte" && from === "../../lib/ui/ShareCard.svelte";
      expect(to, path).not.toMatch(/\/(?:InboxScreen|InboxRow|AlertsPage|HelpCard|HelpThread)\.svelte$/);
      if (!existingShare) expect(to, path).not.toMatch(card);
      const next = [to, to + ".ts", to + "/index.ts"].find(file => source.has(file));
      if (next) visit(next);
    }
  }
  visit("src/features/feed/feed.browser.ts");
  visit("src/routes/+layout.svelte");
  visit("src/routes/feed/+layout.svelte");
  visit("src/routes/feed/+page.svelte");
});

it("only repositories import receipted or recordOutcomes", () => {
  for (const path of files("src")) {
    if (path.endsWith("/repository.ts")) continue;
    const source = readFileSync(path, "utf8");
    expect(source, path).not.toMatch(/\bimport\s*(?:type\s+)?(?:(?:receipted|recordOutcomes)\b|(?:\w+\s*,\s*)?\{[^}]*\b(?:receipted|recordOutcomes)\b)/);
    if (imports(path).some(from => target(path, from) === "src/features/actions/actions.ts"))
      expect(source, path).not.toMatch(/\.\s*(?:receipted|recordOutcomes)\b|\{[^}]*\b(?:receipted|recordOutcomes)\b[^}]*\}\s*=\s*(?:await\s+)?import\(/);
  }
});

it("only actions and accounts write User.feedPersonal and User.feedResetAt", () => {
  for (const path of files("src")) {
    if (/^src\/features\/(actions|accounts)\/repository\.ts$/.test(path)) continue;
    const source = readFileSync(path, "utf8");
    if (!/\b(feedPersonal|feedResetAt)\b/.test(source)) continue;
    expect(source, path).not.toMatch(/(?:UPDATE|INSERT INTO)\s+"User"[^;`]*"(?:feedPersonal|feedResetAt)"/i);
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
    function check(node: ts.Node) {
      if (ts.isCallExpression(node) && /\.user\.(?:update|create|upsert)/.test(node.expression.getText(file))) {
        for (const arg of node.arguments)
          if (ts.isObjectLiteralExpression(arg))
            for (const field of arg.properties)
              if (field.name && /^(data|create|update)$/.test(field.name.getText(file)))
                expect(field.getText(file), path).not.toMatch(/\b(feedPersonal|feedResetAt)\b/);
      }
      ts.forEachChild(node, check);
    }
    check(file);
  }
});

it("keeps the id, post and limit matchers independent of feature imports during server routing", async () => {
  const { params } = await import("../src/params/index.ts");
  for (const name of ["id", "post", "limit"] as const) expect(imports(`src/params/${name}.ts`)).toEqual([]);
  const id = "a" + "1".repeat(23);
  expect(params.id["~standard"].validate(id)).toEqual({ value: id });
  for (const bad of [id.slice(1), id + "0", id.toUpperCase(), "1" + id.slice(1), "seed-game-orbit"])
    expect(params.id["~standard"].validate(bad)).toHaveProperty("issues");
  for (const kind of ["review", "answer", "talk", "reply"])
    expect(params.post["~standard"].validate(kind)).toEqual({ value: kind });
  for (const kind of ["block", "mute", "restrict"])
    expect(params.limit["~standard"].validate(kind)).toEqual({ value: kind });
  for (const bad of ["Block", "blocks", "unmute", ""])
    expect(params.limit["~standard"].validate(bad)).toHaveProperty("issues");
  expect(params.post["~standard"].validate("other")).toHaveProperty("issues");
});

const sourceFiles = files("src", /\.(?:[cm]?[jt]sx?|svelte|html|css|json|txt)$/);

it("only the request hook, locals type and settings may name the deletion wait", () => {
  const allowed = ["src/hooks.server.ts", "src/app.d.ts", "src/routes/settings/+page.server.ts"];
  expect(sourceFiles.filter(path => !allowed.includes(path) && /\bpendingDeletion\b/.test(readFileSync(path, "utf8")))).toEqual([]);
});

it("the accounts country table is the only country list", () => {
  expect(sourceFiles.filter(path => {
    if (path === "src/features/accounts/countries.ts") return false;
    const source = readFileSync(path, "utf8");
    return /\b(?:const|let|var)\s+\w*countries\s*(?::[^=;]+)?=\s*(?:\[|\{|new (?:Map|Set))/i.test(source) ||
      /(?:["']?code["']?\s*:\s*["'][A-Z]{2}["'][^}]*}\s*,\s*{[^}]*["']?code["']?\s*:\s*["'][A-Z]{2}["'])/.test(source) ||
      /["']?dialing["']?\s*:\s*["']\+\d/.test(source) ||
      /\[\s*["'][A-Z]{2}["']\s*,\s*["'][A-Z]{2}["']/.test(source);
  })).toEqual([]);
});

it("imports UI components directly, never through the folder or index", () => {
  const wrong: string[] = [];
  for (const path of sourceFiles) {
    for (const from of imports(path)) {
      const to = target(path, from) ?? from;
      if (/^\/?(?:src\/)?lib\/ui(?:\/index(?:\.[jt]s)?)?\/?$/.test(to))
        wrong.push(`${path} -> ${from}`);
    }
  }
  expect(wrong).toEqual([]);
});

it("checks address shapes before queries and requires a strict Origin check on each browser API mutation", () => {
  // sendBeacon authenticates a beat only with the play token in its body.
  const beat = "src/routes/api/play/beat/+server.ts";
  expect(readFileSync(beat, "utf8")).not.toMatch(/\b(locals|cookies)\b/);
  const handler = /^(GET|HEAD|OPTIONS|POST|PUT|PATCH|DELETE|fallback)$/;
  const mutation = /^(POST|PUT|PATCH|DELETE|fallback)$/;
  function hasCallAwaitOrNew(node: ts.Node): boolean {
    return ts.isCallExpression(node) || ts.isAwaitExpression(node) || ts.isNewExpression(node) ||
      !!ts.forEachChild(node, hasCallAwaitOrNew);
  }
  const strict = /^request\.headers\.get\(["']origin["']\)\s*!==\s*url\.origin$/;
  const forbidden = /^return new Response\(null,\s*\{\s*status:\s*403\s*}\)/;
  const uncachedForbidden = /^return new Response\(null,\s*\{\s*status:\s*403,\s*headers: noStore\s*}\)/;
  const older = new Set([
    "POST accounts/age-check/fake", "POST accounts/age-check/start", "POST accounts/country-waitlist",
    "POST accounts/getting-in", "POST accounts/parent-ask", "DELETE accounts/parent-ask", "POST accounts/settings",
    "POST make/new", "POST make/[game]/answers", "POST make/[game]/branches", "POST make/[game]/send", "POST make/[game]/state",
    "POST make/[game]/clips/[shape]", "DELETE make/[game]/clips/[shape]", "POST make/[game]/pictures", "DELETE make/[game]/pictures",
    "POST make/[game]/playtesters", "PATCH make/[game]/playtesters", "DELETE make/[game]/playtesters",
    "POST make/[game]/updates", "PATCH make/[game]/updates", "DELETE make/[game]/updates",
    "POST membership/checkout", "POST pages/[handle]/report", "DELETE pages/[handle]/report",
    "POST play/load-failed", "POST playtest/[slug]", "DELETE playtest/[slug]",
  ]);
  expect(older.size).toBe(28);
  // Existing playtest and page handlers, and staff and v1 handlers using shared dispatch.
  const existing = new Set([
    "api/playtest/[slug]", "api/pages/[handle]/report", "api/staff/games/[slug]", "api/staff/reports/[slug]",
    "api/v1/games/[game]/playtesters/[handle]",
  ]);
  for (const path of files("src/routes", /^\+server\.ts$/)) {
    const route = path.slice("src/routes/".length, -"/+server.ts".length);
    const origin = route.startsWith("api/") && path !== beat && !/^api\/(v1|auth|test-sink)\//.test(route);
    const param = !existing.has(route) && route.match(/\[(slug|handle)\]/)?.[1];
    if (!origin && !param) continue;
    const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest);
    function check(method: string, body: ts.Node | undefined) {
      if (param && handler.test(method)) {
        const shape = param === "slug" ? /^slugProblem\(params\.slug\)$/ : /^!validHandle\(params\.handle\)$/;
        const statements = body && ts.isBlock(body) ? body.statements : [];
        const index = statements.findIndex(s => ts.isIfStatement(s) && shape.test(s.expression.getText(file)) &&
          ts.isReturnStatement(s.thenStatement) && /\b404\b/.test(s.thenStatement.getText(file)));
        expect(index, `${path} ${method} needs a ${param} guard`).toBeGreaterThanOrEqual(0);
        for (const statement of statements.slice(0, index))
          expect(statement.getText(file), path).not.toMatch(/\bawait\b|\bparams\b|\b(?:slug|handle)\b/);
      }
      if (!origin || !mutation.test(method)) return;
      const guard = body && ts.isBlock(body) && body.statements.find(statement => {
        if (!ts.isVariableStatement(statement)) return true;
        expect(hasCallAwaitOrNew(statement), `${path} ${method} before Origin check`).toBe(false);
        return false;
      });
      const legacy = older.has(`${method} ${route.slice(4)}`);
      if (!guard || !ts.isIfStatement(guard)) throw new Error(`${path} ${method} needs an Origin guard`);
      const condition = guard.expression.getText(file);
      const response = guard.thenStatement.getText(file);
      expect(route === "api/accounts/settings" && method === "POST" ? condition.replace(/^!viewer \|\| /, "") : condition, path)
        .toMatch(strict);
      expect(uncachedForbidden.test(response) || (legacy && forbidden.test(response)), `${path} ${method}`).toBe(true);
    }
    for (const statement of file.statements) {
      if (ts.isExportDeclaration(statement)) {
        // A re-export would put the check outside the handler being inspected.
        const clause = statement.exportClause;
        expect(clause && ts.isNamedExports(clause) && clause.elements.every(e =>
          !(origin && mutation.test(e.name.text)) && !(param && handler.test(e.name.text))), path).toBe(true);
      }
      if (!ts.canHaveModifiers(statement) || !ts.getModifiers(statement)?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
      if (ts.isFunctionDeclaration(statement)) check(statement.name?.text ?? "", statement.body);
      if (ts.isVariableStatement(statement)) {
        for (const { name, initializer } of statement.declarationList.declarations) {
          expect(ts.isIdentifier(name), path).toBe(true);
          const fn = initializer && (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer));
          check(name.getText(file), fn ? initializer.body : undefined);
        }
      }
    }
  }
});

it("keeps SvelteKit's origin protection for form actions", () => {
  // SvelteKit 3 is configured in vite.config.ts in this app.
  const configs = readdirSync(".").filter(name => /^(vite|svelte)\.config\.[cm]?[jt]s$/.test(name));
  expect(configs.length).toBeGreaterThan(0);
  for (const path of configs)
    expect(readFileSync(path, "utf8"), path).not.toMatch(/\b(checkOrigin|csrf)\b["']?\s*:\s*false\b|\btrustedOrigins\b/);
});

it("keeps reading-page words inside pages, routes and their stories", () => {
  for (const path of sourceFiles) {
    if (/^src\/(features\/pages|routes|stories)\//.test(path)) continue;
    for (const from of imports(path)) {
      const to = target(path, from);
      if (to && /^src\/lib\/words\/(site|legal|help)(\/|$)/.test(to))
        expect(path, path + " -> " + from).toStartWith(to.split("/").slice(0, 4).join("/") + "/");
    }
  }
});

it("keeps address, help and wall decisions independent of network, clock and database", () => {
  const source = new Set(files("src"));
  const seen = new Set<string>();
  function visit(path: string): void {
    if (seen.has(path)) return;
    seen.add(path);
    expect(path).not.toMatch(/\/server\/|\/(clock|repository)\.ts$|generated\/prisma/);
    expect(readFileSync(path, "utf8"), path).not.toMatch(/\b(fetch|XMLHttpRequest|WebSocket|Date\.now|performance\.now|setTimeout|setInterval)\s*\(|new Date\(\s*\)/);
    for (const from of imports(path)) {
      const to = target(path, from);
      const next = [to, to + ".ts", to + "/index.ts"].find(file => file && source.has(file));
      expect(next, path + " -> " + from).toBeDefined();
      if (next) visit(next);
    }
  }
  for (const path of source)
    if (/^src\/features\/(shell\/(host|old-addresses|back)|pages\/(help\/(articles|search)|landing\/wall))\.ts$/.test(path)) visit(path);
});

it("keeps every matcher free of dependencies on the feed's first load", () => {
  const matchers = files("src/params");
  for (const path of matchers) {
    if (path === "src/params/index.ts") {
      for (const from of imports(path)) {
        if (from === "@sveltejs/kit/params") continue;
        expect(from).toMatch(/^\.\/(?!index\.ts$)[\w-]+\.ts$/);
        expect(matchers).toContain(target(path, from)!);
      }
    } else if (path === "src/params/question.ts") {
      expect(imports(path)).toEqual(["../features/games/games.browser.ts"]);
      expect(readFileSync(path, "utf8")).toContain('import type { QuestionId } from "../features/games/games.browser.ts"');
    } else expect(imports(path), path).toEqual([]);
  }
});

it("allows only static public GitHub links in site and help words", () => {
  for (const path of sourceFiles) {
    if (path.endsWith("-LICENSE.txt") || path === "src/features/profiles/social.ts" ||
      /^src\/features\/gamefiles\/github[^/]*\.ts$/.test(path)) continue;
    let source = readFileSync(path, "utf8");
    if (/^src\/lib\/words\/(site|help)\//.test(path)) {
      expect(source, path).not.toMatch(/api\.github\.com|\bfetch\b/i);
      source = source.replace(/(["'])https:\/\/github\.com\/[\w./#?-]*\1/g, "");
    }
    expect(source, path).not.toMatch(/\bgithub\.com\b/i);
  }
});

it("the fake GitHub adapter is reachable only through the nonproduction branch", async () => {
  expect(sourceFiles.filter(path => imports(path).some(from => from.includes("fake-github"))))
    .toEqual(["src/features/gamefiles/github.ts"]);
  const { githubOf } = await import("../src/features/gamefiles/github.ts");
  const auth = { production: true, secret: "synthetic", baseURL: "https://example.test" };
  const github = { appId: "app", appSlug: "app", clientId: "client", clientSecret: "secret", privateKey: "invalid" };
  for (const key of Object.keys(github)) {
    await expect(githubOf({ auth, github: { ...github, [key]: "" } })).rejects.toMatchObject({ status: 503 });
  }
  await expect(githubOf({ auth, github: null })).rejects.toMatchObject({ status: 503 });
  const real = await githubOf({ auth, github });
  expect(real.address("state", false)).toStartWith("https://github.com/login/oauth/authorize?");
  expect(real.address("state", true)).toStartWith("https://github.com/apps/app/installations/new?");
  await expect(real.installationOf("preview-maker/sample-game")).rejects.toMatchObject({ status: 503 });
});

it("allows only the preview encoder branch to construct the fake", async () => {
  expect(files("src").filter(path => imports(path).some(name => name.includes("fake-encoder"))))
    .toEqual(["src/features/games/clips.ts"]);
  const { encoderOf } = await import("../src/features/games/clips.ts");
  const real = { stream: async () => {} };
  const root = { auth: { production: true }, encoder: real };
  expect(encoderOf(root as never)).toBe(real);
  expect(() => encoderOf({ ...root, encoder: null } as never)).toThrow();
  expect(encoderOf({ ...root, auth: { production: false } } as never)).not.toBe(real);
});

it("the shell and menu get the bell count as data", () => {
  for (const path of [...files("src/features/shell"), "src/lib/ui/MenuBar.svelte"])
    for (const from of imports(path))
      expect(target(path, from) ?? from, path).not.toMatch(/(^|\/)features\/inbox(\/|$)/);
});

it("keeps the notice query private and inbox writes on InboxState", () => {
  const repository = "src/features/inbox/repository.ts";
  for (const path of sourceFiles) {
    const source = readFileSync(path, "utf8");
    if (path !== repository) {
      expect(source, path).not.toMatch(/\bnoticeRows\b/);
      continue;
    }
    for (const match of source.matchAll(/\b(\w+)\s*\.\s*(?:create|update|upsert|delete)(?:Many)?(?:AndReturn)?\s*\(/g))
      expect(match[1], match[0]).toBe("inboxState");
    for (const match of source.matchAll(/\b(?:INSERT\s+INTO|UPDATE(?!\s+SET\b)|DELETE\s+FROM)\s+(?:ONLY\s+)?(?:["\w]+\.)?"?(\w+)/gi))
      expect(match[1], match[0]).toBe("InboxState");
  }
});

it("keeps escalation out until Slice 11", () => {
  for (const path of sourceFiles)
    expect(readFileSync(path, "utf8"), path).not.toMatch(/Ask Ruken|Pass it to Ruken/);
});

it("keeps people below games with only accounts and library dependencies", () => {
  expect(BARRELS).toContain("people");
  const index = LAYERS.indexOf("src/features/people");
  expect(LAYERS[index - 1]).toBe("src/features/membership");
  expect(LAYERS[index + 1]).toBe("src/features/games");
  for (const path of files("src/features/people")) for (const from of imports(path)) {
    const to = target(path, from);
    if (to) expect(to, path).toMatch(/^src\/(?:lib|features\/(?:accounts|people))\//);
  }
});

it("only the people repository accesses limits and friend settings outside account purge", () => {
  for (const path of sourceFiles) {
    if (path === "src/features/people/repository.ts") continue;
    let source = readFileSync(path, "utf8");
    if (path === "src/features/accounts/repository.ts")
      source = source.replace(/^export function finishDeletion\([\s\S]*?^}/m, purge =>
        purge.replace(/\btx\.(personLimit|friendSettings)\.deleteMany\s*\(/g, ""));
    expect(source.match(/\b(?:[Pp]ersonLimit|[Ff]riendSettings)\b/g), path).toBeNull();
  }
});

it("classifies every repository and tracks adoption of the people rule", () => {
  const showing = ["actions", "feed", "gethelp", "inbox", "profiles", "reviews", "sends", "talks"];
  const exceptions = {
    accounts: "Own account and purge",
    checks: "Staff and Studio views are unfiltered",
    gamefiles: "Game files only",
    games: "Maker credits remain visible",
    membership: "Own membership",
    people: "Owns the rule",
    play: "Own sessions",
    playtest: "Studio view of the maker's own playtesters",
    record: "Staff-only lines",
    staff: "Staff views are unfiltered, as section 2.2 of Slice 7 rules",
  };
  expect(files("src/features", /^repository\.ts$/).sort()).toEqual(
    [...showing, ...Object.keys(exceptions)].map(name => "src/features/" + name + "/repository.ts").sort(),
  );
  for (const name of showing) {
    const path = "src/features/" + name + "/repository.ts";
    const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest);
    const usesRule = file.statements.some(node => ts.isImportDeclaration(node) &&
      node.importClause && !node.importClause.isTypeOnly && ts.isStringLiteral(node.moduleSpecifier) &&
      target(path, node.moduleSpecifier.text) === "src/features/people/people.ts" &&
      (node.importClause.name || (node.importClause.namedBindings &&
        (ts.isNamespaceImport(node.importClause.namedBindings) ||
          node.importClause.namedBindings.elements.some(binding => !binding.isTypeOnly)))));
    expect(usesRule, path).toBe(true);
  }
});

it("keeps the video choice on device and the reverse block private", () => {
  for (const path of sourceFiles) {
    const source = readFileSync(path, "utf8");
    if (path !== "src/lib/files/video-quality.ts" && path !== "src/features/pages/legal/cookies.ts")
      expect(source.includes("rk_video_quality"), path).toBe(false);
    if (path.startsWith("src/routes/") || path.endsWith(".svelte"))
      expect(source.includes("blockedMe"), path).toBe(false);
  }
});

/** A TypeScript file with its comments left out, so a rule about code does not catch a word of prose. */
function code(path: string): string {
  const source = readFileSync(path, "utf8");
  return path.endsWith(".ts")
    ? ts.createPrinter({ removeComments: true }).printFile(ts.createSourceFile(path, source, ts.ScriptTarget.Latest))
    : source;
}

const within = (dir: string) => (path: string, from: string) => (target(path, from) ?? from).startsWith(dir);

it("keeps the record directly above the shell, with only library dependencies", () => {
  expect(BARRELS).toContain("record");
  const index = LAYERS.indexOf("src/features/record");
  expect(LAYERS[index - 1]).toBe("src/features/shell");
  expect(LAYERS[index + 1]).toBe("src/features/accounts");
  for (const path of files("src/features/record")) for (const from of imports(path))
    expect(within("src/lib/")(path, from) || within("src/features/record/")(path, from), path + " -> " + from).toBe(true);
});

it("only the record's repository names a record line or an AI call, and it only adds and reads them", () => {
  const repository = "src/features/record/repository.ts";
  for (const path of sourceFiles) {
    const source = code(path);
    if (path !== repository) {
      expect(source.match(/\b(?:StaffRecord|staffRecord|AiCall|aiCall)\b/g), path).toBeNull();
      continue;
    }
    const uses = [...source.matchAll(/\b(?:staffRecord|aiCall)\b(?:\s*\.\s*(\w+))?/g)];
    expect(uses.length).toBeGreaterThan(0);
    for (const [use, method] of uses)
      expect(method, use).toMatch(/^(?:create|findMany|findFirst|findFirstOrThrow|findUnique|findUniqueOrThrow|count|groupBy|aggregate)$/);
    expect(source).not.toMatch(/\b(?:UPDATE|INSERT\s+INTO|DELETE\s+FROM|TRUNCATE(?:\s+TABLE)?)\s+(?:ONLY\s+)?"?(?:StaffRecord|AiCall)\b/i);
  }
});

describe("the staff feature's own files", () => {
  const staff = "src/features/staff/";
  const reads = staff + "store/reads.ts";

  /** The files a barrel passes on. It fails on a line that is anything but `export * from`, or `export type * from`. */
  function passedOn(path: string, typesOnly = false): string[] {
    const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest);
    return file.statements.map(statement => {
      const whole = ts.isExportDeclaration(statement) && !statement.exportClause && statement.moduleSpecifier;
      if (!whole || (typesOnly && !statement.isTypeOnly))
        throw new Error(`${path} holds more than its lines: ${statement.getText(file)}`);
      return target(path, (whole as ts.StringLiteral).text)!;
    });
  }

  it("each barrel holds one line for each file it stands for, and no code", () => {
    const rooms = files(staff + "rooms", /\.ts$/);
    const services = rooms.filter(path => !path.endsWith(".browser.ts"));
    expect(passedOn(staff + "repository.ts").sort()).toEqual(files(staff + "store").sort());
    expect(passedOn(staff + "staff.ts").sort()).toEqual([staff + "jobs.ts", ...services].sort());
    expect(passedOn(staff + "staff.browser.ts").sort())
      .toEqual([...rooms.filter(path => path.endsWith(".browser.ts")), staff + "views.ts"].sort());
    // The AI may import this one, so it passes on types and nothing that runs.
    expect(passedOn(staff + "ports.ts", true).sort()).toEqual(services.sort());
  });

  it("only the staff repository imports the store, and the AI imports the store's reads", () => {
    const wrong = files("src").flatMap(path => imports(path)
      .filter(from => within(staff + "store/")(path, from))
      .filter(from => path !== staff + "repository.ts" && !(path.startsWith(staff + "ai/") && target(path, from) === reads))
      .map(from => `${path} -> ${from}`));
    expect(wrong).toEqual([]);
  });

  it("the AI's folder imports only the library, the staff ports and the store's reads", () => {
    const paths = files(staff + "ai");
    expect(paths.length).toBeGreaterThan(0);
    const wrong = paths.flatMap(path => imports(path)
      .filter(from => !within("src/lib/")(path, from) && ![staff + "ports.ts", reads].includes(target(path, from) ?? from))
      .map(from => `${path} -> ${from}`));
    expect(wrong).toEqual([]);
  });

  /** What in this source could write, or could read a personal detail. */
  function beyondReading(source: string): string[] {
    const file = ts.createSourceFile(reads, source, ts.ScriptTarget.Latest, true);
    const found: string[] = [];
    const write = /^(?:create|update|upsert|delete)(?:Many)?(?:AndReturn)?$/;
    const personal = /\b(?:phoneNumber|email|paperEmail|adultOn|ipAddress)\b/;
    const read = /^find(?:Many|(?:First|Unique)(?:OrThrow)?)$/;
    const change = /\b(?:INSERT|UPDATE|DELETE|TRUNCATE|MERGE|INTO|CREATE|ALTER|DROP|GRANT|CALL|LOCK)\b/i;
    function visit(node: ts.Node): void {
      const name = ts.isIdentifier(node) || ts.isStringLiteralLike(node) ? node.text : "";
      if (write.test(name) || personal.test(name) || name === "include" || /^\$(?!queryRaw$)/.test(name))
        found.push(name);
      // A whole row of an account holds its phone number without naming it, so every read says what it takes.
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && read.test(node.expression.name.text)) {
        const [ask] = node.arguments;
        if (!ask || !ts.isObjectLiteralExpression(ask) || !ask.properties.some(field => field.name?.getText(file) === "select"))
          found.push(node.expression.name.text);
      }
      if (name === "$queryRaw") {
        const call = ts.isPropertyAccessExpression(node.parent) && node.parent.name === node ? node.parent.parent : node.parent;
        const sql = ts.isTaggedTemplateExpression(call) ? call.template.getText(file).slice(1, -1) : "";
        if (!/^\s*SELECT\b[^;]*$/i.test(sql) || /(?:\bSELECT\s+(?:DISTINCT\s+)?|[.,]\s*)\*/i.test(sql))
          found.push(name);
      }
      if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node))
        if (change.test(node.text) || personal.test(node.text)) found.push(node.text);
      ts.forEachChild(node, visit);
    }
    visit(file);
    return found;
  }

  it("the store's reads import only the library, and cannot write or read a personal detail", () => {
    expect(imports(reads).filter(from => !within("src/lib/")(reads, from))).toEqual([]);
    expect(beyondReading(readFileSync(reads, "utf8"))).toEqual([]);
  });

  it.each([
    "prisma().talk.update({ where, data })", "prisma().talk.deleteMany()", "tx.user.createManyAndReturn({ data })",
    "prisma().talk['upsert']({})", "const { create } = prisma().talk", "prisma().$executeRaw`SELECT 1`",
    "prisma().$executeRawUnsafe('SELECT 1')", "prisma().$transaction([])", "prisma().$queryRawUnsafe(text)",
    "prisma().$queryRaw(text)", "prisma().$queryRaw`SELECT 1; SELECT 2`", "prisma().$queryRaw`WITH a AS (SELECT 1) SELECT 1`",
    'prisma().$queryRaw`DELETE FROM "Talk"`', 'prisma().$queryRaw`SELECT ${id} FROM "Talk" FOR UPDATE`',
    'prisma().$queryRaw`SELECT "phoneNumber" FROM "User"`', "prisma().user.findMany({ select: { email: true } })",
    "prisma().user.findMany()", "prisma().user.findUnique({ where: { id } })", 'prisma().$queryRaw`SELECT u.* FROM "User" u`',
    "prisma().talk.findMany({ select: { id: true }, include: { user: true } })",
  ])("the check on the store's reads refuses %s", source => {
    expect(beyondReading(source)).not.toEqual([]);
  });

  it("the check on the store's reads lets a read through", () => {
    expect(beyondReading(`
      // An update to a talk is never made here.
      await prisma().talk.findMany({ where: { hiddenAt: null }, select: { id: true } });
      await prisma().user.groupBy({ by: ["status"], _count: true });
      await prisma().$queryRaw\`SELECT count(*) FROM "Talk" WHERE "updatedAt" > \${since} AND "gameId" = \${id}\`;
    `)).toEqual([]);
  });
});

it("hands out the fake checks, AI and refunds only when it is not production", () => {
  const root = "src/lib/server/root.ts";
  const fakes = /\bcreateFake(?:Decisions|Writer|PictureChecker|LinkChecker)\b/;
  const homes = ["ai-decisions", "ai-writer", "picture-check", "link-check"].map(name => `src/lib/server/${name}.ts`);
  expect(sourceFiles.filter(path => fakes.test(code(path))).sort()).toEqual([...homes, root].sort());
  const file = ts.createSourceFile(root, readFileSync(root, "utf8"), ts.ScriptTarget.Latest, true);
  const made: string[] = [];
  (function visit(node: ts.Node) {
    if (ts.isIdentifier(node) && fakes.test(node.text) && !ts.isImportSpecifier(node.parent)) {
      let at: ts.Node = node;
      while (at.parent && !(ts.isConditionalExpression(at.parent) && at.parent.condition.getText(file) === "production"))
        at = at.parent;
      const choice = at.parent as ts.ConditionalExpression | undefined;
      expect(choice?.whenFalse === at, node.text + " is on the production side").toBe(true);
      made.push(node.text);
    }
    ts.forEachChild(node, visit);
  })(file);
  expect(made).toHaveLength(homes.length);
  for (const path of sourceFiles) for (const from of imports(path)) if (/fake-refunds(?:\.ts)?$/.test(from))
    expect(path, path + " -> " + from).toStartWith("src/features/membership/");
});

/**
 * The presses on `main` that write no record line yet, and the features that decide them. Unit D gives each its line and
 * takes it off. Unit M removes the list.
 */
const NOT_YET: Record<string, string[]> = {
  "POST /api/staff/games/[slug]": ["checks"],
  "POST /api/staff/reports/[slug]": ["checks"],
  "POST /api/staff/posts/[kind=post]/[id=id]": ["reviews", "talks"],
  "POST /api/staff/help/[message=id]": ["gethelp"],
};

it("every staff press has one row in the press manifest, and every row a handler", () => {
  const found: string[] = [];
  for (const path of files("src/routes", /^\+(?:server|page\.server)\.[jt]s$/)) {
    // A folder in brackets, such as (staff), is not in the address.
    const id = path.slice("src/routes".length, path.lastIndexOf("/")).replace(/\/\([^)]*\)/g, "");
    const api = /\+server\.[jt]s$/.test(path);
    if (!(api ? /^\/api\/staff(?:\/|$)/ : /^\/staff(?:\/|$)/).test(id)) continue;
    const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
    for (const statement of file.statements) {
      // A handler this cannot read is refused, so none can pass with no row.
      if (ts.isExportDeclaration(statement)) throw new Error(`${path} must write its handlers itself`);
      if (!ts.canHaveModifiers(statement)) continue;
      if (!ts.getModifiers(statement)?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
      const exported = ts.isVariableStatement(statement)
        ? statement.declarationList.declarations.map(({ name, initializer }) => {
          if (!ts.isIdentifier(name)) throw new Error(`${path} must write its handlers itself`);
          return { name: name.text, initializer };
        })
        : ts.isFunctionDeclaration(statement) ? [{ name: statement.name!.text, initializer: undefined }] : [];
      for (const { name, initializer } of exported) {
        if (api && /^(?:POST|PUT|PATCH|DELETE|fallback)$/.test(name)) found.push(`${name} ${id}`);
        if (api || name !== "actions") continue;
        const actions = initializer && ts.isSatisfiesExpression(initializer) ? initializer.expression : initializer;
        if (!actions || !ts.isObjectLiteralExpression(actions)) throw new Error(`${path} must name its form actions`);
        for (const action of actions.properties) {
          if (!action.name || ts.isComputedPropertyName(action.name)) throw new Error(`${path} must name its form actions`);
          found.push(`POST ${id}?/${(action.name as ts.Identifier).text}`);
        }
      }
    }
  }
  const named = presses.map(({ press }) => press);
  expect(new Set(named).size, "a press has two rows").toBe(named.length);
  for (const { press, lines } of presses) {
    expect(Object.keys(lines).length, press).toBeGreaterThan(0);
    for (const action of Object.keys(lines)) expect(action, press).toMatch(/^[a-z_]+(?:\.[a-z_]+)*$/);
  }
  // A row marked NOT_BUILT must lose the mark when its handler lands.
  expect(found.sort()).toEqual(presses.filter(({ state }) => state !== NOT_BUILT).map(({ press }) => press).sort());
  for (const [press, features] of Object.entries(NOT_YET)) {
    expect(found).toContain(press);
    for (const feature of features)
      expect(code(`src/features/${feature}/repository.ts`), `${press} writes its line: take it off NOT_YET`).not.toMatch(/\bappendRecord\b/);
  }
});

it("leaves the legal dates and the owner's reading of them as they were before Slice 8", () => {
  const before = {
    "src/features/pages/changed.ts": "67f5dcffab3506fe338f3188f5e8814cbd9e1df179325c3fc4ae07cabad3d090",
    "src/features/pages/legal/signed.ts": "f8f969a261a73e543d78e33827404e8974f0bdc456be92bfc3b4169c97d3cfbe",
  };
  // The dates move in one change of their own, once the owner has read the new words. That change updates these.
  for (const [path, hash] of Object.entries(before))
    expect(createHash("sha256").update(readFileSync(path)).digest("hex"), path).toBe(hash);
});
