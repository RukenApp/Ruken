// The layer rule (build: imports go down, no cycles): shared code under src/lib imports no feature, the machines and the
// gamepad layer are plain TypeScript with no Svelte, so pages and tests can use them anywhere, and the app's own layers
// sit above the library: the server helpers, then the shell feature, then the routes (spec slice 1, step 5). Routes never
// touch Prisma, and only the composition root knows Cloudflare (REVIEW.md; spec section 11).
import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

/** The layers, lowest first: a file may import only from its own layer or one below it. */
const LAYERS = [
  "src/lib/machines",
  "src/lib/pad",
  "src/lib/words",
  "src/lib/ui",
  "src/lib/files",
  "src/lib/server",
  "src/features/shell",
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
  "accounts", "membership", "people", "games", "play", "actions", "sends", "feed", "gamefiles",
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

  it("only feature repositories outside shell, pages and you may reach Prisma or the database client", () => {
    const wrong = [...files("src/routes"), ...files("src/features")].flatMap((path) =>
      imports(path)
        .filter((from) => PRISMA.test(from))
        .filter((from) => !/^src\/features\/(?!shell\/|pages\/|you\/)[^/]+\/repository\.ts$/.test(path) ||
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
    const BINDING = /\bplatform\??\.env\b|\b(GITHUB_APP_(?:ID|SLUG|CLIENT_ID|CLIENT_SECRET|PRIVATE_KEY)|HYPERDRIVE|GAME_FILES|MEDIA|ENCODER|PRIVATE|ASSETS)\b|cloudflare:workers/;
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
    if (name === "feed") expect(path).not.toMatch(/^src\/(features\/(profiles|checks|studio|staff|pages|inbox|gethelp)|lib\/words\/(maker|staff|site|legal|help|inbox|gethelp))\//);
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
    expect(path).not.toMatch(/^src\/(?:features\/(?:sends|reviews|talks|you|pages|inbox|gethelp)|lib\/words\/(?:actions|sends|gamepage|reviews|talks|you|site|legal|help|inbox|gethelp))\//);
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
  const NOT_YET = ["feed", "gethelp", "inbox", "profiles", "reviews", "sends", "talks"];
  const exceptions = {
    accounts: "Own account and purge",
    checks: "Staff and Studio views are unfiltered",
    gamefiles: "Game files only",
    games: "Maker credits remain visible",
    membership: "Own membership",
    people: "Owns the rule",
    play: "Own sessions",
    playtest: "Studio view of the maker's own playtesters",
  };
  expect(files("src/features", /^repository\.ts$/).sort()).toEqual(
    [...showing, ...Object.keys(exceptions)].map(name => "src/features/" + name + "/repository.ts").sort(),
  );
  for (const name of NOT_YET) expect(showing).toContain(name);
  for (const name of showing) {
    const path = "src/features/" + name + "/repository.ts";
    const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest);
    const usesRule = file.statements.some(node => ts.isImportDeclaration(node) &&
      node.importClause && !node.importClause.isTypeOnly && ts.isStringLiteral(node.moduleSpecifier) &&
      target(path, node.moduleSpecifier.text) === "src/features/people/people.ts" &&
      (node.importClause.name || (node.importClause.namedBindings &&
        (ts.isNamespaceImport(node.importClause.namedBindings) ||
          node.importClause.namedBindings.elements.some(binding => !binding.isTypeOnly)))));
    expect(usesRule, path).toBe(!NOT_YET.includes(name));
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
