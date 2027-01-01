// The layer rule (build: imports go down, no cycles): shared code under src/lib imports no feature, the machines and the
// gamepad layer are plain TypeScript with no Svelte, so pages and tests can use them anywhere, and the app's own layers
// sit above the library: the server helpers, then the shell feature, then the routes (spec slice 1, step 5). Routes never
// touch Prisma, and only the composition root knows Cloudflare (REVIEW.md; spec section 11).
import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path/posix";
import ts from "typescript";
import { streamsOf } from "../src/features/creators/adapters.ts";
import { NO_GATE, ROUTES, SINCE, type Gate } from "../src/features/creators/gates.ts";
import { POWERS, ROOMS } from "../src/features/staff/jobs.ts";
import { roomAt } from "../src/features/staff/room-at.ts";
import { presses } from "./features/staff/presses.ts";
import {
  addressOf,
  circles,
  code,
  exportsOf,
  files,
  imports,
  parse,
  startsWith,
  target,
  UNREADABLE,
} from "./support/source.ts";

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
  "src/features/creators",
  "src/features/feed",
  "src/features/gamefiles",
  "src/features/kit",
  "src/features/store",
  "src/features/languages",
  "src/features/money",
  "src/features/checks",
  "src/features/childsafety",
  "src/features/profiles",
  "src/features/playtest",
  "src/features/reviews",
  "src/features/talks",
  "src/features/gethelp",
  "src/features/inbox",
  "src/features/texts",
  "src/features/helpchat",
  "src/features/you",
  "src/features/studios",
  "src/features/notices",
  "src/features/studio",
  "src/features/looks",
  "src/features/letters",
  "src/features/staff",
  "src/features/pages",
  "src/routes",
] as const;

const BARRELS = [
  "record",
  "accounts",
  "membership",
  "people",
  "studios",
  "games",
  "play",
  "actions",
  "sends",
  "creators",
  "feed",
  "gamefiles",
  "kit",
  "store",
  "languages",
  "money",
  "checks",
  "childsafety",
  "profiles",
  "playtest",
  "reviews",
  "talks",
  "gethelp",
  "inbox",
  "texts",
  "helpchat",
  "you",
  "notices",
  "studio",
  "looks",
  "letters",
  "staff",
];

/** What creators earn, and the pool a studio gives them. They are left out of `money.ts`, and whoever may use them imports them by their own path, so a rule can see which routes do. */
const OWN_PATH = [
  "creators.ts",
  "creator-pool.ts",
  "store/creator-pool.ts",
  "store/creators.ts",
  "store/creator-lines.ts",
  "store/creator-earned.ts",
  "store/creator-questions.ts",
].map(file => "src/features/money/" + file);
/** The money files that use those as more than types. No barrel may be here: what one takes, every route can have. */
const POOL_USERS = [
  "creator-pool.ts",
  "store/creator-pool.ts",
  "store/creators.ts",
  "store/holds.ts",
  "store/payday.ts",
  "store/statements.ts",
  "store/creator-earned.ts",
  "store/news.ts",
  "store/creator-questions.ts",
  "store/questions.ts",
].map(file => "src/features/money/" + file);

/** Prisma's own code, generated or not, the file that holds the request's client and the one that opens its connections. */
const PRISMA = /(^@prisma\/|^prisma$|generated\/prisma|server\/(?:db|pool)(\.ts)?$|^pg$)/;

const staticImports = (path: string, source = readFileSync(path, "utf8")) =>
  [...source.matchAll(/import\s*["']([^"']+)["']|(?:import|export)(?!\s*\()[^"']*?from\s+["']([^"']+)["']/g)].map(
    m => m[1] ?? m[2]!,
  );

/** Every script and Svelte file, listed once for all the walks below. */
const onDisk = new Set(files("src"));

/** A file, with the text a snippet stands in for. */
type Source = readonly [path: string, source?: string];

/** Runs one rule over snippets: each it must refuse, and each it must let through. */
function proves(rule: (one: Source) => string[], refused: Source[], allowed: Source[]) {
  for (const one of refused) expect(rule(one), "must be refused: " + one.join(": ")).not.toEqual([]);
  for (const one of allowed) expect(rule(one), "must be allowed: " + one.join(": ")).toEqual([]);
}

/** A real file with one more line at its end. */
const plus = (path: string, line: string): Source => [path, readFileSync(path, "utf8") + "\n" + line];

/** What a browser's command answers to another site, letter for letter. */
/** A statement on one line, however long lines are laid out. */
const onOneLine = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .replace(/([([]) /g, "$1")
    .replace(/,? ([)\]])/g, "$1");
/** How a route of creators asks its gate, letter for letter, and for its own address. */
const gateLines = (path: string) =>
  ["event.locals", "locals"].flatMap(from =>
    [
      "error(404)",
      "return empty(404)",
      "return emptyPrivately(404)",
      "return new Response(null, { status: 404, headers: noStore })",
      "return new Response(null, { status: 404, headers: privately })",
    ].map(shut => `if (!gate(${from}.root, "${addressOf(path)}")) ${shut};`),
  );

/** Every file that these load, and what those load, by the imports `read` counts. `changed` stands in for one of them. */
function reach(starts: string[], read: (path: string, source?: string) => string[], [changed, text]: Source = [""]) {
  const seen = new Set<string>();
  function visit(path: string) {
    if (seen.has(path)) return;
    seen.add(path);
    for (const from of read(path, path === changed ? text : undefined)) {
      const to = target(path, from),
        next = to && [to, to + ".ts", to + "/index.ts"].find(file => onDisk.has(file));
      if (next) visit(next);
    }
  }
  for (const path of starts) visit(path);
  return [...seen];
}

describe("the layer rule", () => {
  it("dates come from the Temporal polyfill, as Bun has Temporal built in and the worker doesn't", () => {
    const wrong = [...new Bun.Glob("src/**/*.{ts,svelte}").scanSync()].filter(path => {
      const code = readFileSync(path, "utf8");
      return /\bTemporal\./.test(code) && !code.includes('import { Temporal } from "@js-temporal/polyfill"');
    });
    expect(wrong).toEqual([]);
  });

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
    expect(
      imports(path).filter(from => {
        const to = target(path, from);
        return (
          from !== "cloudflare:workers" && to !== "src/features/games/ladders.ts" && !to?.startsWith("src/lib/files/")
        );
      }),
    ).toEqual([]);
  });

  it("the games Worker reaches only the gate, frame, pass and file helpers", () => {
    const visited = new Set<string>();
    function visit(path: string) {
      if (visited.has(path)) return;
      visited.add(path);
      for (const { fileName: from } of ts.preProcessFile(readFileSync(path, "utf8"), true, true).importedFiles) {
        if (path === "src/features/play/pass.ts" && from === "node:crypto") continue;
        const to = target(path, from);
        expect(to, path + " -> " + from).toMatch(/^src\/(features\/play\/(frame|gate|pass)\.ts$|lib\/files\/)/);
        if (to) visit(to);
      }
    }
    visit("cloudflare/games/worker.ts");
  });

  it("src/ holds only TypeScript and Svelte, and each file names what it loads", () => {
    // The rules read .ts and .svelte files. Code in any other kind would be read by none of them.
    expect(files("src", /\.(?:[cm]?jsx?|[cm]ts|tsx)$/), "write these as .ts").toEqual([]);
    expect(
      files("src").filter(path => imports(path).includes(UNREADABLE)),
      "write each import() path out",
    ).toEqual([]);
  });

  it("no files need each other before they can start", () => {
    expect(circles(new Map(files("src").map(path => [path, startsWith(path)])))).toEqual([]);
  });
  it("finds a circle of any length, and none in what only a type or a later import() closes", () => {
    const written = (all: Record<string, string>) =>
      circles(new Map(Object.entries(all).map(([path, source]) => [path, startsWith(path, source)])));
    expect(written({ "a.ts": 'import { b } from "./b.ts";', "b.ts": 'export * from "./a.ts";' })).toEqual([
      ["a.ts", "b.ts"],
    ]);
    expect(
      written({
        "door.ts": 'export { default as Page } from "./Page.svelte";',
        "Page.svelte": '<script lang="ts">import { save } from "./calls.ts";</script>',
        "calls.ts": 'import "./door.ts";',
        "other.ts": 'import { save } from "./calls.ts";',
      }),
    ).toEqual([["Page.svelte", "calls.ts", "door.ts"]]);
    expect(written({ "a.ts": 'import "./a.ts";' })).toEqual([["a.ts"]]);
    expect(
      written({
        "a.ts": 'import type { B } from "./b.ts"; export type * from "./b.ts"; const later = () => import("./b.ts");',
        "b.ts": 'import { a } from "./a.ts";',
      }),
    ).toEqual([]);
  });

  it("src/lib imports no feature", () => {
    const wrong = files("src/lib").flatMap(path =>
      imports(path)
        .filter(from => from.includes("features/"))
        .map(from => `${path} -> ${from}`),
    );
    expect(wrong).toEqual([]);
  });

  it.each(["src/lib/machines", "src/lib/pad", "src/lib/words", "src/lib/files"])("%s has no Svelte in it", dir => {
    const wrong = files(dir).flatMap(path =>
      imports(path)
        .filter(from => from === "svelte" || from.startsWith("svelte/") || from.endsWith(".svelte"))
        .map(from => `${path} -> ${from}`),
    );
    expect(wrong).toEqual([]);
  });

  it("each library layer imports only from itself or the layers below it", () => {
    const layerOf = (path: string) => LAYERS.findIndex(layer => path.startsWith(layer + "/"));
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

  it("only feature repositories outside shell, pages and you, the store's second one and the features whose store is a folder, may reach Prisma or the database client", () => {
    const strays = ([path, source]: Source) =>
      imports(path, source)
        .filter(from => PRISMA.test(from))
        .filter(
          from =>
            !/^src\/features\/(?:(?!shell\/|pages\/|you\/|staff\/|money\/|creators\/)[^/]+\/repository|store\/selling-repository|(?:accounts|creators|games|looks|money|profiles|staff)\/store\/[^/]+)\.ts$/.test(
              path,
            ) || !/(generated\/prisma|lib\/server\/db(\.ts)?$)/.test(from),
        )
        .map(from => `${path} -> ${from}`);
    expect([...files("src/routes"), ...files("src/features")].flatMap(path => strays([path]))).toEqual([]);
    const db = 'import { prisma } from "../../lib/server/db.ts";',
      selling = "src/features/store/selling-repository.ts";
    proves(
      strays,
      [
        ["src/features/store/buying.ts", db],
        ["src/features/store/other-selling-repository.ts", db],
        ["src/features/kit/making.ts", db],
        ["src/features/kit/selling-repository.ts", db],
        [selling, 'import pg from "pg";'],
        ["src/features/money/payday.ts", db],
        ["src/features/money/repository.ts", db],
        ["src/features/store/store/months.ts", db],
        ["src/features/creators/posts.ts", db],
        ["src/features/creators/repository.ts", db],
        ["src/features/store/repository.ts", 'import { connectRequest } from "../../lib/server/pool.ts";'],
      ],
      [
        [selling, db],
        ["src/features/money/store/months.ts", db],
        ["src/features/creators/store/posts.ts", db],
        ["src/features/accounts/store/purge.ts", db],
        ["src/features/store/repository.ts", db],
        ["src/features/kit/repository.ts", db],
      ],
    );
  });

  it.each(BARRELS)("other features and routes use the %s barrels", name => {
    const dir = `src/features/${name}/`;
    const wrong: string[] = [];
    for (const path of files("src")) {
      if (path.startsWith(dir)) continue;
      for (const from of imports(path)) {
        const to = target(path, from);
        if (path === HOOK && to === dir + name + ".hook.ts") continue;
        if (to?.startsWith(dir) && ![dir + name + ".ts", dir + name + ".browser.ts", ...OWN_PATH].includes(to))
          wrong.push(`${path} -> ${to}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("only routes, and the money files named here, use what creators earn or the pool, and any other file knows their types alone", () => {
    /** The text without what it only imports as types, which hands nobody a function. */
    const untyped = (path: string, source: string): string =>
      path.endsWith(".svelte")
        ? source.replace(
            /(<script[^>]*>)([\s\S]*?)(<\/script>)/g,
            (_, open: string, script: string, close: string) => open + untyped("script.ts", script) + close,
          )
        : parse(path, source)
            .statements.filter(one => ts.isImportDeclaration(one) && one.importClause?.isTypeOnly)
            .reduceRight((rest, one) => rest.slice(0, one.getStart()) + rest.slice(one.end), source);
    const users = ([path, source = readFileSync(path, "utf8")]: Source) =>
      path.startsWith("src/routes/") || POOL_USERS.includes(path)
        ? []
        : imports(path, untyped(path, source))
            .map(from => target(path, from))
            .filter(to => to && [to, to + ".ts"].some(file => OWN_PATH.includes(file)))
            .map(to => `${path} -> ${to}`);
    const barrel = "src/features/money/money.ts",
      month = "src/features/money/month.ts",
      page = "src/features/studio/money/CreatorPool.svelte";
    proves(
      users,
      [
        [barrel, 'export * from "./creators.ts";'],
        [barrel, 'import { askPool } from "./store/creator-pool.ts";\nexport { askPool };'],
        [
          "src/features/money/pool-page.ts",
          'import { askPool } from "./store/creator-pool.ts";\nexport const ask = () => askPool("one", deal);',
        ],
        ["src/features/studio/studio.ts", 'export { askPool } from "../money/store/creator-pool.ts";'],
        ["src/features/studio/studio.ts", 'export const ask = () => import("../money/store/creator-pool.ts");'],
        [month, 'import { type PoolDeal, shareCreators } from "./creators";'],
        [month, '// import type\nimport { shareCreators } from "./creators.ts";'],
        [page, '<script lang="ts">\n  import { isPoolDeal } from "../../money/creator-pool.ts";\n</script>'],
      ],
      [
        [
          "src/routes/api/money/creators/+server.ts",
          'import { askPool } from "../../../../features/money/store/creator-pool.ts";',
        ],
        ["src/features/money/store/creator-pool.ts", 'import { dealIn } from "../creator-pool.ts";'],
        [month, 'import type { PoolDeal } from "./creators.ts";'],
        [page, '<script lang="ts">\n  import type { StudioPool } from "../../money/creator-pool.ts";\n</script>'],
      ],
    );
    expect([...OWN_PATH, ...POOL_USERS].filter(path => !onDisk.has(path))).toEqual([]);
    expect(files("src").flatMap(path => users([path]))).toEqual([]);
  });

  it("only the composition root reads the platform's env or names a binding", () => {
    // Only OpenAI's key has a reader so far. The names the others' secrets will take are held for the root now.
    const BINDING =
      /\bplatform\??\.env\b|\b(GITHUB_APP_(?:ID|SLUG|CLIENT_ID|CLIENT_SECRET|PRIVATE_KEY)|(?:OPENAI|GEMINI|ANTHROPIC|PICTURE_CHECK|LINK_CHECK)_API_KEY|HYPERDRIVE|GAME_FILES|MEDIA|ENCODER|PRIVATE|ASSETS)\b|cloudflare:workers/;
    const wrong = files("src")
      // Type declarations name nothing at run time (src/cloudflare.d.ts types Cloudflare's module for the root).
      .filter(path => path !== join("src/lib/server/root.ts") && !path.endsWith(".d.ts"))
      .flatMap(path =>
        readFileSync(path, "utf8")
          .split("\n")
          // V1's pinned comment describes the binding without reading it.
          .filter(
            line =>
              path !== "src/features/feed/ranker.ts" ||
              line !==
                "// reached by the `PRIVATE` binding; when that is missing, slow or broken the open ranker (public-ranker.ts) answers",
          )
          .filter(line => BINDING.test(line))
          .map(line => `${path}: ${line.trim()}`),
      );
    expect(wrong).toEqual([]);
    // SvelteKit 3 has no `platform.env`: the root reads the request's bindings from Cloudflare's module.
    expect(readFileSync("src/lib/server/root.ts", "utf8")).toContain('from "cloudflare:workers"');
  });

  it("only openai.ts names OpenAI's address, and only the composition root makes the port that calls it", () => {
    const naming = (what: RegExp) =>
      files("src")
        .filter(path => what.test(readFileSync(path, "utf8")))
        .sort();
    expect(naming(/api\.openai\.com/i)).toEqual(["src/lib/server/openai.ts"]);
    expect(naming(/\bcreateOpenAiLooker\b/)).toEqual(["src/lib/server/openai.ts", "src/lib/server/root.ts"]);
  });
});

/** What Cloudflare loads before the Worker answers anything. It refuses an upload that takes about a second to start. */
const HOOK = "src/hooks.server.ts";
/** The files that one loads as it loads itself: an `import()` counts unless a function holds it. What it takes only as types is gone by then. */
function loads(path: string, source = readFileSync(path, "utf8")) {
  const found: string[] = [];
  const add = (node: ts.Node | undefined) => {
    if (node && ts.isStringLiteralLike(node)) found.push(node.text);
  };
  (function visit(node: ts.Node) {
    if (ts.isFunctionLike(node)) return;
    if (
      (ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) ||
      (ts.isExportDeclaration(node) && !node.isTypeOnly)
    )
      add(node.moduleSpecifier);
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node.arguments[0]);
    ts.forEachChild(node, visit);
  })(parse(path, source));
  return found;
}
/** An eager `import.meta.glob` loads a whole folder without naming a file, so none may be here. */
const startStrays = (changed?: Source) =>
  reach([HOOK], loads, changed).filter(
    path =>
      /\bimport\.meta\.glob\b[^;]*\beager\b/.test(
        (path === changed?.[0] && changed[1]) || readFileSync(path, "utf8"),
      ) ||
      (!/^src\/(?:hooks\.server\.ts$|lib\/|features\/(?:shell|accounts|membership|studios|people|record)\/)/.test(
        path,
      ) &&
        !/^src\/features\/(?:creators\/(?:creators\.hook|addresses|gates|limits|sign-in|ports)|staff\/(?:staff\.hook|jobs|seal|totp|rooms\/sign-in|store\/access))\.ts$/.test(
          path,
        )),
  );

it("the Worker starts with only what every request needs", () => {
  expect(startStrays()).toEqual([]);
  const added = [
    "./features/staff/staff.ts",
    "./features/creators/creators.ts",
    "./features/money/money.ts",
    "./features/games/games.ts",
  ].map(from => plus(HOOK, `import * as one from "${from}";`));
  const deeper = [
    plus("src/features/staff/staff.hook.ts", 'export * from "./rooms/desk.ts";'),
    plus("src/features/creators/addresses.ts", 'import { sendClip } from "./posts.ts";'),
  ];
  const early = [
    'await import("./features/money/money.ts");',
    'const all = import.meta.glob("./features/money/*.ts", { eager: true });',
  ].map(line => plus(HOOK, line));
  proves(
    startStrays,
    [...added, ...deeper, ...early],
    [plus(HOOK, 'const later = () => import("./features/money/money.ts");')],
  );
});

it.each(["feed", "play"])("%s receives playtest state from routes only", name => {
  for (const path of files("src/features/" + name))
    for (const from of imports(path)) expect(target(path, from) ?? "", path).not.toStartWith("src/features/playtest/");
});

const outsideFeed = /^src\/(?:features\/(?:people\/.*\.svelte$|you\/)|lib\/words\/people\/)/;

it.each(BARRELS)("the %s browser barrel cannot reach server code, repositories or Prisma", name => {
  const visited = reach([`src/features/${name}/${name}.browser.ts`], imports);
  for (const path of visited)
    for (const from of imports(path))
      expect(
        PRISMA.test(from) || /(^|\/)repository(\.ts)?$|^src\/lib\/server\//.test(target(path, from) ?? ""),
        path + " -> " + from,
      ).toBe(false);
  if (name === "feed") expect(visited.filter(path => path.startsWith("src/features/gamefiles/"))).toEqual([]);
});

/** What the feed loads, at once or behind a tap, that it may not. */
const feedStrays = (changed?: Source) =>
  reach(["src/features/feed/feed.browser.ts"], imports, changed).filter(
    path =>
      outsideFeed.test(path) ||
      /^src\/(features\/(kit|store|money|playtest|profiles|checks|studio|staff|record|pages|inbox|gethelp)|lib\/words\/(store|selling|money|moneypages|moneydesk|creatordesk|maker|staff|site|legal|help|inbox|gethelp|public|makerpages|company))\//.test(
        path,
      ),
  );

/** What a person who opens the feed waits for: nothing in it is behind a tap. */
const FIRST_LOAD = [
  "src/features/feed/feed.browser.ts",
  "src/routes/+layout.svelte",
  "src/routes/feed/+layout.svelte",
  "src/routes/feed/+page.svelte",
];
const firstLoadStrays = (changed?: Source) =>
  reach(FIRST_LOAD, staticImports, changed).filter(
    path =>
      outsideFeed.test(path) ||
      /^src\/(?:features\/(?:kit|store|money|creators|sends|reviews|talks|you|pages|inbox|gethelp|staff|record)|lib\/words\/(?:email|store|selling|money|moneypages|moneydesk|creators|creatordesk|actions|sends|gamepage|reviews|talks|you|site|legal|help|inbox|gethelp|staff|public|makerpages|company))\//.test(
        path,
      ),
  );

it("the feed never loads the store, the kit, the money or their words, at first or behind a tap", () => {
  expect(feedStrays()).toEqual([]);
  expect(firstLoadStrays()).toEqual([]);
  const barrel = "src/features/feed/feed.browser.ts",
    screen = "src/features/feed/FeedScreen.svelte";
  const banned = [
    "../kit/kit.browser.ts",
    "../store/store.browser.ts",
    "../../lib/words/store/index.ts",
    "../../lib/words/selling/index.ts",
    "../money/money.browser.ts",
    "../../lib/words/money/index.ts",
    "../../lib/words/moneypages/index.ts",
    "../../lib/words/moneydesk/index.ts",
    "../../lib/words/creatordesk/index.ts",
  ];
  const added = banned.flatMap(from => [
    plus(barrel, `export * from "${from}";`),
    plus(screen, `<script>import * as one from "${from}";</script>`),
  ]);
  const tapped = banned.map(from => plus(barrel, `export const later = () => import("${from}");`));
  const harmless = plus(barrel, 'export * from "../../lib/clock.ts";');
  proves(feedStrays, [...added, ...tapped], [harmless]);
  // Behind a tap it isn't in the first load, so there only the walk above refuses it.
  proves(firstLoadStrays, added, [...tapped, harmless]);
});

it("the feed loads creators and their words only once a page has a post, and never the staff's words about them", () => {
  const barrel = "src/features/feed/feed.browser.ts",
    screen = "src/features/feed/FeedScreen.svelte",
    module = "../creators/creators.browser.ts";
  const ours = "../../lib/words/creators/index.ts",
    desk = "../../lib/words/creatordesk/index.ts";
  const early = [module, ours, desk].flatMap(from => [
    plus(barrel, `export * from "${from}";`),
    plus(screen, `<script>import * as one from "${from}";</script>`),
  ]);
  // Behind a tap: both of ours come with the first post, and the staff's never.
  const behind = (from: string) => plus(barrel, `export const later = () => import("${from}");`),
    later = [module, ours].map(behind);
  proves(firstLoadStrays, early, later);
  proves(feedStrays, [behind(desk)], later);
});

/** What a file loads when it runs. A type is gone by then. */
const running = (path: string, source: string) =>
  imports(path, source.replace(/\b(?:import|export)\s+type\b[^;]*?\bfrom\s*["'][^"']+["']/g, ""));
const ran = new Map<string, string[]>();

/** What runs in a browser: each piece, each page's own script, each browser barrel and what an address may hold, with all they load. */
function inBrowser([changed, text]: Source = [""]) {
  const starts = [...onDisk].filter(path =>
    /\.svelte(?:\.ts)?$|\.browser\.ts$|\/\+(?:page|layout)\.ts$|^src\/(?:hooks\.client|params\/index)\.ts$/.test(path),
  );
  const loaded = new Map<string, string[]>();
  reach(starts, path => {
    if (!ran.has(path)) ran.set(path, running(path, readFileSync(path, "utf8")));
    const from = path === changed && text !== undefined ? running(path, text) : ran.get(path)!;
    loaded.set(path, from);
    return from;
  });
  return loaded;
}

it("Money and statements leave the secondary money words to their own pages", () => {
  const studio = "src/features/studio/money/",
    words = "src/lib/words/money/";
  const pages = [studio + "MoneyPage.svelte", studio + "StatementPage.svelte"];
  const starts = [...files(words), ...pages];
  function strays(changed?: Source) {
    return reach(
      starts,
      (path, source) => {
        if (!path.startsWith(studio) && !path.startsWith(words)) return [];
        return running(path, source ?? readFileSync(path, "utf8"));
      },
      changed,
    ).filter(path => path.startsWith("src/lib/words/moneypages/"));
  }
  expect(strays()).toEqual([]);
  proves(
    strays,
    [
      plus(words + "index.ts", 'export * from "../moneypages/index.ts";'),
      ...pages.map(path => plus(path, '<script>import "$lib/words/moneypages/index.ts";</script>')),
      plus(studio + "written.ts", 'const later = () => import("../../../lib/words/moneypages/index.ts");'),
    ],
    [
      plus(studio + "written.ts", 'import type { MoneyPageWords } from "$lib/words/moneypages/index.ts";'),
      plus("src/features/money/money.browser.ts", 'export * from "../../lib/words/moneypages/index.ts";'),
    ],
  );
});

it("the money browser barrel and studio money pages keep Temporal out of their first load", () => {
  const barrel = "src/features/money/money.browser.ts";
  const pages = [
    "src/routes/studio/money/+page.svelte",
    "src/routes/studio/money/statements/[statement=id]/+page.svelte",
    "src/routes/studio/creator/earned/+page.svelte",
    "src/routes/studio/creator/earned/[month=month]/+page.svelte",
  ];
  const cache = new Map<string, string[]>();
  function strays(changed?: Source) {
    const wrong: string[] = [];
    reach(
      [barrel, ...pages],
      (path, source) => {
        let from = cache.get(path);
        if (!from || source !== undefined) {
          const text = source ?? readFileSync(path, "utf8");
          const scripts = path.endsWith(".svelte")
            ? [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]!)
            : [text];
          from = scripts.flatMap(script =>
            parse(path, script).statements.flatMap(node => {
              if (!ts.isImportDeclaration(node) && !ts.isExportDeclaration(node)) return [];
              if (ts.isImportDeclaration(node) ? node.importClause?.isTypeOnly : node.isTypeOnly) return [];
              return node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
                ? [node.moduleSpecifier.text]
                : [];
            }),
          );
          if (source === undefined) cache.set(path, from);
        }
        if (from.includes("@js-temporal/polyfill")) wrong.push(path);
        return from;
      },
      changed,
    );
    return wrong;
  }
  expect(strays()).toEqual([]);
  proves(
    strays,
    [
      plus(barrel, 'export * from "./calendar.ts";'),
      plus("src/features/money/questions.ts", 'import { addDays } from "./calendar.ts";'),
      ...pages.map(path => plus(path, '<script>import { Temporal } from "@js-temporal/polyfill";</script>')),
    ],
    [plus(barrel, 'export type { Day } from "./calendar.ts";')],
  );
});

it("zod, which reads what comes from outside, stays on the server", () => {
  const strays = (changed?: Source) =>
    [...inBrowser(changed)].filter(([, from]) => from.some(name => /^zod(?:\/|$)/.test(name))).map(([path]) => path);
  expect(strays()).toEqual([]);
  const screen = "src/features/feed/FeedScreen.svelte",
    barrel = "src/features/money/money.browser.ts";
  proves(
    strays,
    [
      plus(screen, '<script>import { z } from "zod";</script>'),
      plus(barrel, 'export * from "zod/mini";'),
      plus(barrel, 'export * from "./adapters.ts";'),
      plus(barrel, 'export const later = () => import("./answers.ts");'),
      plus("src/params/month.ts", 'import { z } from "zod";'),
    ],
    [plus(barrel, 'export type { Payouts } from "./adapters.ts";')],
  );
}, 30_000);

it("keeps tap-only cards and their words out of the feed's first load", () => {
  const card = /^src\/(?:features\/(?:feed\/TasteCard|actions\/PostReport)|lib\/ui\/(?:ShareCard|ReportCard))\.svelte$/;
  for (const path of reach(FIRST_LOAD, staticImports))
    for (const from of staticImports(path)) {
      const to = target(path, from);
      if (!to) continue;
      expect(to, path).not.toMatch(/\/(?:InboxScreen|InboxRow|AlertsPage|HelpCard|HelpThread)\.svelte$/);
      expect(to, path).not.toMatch(card);
    }
});

it("the legal pages bring no code of a game, its page or its store", () => {
  const visited = reach(
    ["privacy", "terms", "cookies"].map(page => `src/routes/(public)/${page}/+page.svelte`),
    staticImports,
  );
  for (const path of visited) expect(path).not.toMatch(/^src\/features\/(?:play|games|kit|store|feed)\//);
  expect(visited).toContain("src/features/pages/long-read.ts");
});

it("only repositories and the folders they are split into, and the team's store for receipted, import receipted or recordOutcomes", () => {
  for (const path of files("src")) {
    if (path.endsWith("/repository.ts") || /^src\/features\/(?:accounts|games|looks|profiles)\/store\//.test(path))
      continue;
    const kept = path === "src/features/staff/store/team.ts" ? "recordOutcomes" : "receipted|recordOutcomes",
      source = readFileSync(path, "utf8");
    expect(source, path).not.toMatch(
      new RegExp(String.raw`\bimport\s*(?:type\s+)?(?:(?:${kept})\b|(?:\w+\s*,\s*)?\{[^}]*\b(?:${kept})\b)`),
    );
    if (imports(path).some(from => target(path, from) === "src/features/actions/actions.ts"))
      expect(source, path).not.toMatch(
        new RegExp(String.raw`\.\s*(?:${kept})\b|\{[^}]*\b(?:${kept})\b[^}]*\}\s*=\s*(?:await\s+)?import\(`),
      );
  }
});

it("only a repository, and the files it is split into, import those files", () => {
  const strays = (path: string, source?: string) =>
    imports(path, source)
      .map(from => target(path, from))
      .filter(to => {
        const [home] = /^src\/features\/(?:accounts|games|looks|profiles)\/(?=store\/)/.exec(to ?? "") ?? [];
        return home && path !== home + "repository.ts" && !path.startsWith(home + "store/");
      })
      .map(to => `${path} -> ${to}`);
  expect(files("src").flatMap(path => strays(path))).toEqual([]);
  expect(
    strays("src/features/accounts/deletion.ts", 'import { finishDeletion } from "./store/purge.ts";'),
  ).toHaveLength(1);
  // Each file is passed on, or read by one that is.
  for (const name of ["accounts", "games", "looks", "profiles"]) {
    const home = `src/features/${name}/`,
      read = [home + "repository.ts", ...files(home + "store")].flatMap(path =>
        imports(path).map(from => target(path, from)),
      );
    expect(files(home + "store").filter(path => !read.includes(path))).toEqual([]);
  }
});

it("only actions and accounts write User.feedPersonal and User.feedResetAt", () => {
  const writesUser = (call: string) => /\.\s*user\s*\.\s*(?:update|create|upsert)/.test(call);
  // The second is how Prettier lays out a call that goes on.
  for (const call of ["tx.user.update", "tx.user\n  .update", "prisma()\n  .user.upsert"])
    expect(writesUser(call), call).toBe(true);
  expect(writesUser("tx.userNote.update")).toBe(false);
  for (const path of files("src")) {
    if (/^src\/features\/(?:actions\/repository|accounts\/store\/(?:parents|purge))\.ts$/.test(path)) continue;
    const source = readFileSync(path, "utf8");
    if (!/\b(feedPersonal|feedResetAt)\b/.test(source)) continue;
    expect(source, path).not.toMatch(/(?:UPDATE|INSERT INTO)\s+"User"[^;`]*"(?:feedPersonal|feedResetAt)"/i);
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
    function check(node: ts.Node) {
      if (ts.isCallExpression(node) && writesUser(node.expression.getText(file))) {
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

it("keeps the id, post, limit and place matchers independent of feature imports during server routing", async () => {
  const { params } = await import("../src/params/index.ts");
  for (const name of ["id", "post", "limit", "place"] as const) expect(imports(`src/params/${name}.ts`)).toEqual([]);
  const id = "a" + "1".repeat(23);
  expect(params.id["~standard"].validate(id)).toEqual({ value: id });
  for (const bad of [id.slice(1), id + "0", id.toUpperCase(), "1" + id.slice(1), "seed-game-orbit"])
    expect(params.id["~standard"].validate(bad)).toHaveProperty("issues");
  for (const kind of ["review", "answer", "talk", "reply"])
    expect(params.post["~standard"].validate(kind)).toEqual({ value: kind });
  for (const kind of ["block", "mute", "restrict"])
    expect(params.limit["~standard"].validate(kind)).toEqual({ value: kind });
  for (const month of ["2027-03", "2026-12"])
    expect(params.month["~standard"].validate(month)).toEqual({ value: month });
  for (const bad of ["2027-13", "2027-00", "2027-3", "2027-03-01", "27-03", ""])
    expect(params.month["~standard"].validate(bad)).toHaveProperty("issues");
  for (const bad of ["Block", "blocks", "unmute", ""])
    expect(params.limit["~standard"].validate(bad)).toHaveProperty("issues");
  expect(params.post["~standard"].validate("other")).toHaveProperty("issues");
});

const sourceFiles = files("src", /\.(?:[cm]?[jt]sx?|svelte|html|css|json|txt)$/);

it("only the request hook, locals type and settings may name the deletion wait", () => {
  const allowed = ["src/hooks.server.ts", "src/app.d.ts", "src/routes/settings/+page.server.ts"];
  expect(
    sourceFiles.filter(path => !allowed.includes(path) && /\bpendingDeletion\b/.test(readFileSync(path, "utf8"))),
  ).toEqual([]);
});

it("the accounts country table is the only country list", () => {
  expect(
    sourceFiles.filter(path => {
      if (path === "src/features/accounts/countries.ts") return false;
      const source = readFileSync(path, "utf8");
      return (
        /\b(?:const|let|var)\s+\w*countries\s*(?::[^=;]+)?=\s*(?:\[|\{|new (?:Map|Set))/i.test(source) ||
        /(?:["']?code["']?\s*:\s*["'][A-Z]{2}["'][^}]*}\s*,\s*{[^}]*["']?code["']?\s*:\s*["'][A-Z]{2}["'])/.test(
          source,
        ) ||
        /["']?dialing["']?\s*:\s*["']\+\d/.test(source) ||
        /\[\s*["'][A-Z]{2}["']\s*,\s*["'][A-Z]{2}["']/.test(source)
      );
    }),
  ).toEqual([]);
});

it("never uses AbortSignal.any, which the oldest browsers Ruken is built for don't have: waitOrLeave does the same", () => {
  expect(sourceFiles.filter(path => /AbortSignal\s*\.\s*any\s*\(/.test(readFileSync(path, "utf8")))).toEqual([]);
});

it("gives up on everything a page asks for: a bare fetch in the browser says itself when it ends", () => {
  // The feed and sign-up have a clock around the whole of what they do. Nobody waits for the others.
  const others = [
    "src/features/feed/FeedScreen.svelte",
    "src/features/accounts/GettingInSheets.svelte",
    "src/features/profiles/FollowsCard.svelte",
    "src/features/shell/Frame.svelte",
    "src/lib/machines/budget.ts",
    "src/lib/ui/GamepadHelp.svelte",
    "src/routes/g/[slug]/+page.svelte",
  ];
  const browser = sourceFiles.filter(
    path =>
      /\.(?:svelte|ts)$/.test(path) &&
      !/^src\/(?:lib\/server|stories)\/|\+server\.ts$|\.server\.ts$/.test(path) &&
      !others.includes(path),
  );
  const endless = browser.filter(path =>
    [...readFileSync(path, "utf8").matchAll(/(?<![\w.$])fetch\((?!\))[^;]*/g)].some(
      ([call]) => !/waitOrLeave\(|waitBudget\(|keepalive: true/.test(call),
    ),
  );
  expect(endless).toEqual([]);
});

it("asks what is drawn, and shows things over everything, only through the helpers that also work in Safari 16.4", () => {
  const helpers = ["src/lib/is-shown.ts", "src/lib/ui/on-top.ts"];
  expect(
    sourceFiles.filter(
      path =>
        !helpers.includes(path) &&
        /\b(?:checkVisibility|showPopover|hidePopover|togglePopover)\b|matches\(\s*["'`]:popover-open/.test(
          readFileSync(path, "utf8"),
        ),
    ),
  ).toEqual([]);
});

it("every frame has a sandbox, and none may take our page away", () => {
  const unsafe = (source: string) =>
    [...source.matchAll(/<iframe\b(?:\{[^}]*\}|[^>{])*>/g)].filter(([frame]) => !/\ssandbox=(?:"|\{)/.test(frame))
      .length + [...source.matchAll(/allow-top-navigation/g)].length;
  expect(files("src").filter(path => unsafe(readFileSync(path, "utf8")))).toEqual([]);
  expect(files("src").filter(path => /<iframe\b/.test(readFileSync(path, "utf8")))).not.toEqual([]);
  expect(unsafe("<iframe src={frame} onload={event => ready(event)}></iframe>")).toBe(1);
  expect(unsafe('<iframe src="/a" sandbox="allow-scripts allow-top-navigation"></iframe>')).toBe(1);
  expect(unsafe("<iframe onload={event => ready(event)} sandbox={MAY}></iframe>")).toBe(0);
});

it("imports UI components directly, never through the folder or index", () => {
  const wrong: string[] = [];
  for (const path of sourceFiles) {
    for (const from of imports(path)) {
      const to = target(path, from) ?? from;
      if (/^\/?(?:src\/)?lib\/ui(?:\/index(?:\.[jt]s)?)?\/?$/.test(to)) wrong.push(`${path} -> ${from}`);
    }
  }
  expect(wrong).toEqual([]);
});

it("checks address shapes before queries and requires a strict Origin check on each browser API mutation", () => {
  // sendBeacon authenticates a beat only with the play token in its body.
  const beat = "src/routes/api/play/beat/+server.ts";
  // Only the optional stream follow-up may read the viewer, inside the same-origin branch.
  function safeBeat(source: string) {
    const file = parse(beat, source);
    function unsafe(node: ts.Node): boolean {
      if (ts.isIfStatement(node) && node.expression.getText(file) === 'request.headers.get("origin") === url.origin')
        return !!node.elseStatement && unsafe(node.elseStatement);
      if (ts.isIdentifier(node) || ts.isStringLiteralLike(node)) return node.text === "locals";
      return !!ts.forEachChild(node, unsafe);
    }
    return !/\bcookies\b/.test(source) && !unsafe(file);
  }
  expect(safeBeat(readFileSync(beat, "utf8"))).toBe(true);
  const same = 'if (request.headers.get("origin") === url.origin)';
  expect(safeBeat(`${same} use(event.locals);`)).toBe(true);
  for (const bad of [
    `${same} use(event.cookies);`,
    `${same} ok(); else use(event.locals);`,
    `${same} ok(); use(event["locals"]);`,
    'if (request.headers.get("origin")) use(event.locals);',
    `const { locals } = event; ${same} ok();`,
  ])
    expect(safeBeat(bad), bad).toBe(false);
  const handler = /^(GET|HEAD|OPTIONS|POST|PUT|PATCH|DELETE|fallback)$/;
  const mutation = /^(POST|PUT|PATCH|DELETE|fallback)$/;
  // Existing playtest and page handlers, and staff and v1 handlers using shared dispatch.
  const existing = new Set([
    "api/playtest/[slug]",
    "api/pages/[handle]/report",
    "api/staff/games/[slug]",
    "api/staff/games/[slug]/store",
    "api/staff/reports/[slug]",
    "api/v1/games/[game]/playtesters/[handle]",
  ]);
  function guards(path: string, source?: string) {
    const route = addressOf(path).slice(1);
    const origin = /^(?:api|staff)(?:\/|$)/.test(route) && path !== beat && !/^api\/(v1|auth|test-sink)\//.test(route);
    const param = !existing.has(route) && path.match(/\[(slug|handle)\]/)?.[1];
    if (!origin && !param) return;
    const file = parse(path, source);
    function check(method: string, body: ts.Node | undefined, door?: string) {
      if (param && handler.test(method)) {
        const shape = param === "slug" ? /^slugProblem\(params\.slug\)$/ : /^!validHandle\(params\.handle\)$/;
        const statements = body && ts.isBlock(body) ? body.statements : [];
        const index = statements.findIndex(
          s =>
            ts.isIfStatement(s) &&
            shape.test(s.expression.getText(file)) &&
            ts.isReturnStatement(s.thenStatement) &&
            /\b404\b/.test(s.thenStatement.getText(file)),
        );
        expect(index, `${path} ${method} needs a ${param} guard`).toBeGreaterThanOrEqual(0);
        for (const statement of statements
          .slice(0, index)
          .filter(node => !gateLines(path).includes(onOneLine(node.getText(file)))))
          expect(statement.getText(file), path).not.toMatch(/\bawait\b|\bparams\b|\b(?:slug|handle)\b/);
      }
      if (origin && mutation.test(method))
        expect(door, `${path} ${method} must stand behind fromHere or signedIn`).toMatch(/^(?:fromHere|signedIn)/);
    }
    const wrappers = file.statements.flatMap(one =>
      ts.isImportDeclaration(one) &&
      ts.isStringLiteral(one.moduleSpecifier) &&
      /\/(?:player|staff)\.server\.ts$/.test(one.moduleSpecifier.text) &&
      one.importClause?.namedBindings &&
      ts.isNamedImports(one.importClause.namedBindings)
        ? one.importClause.namedBindings.elements
            .filter(({ propertyName }) => !propertyName)
            .map(({ name }) => name.text)
        : [],
    );
    for (const { name, value, door } of exportsOf(path, source)) {
      // A key's press as a player, or with a staff code, goes through one wrapper, which checks the address and runs what the site runs.
      if (/^api\/v1\/(?:player|staff)\//.test(route) && value && ts.isCallExpression(value)) {
        const called = value.expression.getText(file);
        if (
          (route.startsWith("api/v1/staff/") ? /^(opens|decides)$/ : /^(asPlayer|reads|saves)$/).test(called) &&
          wrappers.includes(called)
        )
          continue;
      }
      const written =
        value && (ts.isArrowFunction(value) || ts.isFunctionExpression(value) || ts.isFunctionDeclaration(value));
      // A handler passed on from another file would put its checks outside the one being read.
      check(name, written ? value.body : undefined, door);
    }
  }
  for (const path of files("src/routes", /^\+server\.ts$/)) guards(path);

  const from = (folder: string, names = "fromHere") =>
    `import { ${names} } from "${"../".repeat(folder.split("/").length + 1)}lib/server/from-here.ts"; `;
  const allowed = [
    ["staff/desk", from("staff/desk") + "export const POST = fromHere(() => save());"],
    ["staff/desk", from("staff/desk", "signedIn") + "export const POST = signedIn((_, viewer) => save(viewer));"],
    ["(staff)/api/staff/notes", from("(staff)/api/staff/notes") + "export const POST = fromHere(() => save());"],
    ["api/staff/notes", "export const GET = () => read();"],
    [
      "api/v1/player/makers/[handle]",
      'import { asPlayer } from "../../player.server.ts"; export const POST = asPlayer(site.POST);',
    ],
    [
      "api/v1/staff/games/[slug]",
      'import { decides } from "../../staff.server.ts"; export const POST = decides(decideTypedGame);',
    ],
  ];
  const refused = [
    ["api/v1/player/makers/[handle]", "export const POST = () => save();"],
    ["api/v1/player/makers/[handle]", "export const POST = other(save);"],
    [
      "api/v1/player/makers/[handle]",
      'import { reads } from "../../player.server.ts"; import { asPlayer } from "../run.ts"; export const POST = asPlayer(site.POST);',
    ],
    ["api/v1/player/makers/[handle]", "const asPlayer = run => run; export const POST = asPlayer(site.POST);"],
    ["api/v1/staff/games/[slug]", "export const POST = decides(decideTypedGame);"],
    [
      "api/v1/staff/games/[slug]",
      'import { asPlayer } from "../../../player/player.server.ts"; export const POST = asPlayer(site.POST);',
    ],
    ["staff/desk", "export const POST = () => save();"],
    ["(team)/staff/desk", "export const POST = () => save();"],
    ["[[lang]]/api/staff/notes", "export const POST = () => save();"],
    ["staff/desk", "export const POST = fromHere(() => save());"],
    ["staff/desk", 'import { fromHere } from "../save.ts"; export const POST = fromHere(() => save());'],
    ["staff/desk", "const fromHere = run => run; export const POST = fromHere(() => save());"],
    ["staff/desk", from("staff/desk", "empty as fromHere") + "export const POST = fromHere(() => save());"],
    ["staff/desk", from("staff/desk") + "export const POST = fromHere(save);"],
    ["staff/desk", from("staff/desk") + "export const POST = open ? () => save() : fromHere(() => save());"],
    ["staff/desk", from("staff/desk") + "export const POST = () => { save(); return fromHere(() => save()); };"],
    // A read's door lets through what says nothing of where it came from.
    ["staff/desk", from("staff/desk", "notFromElsewhere") + "export const POST = notFromElsewhere(() => save());"],
    ["api/staff/notes", 'export { POST } from "../save.ts";'],
    ["api/staff/notes", 'export * from "../save.ts";'],
    ["api/staff/notes", "export import POST = save.POST;"],
    ["api/staff/notes", "export const { POST } = save;"],
  ];
  for (const [folder, source] of allowed) guards(`src/routes/${folder}/+server.ts`, source);
  for (const [folder, source] of refused)
    expect(() => guards(`src/routes/${folder}/+server.ts`, source), `${folder}: ${source}`).toThrow();
});

it("stores a picture a person sends only from the places that clean it", () => {
  const using = (call: RegExp) =>
    files("src")
      .filter(path => call.test(readFileSync(path, "utf8")))
      .sort();
  expect(using(/\bcleanPicture\(/)).toEqual([
    "src/features/games/pictures.ts",
    "src/features/looks/store/claim.ts",
    "src/features/profiles/editor.ts",
    "src/lib/files/picture.ts",
  ]);
  expect(using(/\bstoreUpload\(/)).toEqual(["src/features/games/clips.ts", "src/features/games/pictures.ts"]);
  // The rest store a game's own files or the .zip they come in, a fan clip, a clip's versions, a short-lived note, the mark of a game that was taken down, or an exact copy of a locked file. A new
  // place that stores what a person sends as a picture cleans it first.
  expect(using(/\bfiles\.put(?:Stream)?\(/)).toEqual([
    "src/features/childsafety/move.ts",
    "src/features/creators/files.ts",
    "src/features/gamefiles/pull.ts",
    "src/features/gamefiles/uploads.ts",
    "src/features/gamefiles/zip-game.ts",
    "src/features/games/fake-encoder.ts",
    "src/features/games/ladders.ts",
    "src/features/games/media.ts",
    "src/features/games/undo.ts",
    "src/features/profiles/editor.ts",
    "src/features/record/repository.ts",
    "src/lib/files/off.ts",
  ]);
  expect(readFileSync("src/features/creators/files.ts", "utf8").match(/\bfiles\.put(?:Stream)?\([^;]+/g)).toEqual([
    "files.putStream(key, passing, bytes)",
  ]);
});

it("every route that saves what people post writes down its look, and has it looked at", () => {
  const SAVES = /^(?:saveReview|answerReview|startTalk|editTalk|reply|editReply)$/;
  /** Each call in a file that saves words, by whatever name its module goes. */
  const savesIn = (file: ts.Node) => {
    const saves: { store: string; looked: boolean }[] = [];
    const visit = (node: ts.Node, looked: boolean) => {
      const callee = ts.isCallExpression(node) ? node.expression : undefined,
        named = callee && ts.isPropertyAccessExpression(callee) ? callee.name.text : (callee?.getText() ?? "");
      if (ts.isCallExpression(node) && SAVES.test(named)) {
        const store = node.arguments[0]?.getText() ?? "",
          // Taking a review away saves no words.
          takesAway = named === "saveReview" && node.arguments.at(-1)?.kind === ts.SyntaxKind.NullKeyword;
        if (/^(?:\w+\s*\.\s*)?(?:review|talk)Repository\(/.test(store) && !takesAway) saves.push({ store, looked });
      }
      ts.forEachChild(node, child => visit(child, looked || named === "andLook"));
    };
    visit(file, false);
    return saves;
  };
  const inSample = (source: string) =>
    savesIn(ts.createSourceFile("a.ts", source, ts.ScriptTarget.Latest, true)).map(({ looked }) => looked);
  expect(inSample("talks.startTalk(talkRepository(), body);")).toEqual([false]);
  expect(inSample("talks.startTalk(talks.talkRepository(), body);")).toEqual([false]);
  expect(inSample("andLook(root, me, reply(\n  talkRepository(), body));")).toEqual([true]);
  expect(inSample("saveReview(reviewRepository(), id, null);")).toEqual([]);
  expect(inSample("editReply(talkRepository(), id, null);")).toEqual([false]);

  const saves = files("src/routes").flatMap(path => savesIn(parse(path)).map(save => ({ path, ...save })));
  expect(saves).toHaveLength(8);
  for (const { path, store, looked } of saves) {
    expect(store, path).toMatch(/^\w+Repository\((?:undefined, ){1,2}(?:event\.locals\.|locals\.)?root\.looker\)$/);
    expect(looked, path + " has it looked at").toBe(true);
  }
});

it("keeps SvelteKit's origin protection for form actions", () => {
  // SvelteKit 3 is configured in vite.config.ts in this app.
  const configs = readdirSync(".").filter(name => /^(vite|svelte)\.config\.[cm]?[jt]s$/.test(name));
  expect(configs.length).toBeGreaterThan(0);
  for (const path of configs)
    expect(readFileSync(path, "utf8"), path).not.toMatch(
      /\b(checkOrigin|csrf)\b["']?\s*:\s*false\b|\btrustedOrigins\b/,
    );
});

it("keeps reading-page words inside pages, routes and their stories", () => {
  for (const path of sourceFiles) {
    // What the helper may answer from is what those pages say. It is read on the server, and the browser barrel can't reach it.
    if (/^src\/(features\/pages|routes|stories)\//.test(path) || path === "src/features/helpchat/pages.ts") continue;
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
    expect(readFileSync(path, "utf8"), path).not.toMatch(
      /\b(fetch|XMLHttpRequest|WebSocket|Date\.now|performance\.now|setTimeout|setInterval)\s*\(|new Date\(\s*\)/,
    );
    for (const from of imports(path)) {
      const to = target(path, from);
      const next = [to, to + ".ts", to + "/index.ts"].find(file => file && source.has(file));
      expect(next, path + " -> " + from).toBeDefined();
      if (next) visit(next);
    }
  }
  for (const path of source)
    if (
      /^src\/features\/(shell\/(host|old-addresses|back)|pages\/(help\/(articles|search)|landing\/wall))\.ts$/.test(
        path,
      )
    )
      visit(path);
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
      expect(readFileSync(path, "utf8")).toContain(
        'import type { QuestionId } from "../features/games/games.browser.ts"',
      );
    } else expect(imports(path), path).toEqual([]);
  }
});

it("allows only static public GitHub links in site, help and company words", () => {
  for (const path of sourceFiles) {
    if (
      path.endsWith("-LICENSE.txt") ||
      path === "src/features/profiles/social.ts" ||
      /^src\/features\/gamefiles\/github[^/]*\.ts$/.test(path)
    )
      continue;
    let source = readFileSync(path, "utf8");
    if (/^src\/lib\/words\/(site|help|company)\//.test(path)) {
      expect(source, path).not.toMatch(/api\.github\.com|\bfetch\b/i);
      source = source.replace(/(["'])https:\/\/github\.com\/[\w./#?-]*\1/g, "");
    }
    expect(source, path).not.toMatch(/\bgithub\.com\b/i);
  }
});

it("the fake GitHub adapter is reachable only through the nonproduction branch", async () => {
  expect(sourceFiles.filter(path => imports(path).some(from => from.includes("fake-github")))).toEqual([
    "src/features/gamefiles/github.ts",
  ]);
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
  expect(files("src").filter(path => imports(path).some(name => name.includes("fake-encoder")))).toEqual([
    "src/features/games/clips.ts",
  ]);
  const { encoderOf } = await import("../src/features/games/clips.ts");
  const real = { stream: async () => {}, line: async () => {} };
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
    for (const match of source.matchAll(
      /\b(?:INSERT\s+INTO|UPDATE(?!\s+SET\b)|DELETE\s+FROM)\s+(?:ONLY\s+)?(?:["\w]+\.)?"?(\w+)/gi,
    ))
      expect(match[1], match[0]).toBe("InboxState");
  }
});

it("keeps handing a studio's question to Ruken out until it is built", () => {
  for (const path of sourceFiles) expect(readFileSync(path, "utf8"), path).not.toMatch(/Pass it to Ruken/);
});

it("keeps people below games with only accounts and library dependencies", () => {
  expect(BARRELS).toContain("people");
  const index = LAYERS.indexOf("src/features/people");
  expect(LAYERS[index - 1]).toBe("src/features/membership");
  expect(LAYERS[index + 1]).toBe("src/features/games");
  for (const path of files("src/features/people"))
    for (const from of imports(path)) {
      const to = target(path, from);
      if (to) expect(to, path).toMatch(/^src\/(?:lib|features\/(?:accounts|people))\//);
    }
});

it("only the people repository accesses limits and friend settings outside account purge", () => {
  for (const path of sourceFiles) {
    if (path === "src/features/people/repository.ts") continue;
    let source = readFileSync(path, "utf8");
    if (path === "src/features/accounts/store/purge.ts")
      source = source.replace(/^export function finishDeletion\([\s\S]*?^}/m, purge =>
        purge.replace(/\btx\.(personLimit|friendSettings)\.deleteMany\s*\(/g, ""),
      );
    expect(source.match(/\b(?:[Pp]ersonLimit|[Ff]riendSettings)\b/g), path).toBeNull();
  }
});

it("classifies every repository and tracks adoption of the people rule", () => {
  const showing = ["actions", "feed", "gethelp", "inbox", "profiles", "reviews", "sends", "talks", "texts", "notices"];
  const exceptions = {
    accounts: "Own account and purge",
    checks: "Staff and Studio views are unfiltered",
    childsafety: "The Owner's cases",
    creators: "Posts through canSee; own drafts, marks and channels by person; staff by power",
    gamefiles: "Game files only",
    games: "Maker credits remain visible",
    kit: "A person's own reports; makers' totals",
    helpchat: "A person's own chat; staff by power",
    languages: "A game's own words in other languages, the same for everybody; drafts for its maker and staff",
    letters: "Messages to Ruken from anyone; staff by power",
    looks: "What the AI reads of a post, whoever limited whom",
    membership: "Own membership",
    money: "Own money by who shares it; staff by power; the split page has shares and no amounts",
    people: "Owns the rule",
    play: "Own sessions",
    playtest: "Studio view of the maker's own playtesters",
    record: "Staff-only lines",
    staff: "Staff views are unfiltered, as section 2.2 of Slice 7 rules",
    store: "Own purchases; prices are public",
    studios: "A team's own people; asking someone keeps the rule itself",
  };
  const stores = new Set(files("src/features").flatMap(path => /^src\/features\/[^/]+\/store(?=\/)/.exec(path) ?? []));
  const found = [...files("src/features", /repository\.ts$/), ...stores],
    classified = [
      // The biggest are a folder of files that `repository.ts` passes on. Money and creators have the folder and no other.
      ...[...showing, ...Object.keys(exceptions)].map(
        name => "src/features/" + name + (name === "money" || name === "creators" ? "/store" : "/repository.ts"),
      ),
      // The store's second one, for makers and staff, and the rest of staff's.
      "src/features/store/selling-repository.ts",
      "src/features/staff/store",
      ...["accounts", "games", "looks", "profiles"].map(name => `src/features/${name}/store`),
    ];
  /** Each repository that is only in one of the two lists. */
  const unmatched = (all: string[]) => [
    ...all.filter(path => !classified.includes(path)),
    ...classified.filter(path => !all.includes(path)),
  ];
  expect(unmatched(found)).toEqual([]);
  for (const path of [
    "src/features/shop/repository.ts",
    "src/features/store/other-repository.ts",
    "src/features/kit/selling-repository.ts",
    "src/features/kit/store",
  ])
    expect(unmatched([...found, path])).toEqual([path]);
  for (const path of [
    "src/features/kit/repository.ts",
    "src/features/store/repository.ts",
    "src/features/store/selling-repository.ts",
  ])
    expect(unmatched(found.filter(one => one !== path))).toEqual([path]);
  for (const name of showing) {
    const home = "src/features/" + name + "/",
      paths = [home + "repository.ts", ...files("src/features").filter(path => path.startsWith(home + "store/"))];
    const usesRule = paths.some(path =>
      parse(path).statements.some(
        node =>
          ts.isImportDeclaration(node) &&
          node.importClause &&
          !node.importClause.isTypeOnly &&
          ts.isStringLiteral(node.moduleSpecifier) &&
          target(path, node.moduleSpecifier.text) === "src/features/people/people.ts" &&
          (node.importClause.name ||
            (node.importClause.namedBindings &&
              (ts.isNamespaceImport(node.importClause.namedBindings) ||
                node.importClause.namedBindings.elements.some(binding => !binding.isTypeOnly)))),
      ),
    );
    expect(usesRule, home).toBe(true);
  }
});

it("keeps the video choice on device and the reverse block private", () => {
  for (const path of sourceFiles) {
    const source = readFileSync(path, "utf8");
    if (path !== "src/lib/files/video-quality.ts" && path !== "src/features/pages/legal/cookies.ts")
      expect(source.includes("rk_video_quality"), path).toBe(false);
    // app.html puts it on the page before anything is drawn.
    if (!["src/lib/ui/moves.ts", "src/app.html", "src/features/pages/legal/cookies.ts"].includes(path))
      expect(source.includes("rk_motion"), path).toBe(false);
    if (path.startsWith("src/routes/") || path.endsWith(".svelte"))
      expect(source.includes("blockedMe"), path).toBe(false);
  }
});

/** Whether this gives a piece of SQL: Prisma's own `sql`, `join`, `raw` or `empty`, either side of a choice, one of several, what a function answers, or a name in `pieces`. */
function isPiece(node: ts.Node | undefined, pieces: ReadonlySet<string>): boolean {
  const is = (one: ts.Node | undefined) => isPiece(one, pieces);
  if (!node) return false;
  if (ts.isIdentifier(node)) return pieces.has(node.text);
  if (ts.isTaggedTemplateExpression(node)) return /^(?:Prisma\.)?sql$/.test(node.tag.getText());
  if (ts.isCallExpression(node))
    return /^Prisma\.(?:sql|join|raw)$/.test(node.expression.getText()) || is(node.expression);
  if (ts.isPropertyAccessExpression(node)) return node.getText() === "Prisma.empty" || is(node.expression);
  if (
    ts.isElementAccessExpression(node) ||
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isNonNullExpression(node)
  )
    return is(node.expression);
  if (ts.isConditionalExpression(node)) return is(node.whenTrue) || is(node.whenFalse);
  if (ts.isBinaryExpression(node)) return is(node.left) || is(node.right);
  if (ts.isObjectLiteralExpression(node))
    return node.properties.some(one => ts.isPropertyAssignment(one) && is(one.initializer));
  if (ts.isArrowFunction(node) && !ts.isBlock(node.body)) return is(node.body);
  if (!ts.isArrowFunction(node) && !ts.isFunctionExpression(node) && !ts.isFunctionDeclaration(node)) return false;
  let gives = false;
  (function visit(at: ts.Node) {
    if (ts.isReturnStatement(at)) gives ||= is(at.expression);
    else if (!ts.isFunctionLike(at)) ts.forEachChild(at, visit);
  })(node.body!);
  return gives;
}
/** The names a file gives to pieces of SQL. `known` holds those that other files give out, and one it loads counts too. */
function piecesIn(file: ts.SourceFile, known: ReadonlySet<string> = new Set()): Set<string> {
  const names = new Set<string>();
  for (let before = -1; before < names.size;) {
    before = names.size;
    (function visit(node: ts.Node) {
      if (ts.isImportSpecifier(node) && known.has((node.propertyName ?? node.name).text)) names.add(node.name.text);
      if (
        (ts.isVariableDeclaration(node) || ts.isParameter(node)) &&
        ts.isIdentifier(node.name) &&
        (/^Prisma\.Sql$/.test(node.type?.getText() ?? "") || isPiece(node.initializer, names))
      )
        names.add(node.name.text);
      if (ts.isFunctionDeclaration(node) && node.name && node.body && isPiece(node, names)) names.add(node.name.text);
      ts.forEachChild(node, visit);
    })(file);
  }
  return names;
}
/** The queries that take a piece of SQL for a value. Prisma puts pieces together only inside its own `sql`, and sends any other as text. */
function piecesAsValues(file: ts.SourceFile, known?: ReadonlySet<string>): string[] {
  const pieces = piecesIn(file, known),
    found: string[] = [];
  (function visit(node: ts.Node) {
    if (
      ts.isTaggedTemplateExpression(node) &&
      /\.\$(?:queryRaw|executeRaw)$/.test(node.tag.getText()) &&
      ts.isTemplateExpression(node.template)
    )
      for (const { expression } of node.template.templateSpans)
        if (isPiece(expression, pieces)) found.push(expression.getText());
    ts.forEachChild(node, visit);
  })(file);
  return found;
}
it("puts pieces of SQL together only inside Prisma's own sql", () => {
  // Only a file that names Prisma can make one, and only a file that asks in SQL can use one wrongly.
  const sources = files("src", /\.ts$/).map(path => ({ path, source: readFileSync(path, "utf8") }));
  const known = new Set(
    sources
      .filter(({ source }) => source.includes("Prisma."))
      .flatMap(({ path, source }) => {
        const file = parse(path, source),
          names = piecesIn(file);
        return file.statements
          .flatMap(one =>
            !ts.canHaveModifiers(one) || !ts.getModifiers(one)?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword)
              ? []
              : ts.isVariableStatement(one)
                ? one.declarationList.declarations.map(({ name }) => name.getText())
                : ts.isFunctionDeclaration(one) && one.name
                  ? [one.name.text]
                  : [],
          )
          .filter(name => names.has(name));
      }),
  );
  expect(known.has("OF_NOW")).toBe(true);
  for (const { path, source } of sources)
    if (/\$(?:queryRaw|executeRaw)/.test(source)) expect(piecesAsValues(parse(path, source), known), path).toEqual([]);

  const wrong = (source: string, given: string[] = []) =>
    piecesAsValues(parse("src/features/money/store/one.ts", source), new Set(given));
  expect(wrong("const OLD = Prisma.sql`x`; db.$queryRaw<Row[]>`SELECT 1 WHERE ${OLD}`")).toEqual(["OLD"]);
  expect(wrong("const TABLE: Of = {\n a: Prisma.sql`x` }; tx.$executeRaw`SELECT 1 FROM ${TABLE[kind]}`")).toEqual([
    "TABLE[kind]",
  ]);
  expect(
    wrong('import { OF_NOW as now } from "./months.ts"; db.$queryRaw`SELECT 1 WHERE ${now} AND id = ${id}`', [
      "OF_NOW",
    ]),
  ).toEqual(["now"]);
  expect(
    wrong(
      "const at = (month: Month) => Prisma.sql`x`; db.$queryRaw`SELECT 1 WHERE ${at(month)} AND ${Prisma.join(ids)} AND ${on ? Prisma.sql`y` : Prisma.empty}`",
    ),
  ).toHaveLength(3);
  expect(
    wrong("function at(column: Prisma.Sql) { return Prisma.sql`x`; } db.$queryRaw`SELECT 1 WHERE ${at(b)}`"),
  ).toEqual(["at(b)"]);
  expect(
    wrong(
      "const OLD = Prisma.sql`x`; db.$queryRaw(Prisma.sql`SELECT 1 WHERE ${OLD} AND id = ${id}`); db.$queryRaw`SELECT ${`${id}`}, ${ids.join()}`",
    ),
  ).toEqual([]);
});

it("keeps the record directly above the shell, with only library dependencies", () => {
  expect(BARRELS).toContain("record");
  const index = LAYERS.indexOf("src/features/record");
  expect(LAYERS[index - 1]).toBe("src/features/shell");
  expect(LAYERS[index + 1]).toBe("src/features/accounts");
  // The polyfill is the clock's own date package, and no other package is let in.
  for (const path of files("src/features/record"))
    for (const from of imports(path))
      if (from !== "@js-temporal/polyfill")
        expect(target(path, from) ?? from, path).toMatch(/^src\/(?:lib|features\/record)\//);
});

describe("the store, the kit, the money and creators", () => {
  const store = "src/features/store/",
    players = store + "repository.ts",
    buying = store + "buying.ts";
  const money = "src/features/money/",
    ledger = money + "store/ledger.ts",
    payday = money + "payday.ts";
  const all = (kinds = /\.ts$/): Source[] => files("src", kinds).map(path => [path]);

  /** The innermost named function a node is written in. */
  function owner(node: ts.Node): { name: string; body: ts.FunctionLikeDeclaration } | undefined {
    for (let at: ts.Node | undefined = node.parent; at; at = at.parent) {
      if ((ts.isFunctionDeclaration(at) || ts.isMethodDeclaration(at)) && at.name)
        return { name: at.name.getText(), body: at };
      if (
        (ts.isVariableDeclaration(at) || ts.isPropertyAssignment(at)) &&
        at.initializer &&
        (ts.isArrowFunction(at.initializer) || ts.isFunctionExpression(at.initializer))
      )
        return { name: at.name.getText(), body: at.initializer };
    }
    return undefined;
  }
  const home = (node: ts.Node) => owner(node)?.name ?? "";

  /** Each place that names one of these tables, by its Prisma name or in a string, and what it asks of it. */
  function uses([path, source]: Source, tables: string[]) {
    // A second relation to one table is the plural and more, as `extraPurchasesAsMaker` is.
    const own = new RegExp(`^(?:${tables.join("|")})(?:s\\w*)?$`),
      written = new RegExp(`\\b(?:${tables.join("|")})(?:s\\w*)?\\b`, "i");
    const found: { asks: string; text: string; home: string; node: ts.Node }[] = [];
    // Most files name none of them, and parsing all of src/ is slow.
    if (written.test(source ?? readFileSync(path, "utf8")))
      (function visit(node: ts.Node) {
        const quoted =
          ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node);
        if (ts.isIdentifier(node) ? own.test(node.text) : quoted && written.test(node.text)) {
          // `tx.table.find` and `tx["table"].find` ask it of the whole left side, and `table.find` of the name alone.
          const { parent } = node,
            table =
              (ts.isPropertyAccessExpression(parent) && parent.name === node) || ts.isElementAccessExpression(parent)
                ? parent
                : node;
          const asks =
            ts.isPropertyAccessExpression(table.parent) && table.parent.expression === table
              ? table.parent.name.text
              : "";
          found.push({ asks, text: quoted ? node.text : parent.getText(), home: home(node), node });
        }
        ts.forEachChild(node, visit);
      })(parse(path, source));
    return found;
  }

  it("each imports only the features named for it", () => {
    // Money asks the people rule whom a maker may ask to share, and who can open the page that shows the shares.
    const may = {
      kit: "shell|record|accounts|games|play|actions|kit",
      store: "record|accounts|membership|games|play|actions|kit|store",
      money: "record|accounts|membership|people|games|play|creators|store|money",
      creators: "record|accounts|people|games|play|actions|creators",
    };
    const strays =
      (name: keyof typeof may) =>
      ([path, source]: Source) =>
        imports(path, source)
          .map(to => target(path, to) ?? "src/lib/")
          .filter(to => !new RegExp(`^src/(?:lib|features/(?:${may[name]}))/`).test(to))
          .map(to => `${path} -> ${to}`);
    for (const name of ["kit", "store", "money", "creators"] as const)
      expect(files("src/features/" + name).flatMap(path => strays(name)([path]))).toEqual([]);
    const kit = "src/features/kit/kit.ts",
      from = (path: string) => `import { one } from "${path}";`;
    proves(
      strays("kit"),
      [
        [kit, from("../store/store.ts")],
        [kit, from("../membership/membership.ts")],
        [kit, 'const one = await import("../studio/studio.ts");'],
      ],
      [
        [kit, from("../play/play.ts")],
        [kit, from("../shell/consent.ts")],
        [kit, from("../../lib/clock.ts")],
      ],
    );
    proves(
      strays("store"),
      [
        [players, from("../checks/checks.ts")],
        [players, 'export { one } from "../staff/staff.ts";'],
        [players, from("../../routes/make/studio.server.ts")],
      ],
      [
        [players, from("../kit/kit.ts")],
        [players, from("../membership/membership.ts")],
      ],
    );
    proves(
      strays("money"),
      [
        [payday, from("../staff/staff.ts")],
        [payday, from("../kit/kit.ts")],
      ],
      [
        [payday, from("../store/store.ts")],
        [payday, from("../people/people.ts")],
        [payday, from("../creators/creators.ts")],
        [payday, 'import { z } from "zod";'],
      ],
    );
    // Nothing of creators can touch the ledger, lock a post or look at one: whoever composes them hands the function over.
    const posts = "src/features/creators/posts.ts";
    proves(
      strays("creators"),
      [
        [posts, from("../money/money.ts")],
        [posts, from("../childsafety/childsafety.ts")],
        [posts, from("../looks/looks.ts")],
        [posts, from("../feed/feed.ts")],
      ],
      [
        [posts, from("../games/games.ts")],
        [posts, from("../people/people.ts")],
        [posts, from("./states.ts")],
      ],
    );
  });

  /** The functions that may read a draft, as `path name`: all for the maker, staff or the purge. A unit that writes one adds it here. */
  const DRAFT_READERS = [
    "src/features/accounts/store/games.ts leaveGames",
    "src/features/accounts/store/games.ts stopSelling",
    "src/features/accounts/store/files.ts heldFiles",
    "src/features/accounts/store/purge.ts finishDeletion",
    ...[
      "extrasIn",
      "extraBy",
      "inStore",
      "addDraft",
      "saveDraft",
      "sendDraft",
      "dropDraft",
      "pictureIsFree",
      "extraPicture",
      "acceptExtra",
    ].map(name => `src/features/store/selling-repository.ts ${name}`),
    ...[
      "achievementsIn",
      "achievementBy",
      "inUse",
      "addDraft",
      "saveDraft",
      "sendDraft",
      "dropDraft",
      "acceptAchievement",
    ].map(name => `src/features/kit/repository.ts ${name}`),
    ...[
      "holdListing",
      "waitingListing",
      "waitingListings",
      "playedListing",
      "decideListing",
      "withReasons",
      "waitingLanguage",
      "waitingLanguages",
    ].map(name => `src/features/checks/repository.ts ${name}`),
    ...["languagesIn", "add", "save", "asking", "send", "drop", "takeOff", "fillLanguage", "acceptLanguage"].map(
      name => `src/features/languages/repository.ts ${name}`,
    ),
    "src/features/gethelp/repository.ts listingNews",
    // A picture that waits on one is looked at, locked and put back like any other in the game.
    "src/features/record/repository.ts takeFile",
    ...["sells", "fileById", "newFiles"].map(name => `src/features/games/store/files.ts ${name}`),
    "src/features/games/store/media.ts roomFor",
    "src/features/staff/store/reads.ts waitingCounts",
    ...["listingRows", "saidOf"].map(name => `src/features/staff/store/first-week.ts ${name}`),
  ];
  const drafts = (readers: string[]) => (one: Source) =>
    uses(one, ["extraDraft", "achievementDraft", "languageDraft"])
      .filter(({ home }) => one[0] === players || !readers.includes(`${one[0]} ${home}`))
      .map(({ text }) => `${one[0]} reads a draft: ${text}`);

  it("no read for a player names a draft", () => {
    expect(all().flatMap(drafts(DRAFT_READERS))).toEqual([]);
    const selling = store + "selling-repository.ts";
    proves(
      drafts([selling + " draftOf", players + " onShelf"]),
      [
        [players, "export const onShelf = () => prisma().extraDraft.findMany();"],
        [selling, "export const onShelf = () => prisma().extraDraft.findMany();"],
        [selling, "export const onShelf = () => prisma().gameExtra.findMany({ include: { extraDraft: true } });"],
        [
          "src/features/games/store/page.ts",
          "export const gamePage = () => prisma().game.findFirst({ select: { achievementDrafts: true } });",
        ],
        [players, 'export const onShelf = () => prisma().$queryRaw`SELECT name FROM "ExtraDraft" WHERE id = ${id}`;'],
      ],
      [
        [selling, "export const draftOf = (id: string) => prisma().extraDraft.findUnique({ where: { id } });"],
        [
          selling,
          "export function draftOf(db: Tx) { return db.gameExtra.findMany({ include: { extraDraft: true } }); }",
        ],
        [players, "// An ExtraDraft is never read here.\nexport const onShelf = () => prisma().gameExtra.findMany();"],
      ],
    );
  });

  const READS = /^(?:find\w+|count|aggregate|groupBy)$/;
  /** A change of a table in SQL, or through another table's relation. */
  const CHANGES =
    /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM|TRUNCATE)\s+(?!SKIP|NOWAIT|OF\b)|\b(?:create|update|upsert|delete|connect|disconnect|set)(?:Many|OrCreate)?\s*:/i;
  /** A sale, a check, a payment and a refund are added and read. The database refuses the rest too. */
  const kept = (one: Source) =>
    uses(one, ["extraPurchase", "listingCheck", "membershipCharge", "membershipRefund"])
      .filter(({ asks, text }) => (asks ? !READS.test(asks) && !/^create(?:Many)?$/.test(asks) : CHANGES.test(text)))
      .map(({ text }) => `${one[0]} changes what is only added: ${text}`);

  it("nothing changes or removes a sale, a check, a payment or a refund", () => {
    expect(all().flatMap(kept)).toEqual([]);
    proves(
      kept,
      [
        [players, "tx.extraPurchase.update({})"],
        [players, 'tx["extraPurchase"].deleteMany({})'],
        [players, "const { extraPurchase } = tx; extraPurchase.delete({});"],
        [players, "tx.listingCheck.upsert({})"],
        [players, "tx.membershipCharge.updateMany({})"],
        ["src/features/membership/repository.ts", "tx.membershipRefund.delete({})"],
        [players, "tx.gameExtra.update({ data: { extraPurchases: { deleteMany: {} } } })"],
        [players, "tx.user.update({ data: { extraPurchasesAsMaker: { deleteMany: {} } } })"],
        [players, 'tx.$executeRaw`DELETE FROM "ExtraPurchase" WHERE id = ${id}`'],
      ],
      [
        [players, "tx.extraPurchase.create({ data })"],
        [players, "tx.extraPurchase.findMany({ where: { userId } })"],
        [players, 'tx.$queryRaw`SELECT id FROM "ExtraPurchase" WHERE id = ${id}`'],
        [players, "tx.user.findMany({ select: { extraPurchases: { select: { id: true } } } })"],
      ],
    );
  });

  /** One function adds a sale, in the players' repository, and only `settle` calls it. */
  function sales(all: Source[]): string[] {
    const adds = all.flatMap(one =>
      uses(one, ["extraPurchase"])
        .filter(({ asks }) => asks.startsWith("create"))
        .map(({ home }) => ({ path: one[0], home })),
    );
    const [add] = adds,
      wrong: string[] = [];
    if (!add) return wrong;
    if (adds.length > 1 || add.path !== players || !add.home)
      return ["a sale is added more than once, or outside a function of " + players];
    for (const [path, source] of all)
      if ((source ?? readFileSync(path, "utf8")).includes(add.home))
        ts.forEachChild(parse(path, source), function visit(node: ts.Node): void {
          const { parent } = node,
            named = "name" in parent && parent.name === node && !ts.isPropertyAccessExpression(parent);
          if (
            ts.isIdentifier(node) &&
            node.text === add.home &&
            !named &&
            !(path === buying && home(node) === "settle")
          )
            wrong.push(`${path} may not use ${add.home}`);
          ts.forEachChild(node, visit);
        });
    return wrong;
  }

  it("only settle adds a sale", () => {
    expect(sales(all())).toEqual([]);
    const adds: Source = [players, "export const addSale = (tx: Tx) => tx.extraPurchase.create({ data });"];
    expect(
      sales([
        adds,
        [buying, 'import { addSale } from "./repository.ts"; export async function settle() { await addSale(tx); }'],
      ]),
    ).toEqual([]);
    for (const other of [
      [buying, "export async function pay() { await addSale(tx); }"],
      [store + "shop.ts", "export const settle = () => addSale(tx);"],
      [buying, "export const settle = () => tx.extraPurchase.create({ data });"],
    ] as const)
      expect(sales([adds, other]), other[1]).not.toEqual([]);
  });

  /** The fake is reached through `payments.ts` alone, and no service of the store asks anyone outside Ruken for anything. */
  function outside([path, source]: Source): string[] {
    const loaded = imports(path, source).map(from => target(path, from) ?? from),
      wrong: string[] = [];
    if (path !== store + "payments.ts" && loaded.some(to => to.includes("fake-payments")))
      wrong.push(path + " imports the fake");
    // The Svelte pieces call Ruken's own addresses.
    if (
      path.startsWith(store) &&
      path.endsWith(".ts") &&
      (loaded.some(to => /(?:^|\/)coinflow(?:\.ts)?$/.test(to)) || /\bfetch\b/.test(code(path, source)))
    )
      wrong.push(path + " reaches a provider");
    return wrong;
  }

  it("the store reaches no provider, and production never gets the fake", async () => {
    expect(all(/\.(?:ts|svelte)$/).flatMap(outside)).toEqual([]);
    proves(
      outside,
      [
        [buying, 'import { fakePayments } from "./fake-payments.ts";'],
        ["src/routes/buy/+server.ts", 'import { fakePayments } from "../../features/store/fake-payments.ts";'],
        [buying, 'import { CoinflowAdapter } from "../membership/coinflow.ts";'],
        [buying, 'await fetch("https://example.test");'],
        [buying, "const ask = globalThis.fetch;"],
      ],
      [
        [store + "payments.ts", 'import { fakePayments } from "./fake-payments.ts";'],
        [buying, "// No fetch here.\nconst paid = await payments.pay(id, how, key);"],
      ],
    );
    const { storePaymentsOf } = await import("../src/features/store/payments.ts");
    const auth = { secret: "synthetic", baseURL: "https://example.test" };
    expect(storePaymentsOf({ auth: { ...auth, production: true } }).name).toBe("off");
    expect(storePaymentsOf({ auth: { ...auth, production: false } }).name).toBe("fake");
  });

  /** Entries and their lines are each added in one place, the ledger. Nothing changes or removes either. */
  // In postEntries alone, accept exactly the two parameterized inserts. Inspect the whole template, including everything after a bind.
  const batches = [
    'INSERT INTO "JournalEntry" (id, "idempotencyKey", period, kind, "gameId", "linesHash") SELECT * FROM unnest( ?::text[], ?::text[], ?::text[], ?::"JournalEntryKind"[], ?::text[], ?::text[] )',
    'INSERT INTO "JournalLine" (id, "entryId", account, amount, "makerUserId") SELECT * FROM unnest( ?::text[], ?::text[], ?::text[], ?::bigint[], ?::text[] )',
  ];
  function ledgerBatch(node: ts.Node) {
    if (!ts.isTemplateHead(node) || home(node) !== "postEntries" || !ts.isTemplateExpression(node.parent)) return false;
    const tag = node.parent.parent;
    if (!ts.isTaggedTemplateExpression(tag) || tag.tag.getText() !== "tx.$executeRaw") return false;
    const query = node.text + node.parent.templateSpans.map(span => "?" + span.literal.text).join("");
    return batches.includes(query.trim().replace(/\s+/g, " "));
  }
  function posts(all: Source[]): string[] {
    const writes = all.flatMap(one =>
      uses(one, ["journalEntry", "journalLine"])
        .filter(({ asks, text }) => (asks ? !READS.test(asks) : CHANGES.test(text)))
        .map(({ asks, text, node }) => ({ path: one[0], asks, text, node })),
    );
    const wrong = writes
      .filter(
        ({ path, asks, node }) =>
          path !== ledger || (!/^create(?:Many)?(?:AndReturn)?$/.test(asks) && !ledgerBatch(node)),
      )
      .map(({ path, text }) => `${path} writes the ledger: ${text}`);
    for (const table of [/journalEntry/i, /journalLine/i])
      if (writes.filter(({ text }) => table.test(text)).length > 1)
        wrong.push(`${table} is written in more than one place`);
    return wrong;
  }

  it("only the ledger adds an entry, once, and nothing changes one", () => {
    expect(posts(all())).toEqual([]);
    const entry = "tx.journalEntry.create({ data });",
      lines = "tx.journalLine.createMany({ data });";
    expect(
      posts([
        [ledger, entry + lines],
        [payday, "tx.journalLine.findMany({})"],
      ]),
    ).toEqual([]);
    const bulk = "function postEntries() { tx.$executeRaw`" + batches[1]!.replaceAll("?", "${column}") + "`; }";
    expect(posts([[ledger, bulk]])).toEqual([]);
    for (const [path, source] of [
      [payday, bulk],
      [ledger, bulk + bulk],
      [ledger, bulk.replace("postEntries", "elsewhere")],
      [ledger, bulk.replace("`;", " ON CONFLICT DO NOTHING`;")],
      [ledger, bulk.replace("amount", "other")],
      [payday, entry],
      [ledger, entry + entry],
      [ledger, "tx.journalLine.updateMany({})"],
      [ledger, "tx.journalEntry.delete({})"],
      [ledger, "const { journalLine } = tx; journalLine.deleteMany();"],
      [ledger, 'tx.$executeRaw`UPDATE "JournalLine" SET amount = 0`'],
      ["src/features/accounts/store/purge.ts", "tx.user.update({ data: { journalLines: { deleteMany: {} } } })"],
    ] as const)
      expect(posts([[path, source]]), source).not.toEqual([]);
  });

  /** What sets a payout's money aside and what settles it move money in the books, so only `payday.ts` may take either, and `money.ts` passes on neither. */
  function settles([path, source]: Source): string[] {
    const store = money + "store/payday.ts",
      loads = imports(path, source).filter(from => target(path, from) === store).length;
    // What a look finds moves a payout too, and that is all `store/looks.ts` is for.
    if (!loads || path === payday || path === money + "store/looks.ts") return [];
    const lists = [
      ...(source ?? readFileSync(path, "utf8")).matchAll(/\b(?:import|export)\s+([^;"']*?)\s*from\s*["']([^"']+)["']/g),
    ]
      .filter(([, , from]) => target(path, from!) === store)
      .map(([, list]) => list!);
    const wrong = lists.filter(
      list => list.includes("*") || /\b(?:setAside|tryAgain|settlePayout|movePayout|endHour)\b/.test(list),
    );
    return [...(lists.length < loads ? ["all of it"] : []), ...wrong].map(
      list => `${path} can settle a payout: ${list}`,
    );
  }

  it("only payday.ts sets a payout's money aside or settles one", () => {
    proves(
      settles,
      [
        [money + "money.ts", 'export * from "./store/payday.ts";'],
        [money + "money.ts", 'export { buildPayday, settlePayout } from "./store/payday.ts";'],
        ["src/features/staff/refunds.ts", 'import { setAside } from "../money/store/payday.ts";'],
      ],
      [
        [payday, 'import { setAside } from "./store/payday.ts";'],
        [
          money + "money.ts",
          'export * from "./payday.ts";\nexport { buildPayday, type AgreedList } from "./store/payday.ts";',
        ],
      ],
    );
    expect(all().flatMap(settles)).toEqual([]);
  });

  /** One call sends money, in `payday.ts`, and only the payday job uses the functions around it. `answers.ts` hands the call on. */
  function sends(all: Source[]): string[] {
    const wrong: string[] = [];
    let calls = 0;
    for (const [path, source] of all) {
      const text = source ?? readFileSync(path, "utf8");
      const sender = /\b(?:sendNext|lookUpPayouts|payHour)\b/;
      if (
        sender.test(text) &&
        path !== payday &&
        !path.startsWith("src/routes/jobs/payouts/") &&
        sender.test(code(path, source))
      )
        wrong.push(path + " runs the hour that sends money");
      if (
        path === money + "answers.ts" ||
        !/\bsend\b/.test(text) ||
        (!path.startsWith(money) && !/payouts/i.test(text))
      )
        continue;
      (function visit(node: ts.Node) {
        const from =
          (ts.isPropertyAccessExpression(node) && node.name.text === "send") ||
          (ts.isElementAccessExpression(node) && /^["'`]send["'`]$/.test(node.argumentExpression.getText()))
            ? node.expression.getText()
            : ts.isBindingElement(node) && (node.propertyName ?? node.name).getText() === "send"
              ? "payouts"
              : "";
        if (from && (path.startsWith(money) || /payouts/i.test(from))) {
          if (path !== payday || ++calls > 1) wrong.push(path + " sends money: " + node.getText());
        }
        ts.forEachChild(node, visit);
      })(parse(path, source));
    }
    return wrong;
  }

  it("one call sends money, and only the payday job reaches it", () => {
    expect(sends(all())).toEqual([]);
    const send = "export const sendNext = () => payouts.send(one);",
      job = "src/routes/jobs/payouts/+server.ts";
    expect(
      sends([
        [payday, send],
        [job, "await sendNext(root);"],
        ["src/features/accounts/auth.ts", "// Payouts are not here.\nmailer.send(one);"],
      ]),
    ).toEqual([]);
    for (const [path, source] of [
      [payday, "port.send(one);"],
      [job, "payoutsOf(root).send(one);"],
      [money + "cash-out.ts", "port.send(one);"],
      [money + "cash-out.ts", "const { send } = port;"],
      ["src/routes/api/staff/money/payday/+server.ts", "await sendNext(root);"],
      ["src/routes/api/staff/money/payday/+server.ts", "await payHour(root);"],
      [money + "daily.ts", "await lookUpPayouts(root);"],
      ["src/features/staff/refunds.ts", 'payouts["send"](one);'],
    ] as const)
      expect(
        sends([
          [payday, send],
          [path, source],
        ]),
        source,
      ).not.toEqual([]);
  });

  /** Only `adapters.ts` has the fakes, and no service of the money asks anyone outside Ruken for anything, or signs for a wallet. */
  function moneyOutside([path, source]: Source): string[] {
    const loaded = imports(path, source).map(from => target(path, from) ?? from),
      wrong: string[] = [];
    if (
      path !== money + "adapters.ts" &&
      loaded.some(
        to =>
          to.startsWith(money + "fake-") || (to === money + "store/fake-rows.ts" && !path.startsWith(money + "fake-")),
      )
    )
      wrong.push(path + " imports a fake");
    if (
      path.startsWith(money) &&
      path.endsWith(".ts") &&
      (loaded.some(to => /(?:^|\/)coinflow(?:\.ts)?$|solana|ethers|viem|web3|^@noble\/|tweetnacl/.test(to)) ||
        /\bfetch\b/.test(code(path, source)))
    )
      wrong.push(path + " reaches a provider or a wallet");
    return wrong;
  }

  it("the money reaches no provider, and production never gets a fake", async () => {
    expect(all(/\.(?:ts|svelte)$/).flatMap(moneyOutside)).toEqual([]);
    proves(
      moneyOutside,
      [
        [payday, 'import { fakePayouts } from "./fake-payouts.ts";'],
        [
          "src/routes/studio/money/+page.server.ts",
          'import { fakeRows } from "../../../features/money/store/fake-rows.ts";',
        ],
        [payday, 'await fetch("https://example.test");'],
        [payday, 'import { one } from "../membership/coinflow.ts";'],
        [payday, 'import { Keypair } from "@solana/web3.js";'],
      ],
      [
        [money + "adapters.ts", 'import { fakePayouts } from "./fake-payouts.ts";'],
        [money + "fake-tax.ts", 'import type { FakeRows } from "./store/fake-rows.ts";'],
        [payday, "// No fetch here."],
      ],
    );
    const { moneyOn, payoutsOf, takingsOf, taxFormsOf } = await import("../src/features/money/adapters.ts");
    const root = (production: boolean) => ({
      auth: { production, secret: "synthetic", baseURL: "https://example.test" },
    });
    for (const [production, name] of [
      [true, "off"],
      [false, "fake"],
    ] as const) {
      expect([takingsOf, payoutsOf, taxFormsOf].map(of => of(root(production)).name)).toEqual([name, name, name]);
      expect(moneyOn(root(production))).toBe(!production);
    }
  });

  /** Money is whole cents. Only `sums.ts` divides them, and one place writes them as dollars. */
  function fractions(all: Source[]): string[] {
    let written = 0;
    return all
      .filter(([path]) => path.startsWith(money) && path !== money + "sums.ts")
      .flatMap(([path, source]) =>
        [...code(path, source).matchAll(/\bparseFloat\b|\btoFixed\b|(\.format\([^;]*?)?\/\s*100n?\b/g)]
          .filter(([, format]) => !format || ++written > 1)
          .map(([found]) => `${path} makes a fraction: ${found}`),
      );
  }

  it("money is whole cents everywhere but where it is written out", () => {
    expect(fractions(all(/\.(?:ts|svelte)$/))).toEqual([]);
    const dollars = "export const dollars = (cents: number) => usd.format(cents / 100);";
    expect(
      fractions([
        [money + "daily.ts", dollars],
        [money + "sums.ts", "cents * 50n / 100n;"],
        [store + "rows.ts", "cents / 100;"],
        [payday, "cents / 1000;"],
      ]),
    ).toEqual([]);
    for (const source of [
      "const half = cents / 100;",
      "cents * 70n / 100n;",
      "cents.toFixed(2);",
      "Number.parseFloat(text);",
      dollars,
    ])
      expect(
        fractions([
          [money + "daily.ts", dollars],
          [payday, source],
        ]),
        source,
      ).not.toEqual([]);
  });

  /** A bank's token and a wallet's address are read only where someone is paid or sees their own, and by the fakes. */
  function whereToPay([path, source]: Source): string[] {
    if (
      !path.startsWith(money + "store/") ||
      ["ways", "payday", "cash-out", "fake-rows"].some(name => path === `${money}store/${name}.ts`)
    )
      return [];
    // A read that names no columns brings them all.
    return [
      ...code(path, source).matchAll(
        /\b(?:address|token)\b|\b(?:payoutWay|rukenWay)\s*\.\s*find\w+\((?![^;]*\bselect\b)[^;]*|\bpayoutWays\s*:\s*(?:true\b|\{(?![^;]*\bselect\b)[^;]*)/g,
      ),
    ].map(([found]) => `${path} reads where someone is paid: ${found}`);
  }

  it("only the ways, the payday and the cash-out read an address or a token", () => {
    expect(all().flatMap(whereToPay)).toEqual([]);
    const desk = money + "store/desk.ts";
    proves(
      whereToPay,
      [
        [desk, "db.payoutWay.findMany({ where, select: { token: true } });"],
        [desk, 'db.$queryRaw`SELECT "address" FROM "PayoutWay"`;'],
        [desk, "db.payoutWay.findMany({ where });"],
        [desk, "db.rukenWay.findFirst();"],
        [desk, "db.user.findMany({ select: { payoutWays: true } });"],
      ],
      [
        [desk, "db.payoutWay.findMany({ where, select: { last4: true, kind: true } });"],
        [desk, "db.user.findMany({ select: { payoutWays: { select: { last4: true } } } });"],
        [money + "store/ways.ts", "db.payoutWay.findMany({ where });"],
      ],
    );
  });

  /** Whether an owner is alone is asked with `atWork()`, by who could say yes to this ask. `solo` is another question. */
  const asksSolo = ([path, source]: Source) =>
    /^src\/(?:features\/staff\/money|routes\/(?:api\/)?staff\/money(?:-held)?)\//.test(path) &&
    /\bsolo\b/.test(code(path, source))
      ? [path + " reads solo"]
      : [];

  it("no money room or press reads solo", () => {
    expect(all(/\.(?:ts|svelte)$/).flatMap(asksSolo)).toEqual([]);
    proves(
      asksSolo,
      [
        ["src/features/staff/money/Payday.svelte", "{#if view.solo}one{/if}"],
        ["src/routes/staff/money/+page.server.ts", "const { solo } = staff;"],
        ["src/routes/staff/money-held/+page.server.ts", "staff.solo;"],
        ["src/routes/api/staff/money/fix/+server.ts", "staff.solo;"],
      ],
      [
        ["src/routes/staff/money/+page.server.ts", "// Not solo.\nconst alone = true;"],
        ["src/features/staff/AskCard.svelte", "{w.solo}"],
      ],
    );
  });

  /** The rules of creators, after section 10 of the Slice 10a spec. */
  describe("creators", () => {
    const creators = "src/features/creators/",
      barrel = creators + "creators.ts",
      posts = creators + "store/posts.ts";
    const everything = () => all(/\.(?:ts|svelte)$/);
    const read = ([path, source]: Source) => source ?? readFileSync(path, "utf8");

    it("keeps unfinished stubs out of src", () => {
      const stub = /notBuilt|not-built|Not built yet/;
      const unfinished = (one: Source) => (stub.test(one[0]) || stub.test(read(one)) ? [one[0]] : []);
      expect(everything().flatMap(unfinished)).toEqual([]);
      proves(
        unfinished,
        [
          ["src/lib/not-built.ts", ""],
          ["src/lib/example.ts", "export const notBuilt = true;"],
          ["src/features/feed/Example.svelte", "<p>Not built yet</p>"],
        ],
        [["src/lib/example.ts", "export const ready = true;"]],
      );
    });

    /** All tables of creators. A unit that adds one adds it here. */
    const TABLES = [
      "creatorPost",
      "lockedPostDeleted",
      "fanClip",
      "fanClipSent",
      "fanClipsOff",
      "creatorMark",
      "creatorReport",
      "creatorNotice",
      "postDay",
      "creatorChannel",
      "channelAsk",
      "liveStream",
      "streamsStopped",
    ];
    const named = (tables: string[]) =>
      new RegExp(`"(?:${tables.map(table => table[0]!.toUpperCase() + table.slice(1)).join("|")})\\w*"`);
    /** Whether this use asks a table something: by a call, in SQL, through a row beside it, or by handing the table on. */
    const reaches =
      (tables: string[]) =>
      ({ asks, text }: { asks: string; text: string }) =>
        asks
          ? /^(?:find|count|aggregate|groupBy|create|update|upsert|delete)/.test(asks)
          : named(tables).test(text) ||
            new RegExp(
              `\\.(?:${tables.join("|")})$|^(?:${tables.join("|")})s?\\s*:\\s*(?:true\\b|\\{(?!\\s*connect\\b))`,
            ).test(text);

    /** The files of other features that may ask creators' tables something, and why. Those of the looks, the lock and the money come here, and no other needs one. */
    const OUTSIDE: Record<string, string> = {
      "src/features/looks/store/posts.ts": "look at the submitted round",
      "src/features/looks/store/hold.ts": "hold a post before anything is done to it",
      "src/features/looks/store/finish.ts": "move only that clip when its look ends",
      "src/features/looks/store/files.ts": "clear a clip's stills once nobody looks at it",
      "src/features/childsafety/repository.ts": "lock the submitted round when a look finds possible harm",
      [money + "store/creators.ts"]:
        "the final and earnings page check the post and open harm reports before counting its players",
      [money + "store/leaving.ts"]: "check a departing creator's uncounted players and delete their taps at purge",
    };
    const outside =
      (may: Record<string, string>) =>
      (one: Source): string[] =>
        one[0].startsWith(creators + "store/") || Object.hasOwn(may, one[0])
          ? []
          : uses(one, TABLES)
              .filter(reaches(TABLES))
              .map(({ text }) => `${one[0]} asks a table of creators: ${text}`);

    it("asks creators' tables only in their own store, or where a reason is written down", () => {
      expect(all().flatMap(outside(OUTSIDE))).toEqual([]);
      const room = "src/features/staff/rooms/reports.ts",
        look = "src/features/looks/fan-clips.ts";
      proves(
        outside({ [look]: "the look" }),
        [
          [room, "await prisma().creatorPost.findMany({ where });"],
          [room, "await prisma().liveStream.count();"],
          [room, 'await tx.$queryRaw`SELECT 1 FROM "FanClipSent"`;'],
          [room, "const posts = tx.creatorPost;"],
          [room, 'await tx["creatorReport"].findFirst({ where });'],
          [room, "tx.user.findUnique({ where, select: { creatorPosts: { select: { id: true } } } });"],
          [creators + "posts.ts", "await prisma().creatorPost.findMany({ where });"],
          ["src/routes/c/[post=id]/+page.server.ts", "await db.postDay.findMany();"],
        ],
        [
          [look, "await tx.creatorPost.findUnique({ where });"],
          [creators + "store/marks.ts", "await tx.creatorMark.findMany({ where });"],
          [room, "const { fanClipsToEncode } = await jobs(); await fanClipsToEncode(files);"],
          [room, "const view = { liveStreams: count };"],
        ],
      );
    });

    /** The functions that find posts for nobody who looks at them, as `path name`, and why. A unit that writes one adds it here. */
    const FOR_NOBODY: Record<string, string> = {
      [creators + "store/people-look.ts heldClips"]: "staff only, current uploads with an open fan clip flag",
      [creators + "store/reports.ts creatorCases"]:
        "queue of reported game names and outstanding stops, including after gates shut",
      [creators + "store/reports.ts priorHides"]: "count earlier harm hides without returning another post",
      [creators + "store/reports.ts fanDecisionSql"]: "check whether the appealed upload or takedown still stands",
      [creators + "store/reports.ts fanMakerSql"]: "exclude the game's maker from answering their own appeal",
      [creators + "store/settings.ts takesFans"]: "read only the maker's switch for this game",
      [creators + "store/cards.ts watchedOf"]: "aggregate views only for posts already signed for this viewer",
      [posts + " fromLock"]: "apply the Owner's decision to the locked post and its reports",
      [creators + "store/own.ts ownFacts"]: "details of own clips after canSee, restricted again by creator id",
      [creators + "store/own.ts clipsLeft"]: "only game and day to delete an own clip with uploads shut",
      [creators + "store/leaving.ts closeCreator"]: "hold a departing creator's posts and preserve those with a case",
      [creators + "store/leaving.ts forgetOld"]: "remove expired stream titles and audience counts",
      [creators + "store/leaving.ts endOldStops"]:
        "check the stream is not locked before ending a closed account's stop",
      [creators + "store/leaving.ts dueChannels"]: "find unlinked channels with nothing left to decide",
      [creators + "store/leaving.ts sweepChannel"]: "lock a channel's stream posts before detaching the channel",
      [creators + "store/leaving.ts abandoned"]: "find old uploads that no look or case still needs",
      [posts + " postForCase"]: "hold the post before its case and keep only the facts needed for the lock",
      [creators + "store/encoding.ts toMake"]: "sent rounds that still need sizes, for the hourly job",
      [creators + "store/encoding.ts releaseRebuilt"]:
        "release playback after the sizes commit unless another lock won",
      [creators + "store/encoding.ts recordEncoding"]:
        "hold the post to record its sizes or tell its creator of a failure",
      [creators + "store/on-air.ts eligible"]: "check for harm reports on all of the player's streams before posting",
      [creators + "store/on-air.ts current"]: "hold a channel's live post before ending or refreshing it",
      [creators + "store/on-air.ts show"]: "count this person's posts today at this place before adding one",
      [creators + "store/channels.ts unlink"]:
        "end the creator's own live stream and remember an unlink beside a lock, without returning a post",
      [posts + " countsOf"]: "how many clips there are, for the limits",
      [posts + " addDraft"]: "a creator's own empty draft, given back instead of a second",
      [posts + " holdOwn"]: "a creator's own clip, by their id, for what they do with it",
      [posts + " takesFile"]: "an upload, of the person's own post, which answers a number and nothing of the post",
      [posts + " unsentSince"]: "the sweep of what nobody sent",
      [creators + "store/notices.ts noticesFor"]: "what a creator was told, with the id of their own post",
      [creators + "store/brought.ts addBrought"]:
        "which post brought a player, once `seenPosts` said that they can see it",
    };
    const POSTS = ["creatorPost", "fanClip", "liveStream", "post", "streams"];
    /** Whether the function round this hands `canSee()` whom it was told of, and uses what that answers. One for staff is told of nobody, and says so. */
    function asksWho(node: ts.Node): boolean {
      const body = owner(node)?.body,
        told =
          body?.parameters.filter(one => /:\s*(?:Asker|Person)\b/.test(one.getText())).map(one => one.name.getText()) ??
          [];
      let asks = false;
      if (body)
        (function visit(one: ts.Node) {
          if (
            ts.isCallExpression(one) &&
            one.expression.getText() === "canSee" &&
            (told.length ? told : ['"reports"']).includes(one.arguments[0]?.getText() ?? "") &&
            !ts.isExpressionStatement(one.parent) &&
            !ts.isVoidExpression(one.parent)
          )
            asks = true;
          ts.forEachChild(one, visit);
        })(body);
      return asks;
    }
    const unasked =
      (forNobody: Record<string, string>) =>
      (one: Source): string[] =>
        one[0].startsWith(creators + "store/")
          ? uses(one, POSTS)
              .filter(
                use =>
                  (!use.asks || use.asks.startsWith("find")) &&
                  reaches(POSTS)(use) &&
                  (!CHANGES.test(use.text) || /\bSELECT\b/i.test(use.text)),
              )
              .filter(({ home, node }) => !Object.hasOwn(forNobody, `${one[0]} ${home}`) && !asksWho(node))
              .map(({ home }) => `${one[0]} ${home || "(no function)"} finds posts and doesn't ask who may see them`)
          : [];

    it("finds posts only to ask canSee about each, or for a reason that is written down", () => {
      expect(all().flatMap(unasked(FOR_NOBODY))).toEqual([]);
      const rows = "const rows = await prisma().creatorPost.findMany({ where: { gameId: id } });",
        seen = "return rows.map(row => canSee(asker, factsOf(root, row)));";
      proves(
        unasked({ [posts + " toMake"]: "the encoder" }),
        [
          [posts, "export const postsOf = (id: string) => prisma().creatorPost.findMany({ where: { gameId: id } });"],
          [
            posts,
            "export async function oneOf(id: string) { return prisma().fanClip.findUnique({ where: { postId: id } }); }",
          ],
          [posts, "export const live = (id: string) => prisma().liveStream.findMany({ where: { id } });"],
          [
            creators + "store/marks.ts",
            "export const saved = (userId: string) => prisma().creatorMark.findMany({ where: { userId }, select: { post: { select: { id: true } } } });",
          ],
          [
            creators + "store/channels.ts",
            "export const linked = (userId: string) => prisma().creatorChannel.findMany({ where: { userId }, select: { streams: { select: { postId: true } } } });",
          ],
          [
            posts,
            'export const postsOf = (id: string) => prisma().$queryRaw`SELECT p.id FROM "CreatorPost" p WHERE p."gameId" = ${id}`;',
          ],
          [posts, "const rows = await prisma().creatorPost.findMany();"],
          [posts, 'export const held = (tx: Tx) => tx.$queryRaw`SELECT id FROM "LiveStream" FOR UPDATE `;'],
          [
            posts,
            "export const postsOf = (id: string) => { const table = prisma().creatorPost; return table.findMany({ where: { id } }); };",
          ],
          // It is told who asks, and forgets them, asks for somebody else, or drops the answer.
          [posts, `export async function postsOf(asker: Asker, id: string) { ${rows} return rows; }`],
          [
            posts,
            `export async function postsOf(asker: Asker, id: string) { ${rows} ${seen.replace("(asker,", "(null,")} }`,
          ],
          [
            posts,
            `export async function postsOf(asker: Asker, id: string) { ${rows} canSee(asker, rows[0]); return rows; }`,
          ],
          [posts, `export async function postsOf(id: string) { ${rows} ${seen} }`],
          [
            posts,
            `export async function postsOf(asker: Asker, id: string) { ${rows} ${seen.replace("(asker,", '("reports",')} }`,
          ],
        ],
        [
          [posts, `export async function postsOf(asker: Asker, id: string) { ${rows} ${seen} }`],
          [posts, `export const postsOf = async (root: Root, asker: Person, id: string) => { ${rows} ${seen} };`],
          [posts, `export async function reported(id: string) { ${rows} ${seen.replace("(asker,", '("reports",')} }`],
          [posts, "export const toMake = () => prisma().fanClip.findMany({ where: { encodedAt: null } });"],
          [
            posts,
            "export const made = (userId: string) => prisma().creatorPost.count({ where: { creatorUserId: userId } });",
          ],
          [
            posts,
            "export const drop = (id: string) => prisma().$executeRaw`UPDATE \"CreatorPost\" SET state = 'deleted' WHERE id = ${id}`;",
          ],
        ],
      );
    });

    /** What only a real adapter of Twitch or Kick may do, and there is none yet: load their player, or call them. Nothing of theirs goes into a look. */
    function theirs([path, source]: Source): string[] {
      const text = read([path, source]),
        wrong: string[] = [];
      if (/\bplayer\.(?:twitch\.tv|kick\.com)\b/i.test(text)) wrong.push(path + " loads their player");
      if (
        /\b(?:api|id)\.(?:twitch\.tv|kick\.com)\b/i.test(text) ||
        (path.startsWith(creators) && path.endsWith(".ts") && /\bfetch\b/.test(code(path, source)))
      )
        wrong.push(path + " calls them");
      if (
        path !== creators + "adapters.ts" &&
        imports(path, source).some(from => (target(path, from) ?? from).includes("fake-streams"))
      )
        wrong.push(path + " imports the fake");
      if (/^src\/features\/(?:looks|childsafety)\/.*\.ts$/.test(path) && uses([path, source], ["liveStream"]).length)
        wrong.push(path + " looks at what is theirs");
      return wrong;
    }

    it("reaches neither Twitch nor Kick, and production never gets the fake", () => {
      expect(everything().flatMap(theirs)).toEqual([]);
      proves(
        theirs,
        [
          [creators + "StreamViewer.svelte", '<iframe src="https://player.twitch.tv/?channel=rosa"></iframe>'],
          [creators + "adapters.ts", 'const player = "https://player.kick.com/rosa";'],
          [creators + "adapters.ts", 'const all = "https://api.twitch.tv/helix/streams";'],
          ["src/routes/jobs/creators/+server.ts", 'const all = "https://api.kick.com/public/v1/channels";'],
          [creators + "on-air.ts", "await fetch(address);"],
          [creators + "on-air.ts", 'import { fakeStreams } from "./fake-streams.ts";'],
          ["src/features/looks/store/posts.ts", "tx.liveStream.findUnique({ where, select: { title: true } });"],
          ["src/features/childsafety/fan-clips.ts", 'tx.$queryRaw`SELECT title FROM "LiveStream"`;'],
        ],
        [
          [creators + "adapters.ts", 'import { fakeStreams } from "./fake-streams.ts";'],
          [creators + "on-air.ts", "// No fetch here.\nconst live = await streams.live([id]);"],
          ["src/features/profiles/social.ts", 'const twitch = ["twitch.tv"];'],
        ],
      );
      for (const place of ["twitch", "kick"] as const)
        expect(streamsOf({ auth: { production: true, baseURL: "https://ruken.test" } }, place).name).toBe("off");
    });

    /** Addresses that belong to creators, whatever their files load. */
    const OURS =
      /^\/(?:c|studio\/(?:creator|money\/creators)|media\/fan|staff\/reports\/clip|api\/(?:creators|staff\/creators|money\/creators|v1\/(?:fan-clips|streams|money\/creators)))(?:\/|$)/;
    /** Files of creators, with the `.ts` or without it. */
    const PARTS =
      /^src\/(?:features\/creators\/|features\/money\/(?:store\/)?creators?(?:-\w+)?(?:\.ts)?$|lib\/words\/(?:creators|creatordesk)\/)/;
    /** What the money barrel has of creator pay. */
    const PAY =
      /\b(?:askCreator|takeCreatorQuestion|askPool|answerPool|poolFor|payCreators|shareCreators|creatorStatementOf|earnedBy|holdCreator|creatorLooks|paidCreators)\b/;
    /** Pages that are there without creators, each with the test that shuts its part while the gate is. A unit that adds a part adds its page. */
    const WITHOUT_THEM: Record<string, string> = {
      "src/routes/settings/+page.server.ts": "tests/features/money/leaving.pg.ts",
      "src/routes/settings/[section]/+page.server.ts": "tests/features/money/leaving.pg.ts",
      "src/routes/held/+page.server.ts": "tests/features/money/leaving.pg.ts",
      "src/routes/locked/+page.server.ts": "tests/features/money/leaving.pg.ts",
      "src/routes/studio/+page.server.ts": "tests/features/creators/own.pg.ts",
      "src/routes/make/inbox/+page.server.ts": "tests/features/money/creator-lines.pg.ts",
      "src/routes/api/play/beat/+server.ts": "tests/features/creators/on-air.pg.ts",
      "src/routes/g/[slug]/+page.server.ts": "tests/features/creators/game-fans.pg.ts",
      "src/routes/g/[slug]/+page.svelte": "tests/features/creators/game-fans.pg.ts",
      "src/routes/make/[game]/+page.server.ts": "tests/features/creators/game-fans.pg.ts",
      "src/routes/play/[slug]/+page.server.ts": "tests/features/creators/brought.pg.ts",
      "src/routes/join/+layout.server.ts": "tests/features/creators/brought.pg.ts",
      "src/routes/[handle=at]/+page.server.ts": "tests/features/profiles/fan-clips.pg.ts",
      "src/routes/me/+page.server.ts": "tests/features/profiles/fan-clips.pg.ts",
      "src/routes/studio/money/+page.server.ts": "tests/features/money/pool-pages.pg.ts",
      "src/routes/[handle=at]/money/+page.server.ts": "tests/features/money/pool-pages.pg.ts",
      "src/routes/studio/money/statements/[statement=id]/+page.server.ts": "tests/features/money/pool-pages.pg.ts",
      "src/routes/studio/money/statements/[statement=id]/file/+server.ts": "tests/features/money/pool-pages.pg.ts",
      "src/routes/studio/money/shares/[ask=id]/+page.server.ts": "tests/features/money/pool-pages.pg.ts",
    };

    /**
     * Each file of a route that shows or takes something of creators and isn't in the table of `gates.ts`, each handler there that doesn't ask its own gate
     * first, and each that must answer with its gate shut and asks one.
     */
    function ungated(routes: Source[], without = WITHOUT_THEM): string[] {
      const of = new Map(routes.map(([path, source]) => [path, source]));
      /** Whether a file has something of creators, or a file under `src/routes/` that it loads does, with its ending or without. */
      const has = (named: string, seen = new Set<string>()): boolean => {
        const path = [named, named + ".ts", named + "/index.ts"].find(one => of.has(one) || onDisk.has(one));
        if (!path || seen.has(path)) return false;
        seen.add(path);
        const to = imports(path, of.get(path)).map(from => target(path, from) ?? "");
        // What a file in a folder of the table passes on is behind that folder's gate too, whatever it is.
        return (
          PAY.test(read([path, of.get(path)])) ||
          to.some(one => PARTS.test(one)) ||
          to.some(one => one.startsWith("src/routes/") && (Object.hasOwn(ROUTES, addressOf(one)) || has(one, seen)))
        );
      };
      return routes.flatMap(([path, source]) => {
        const at = addressOf(path),
          file = path.slice(path.lastIndexOf("/") + 1),
          free: readonly string[] = Object.hasOwn(NO_GATE, at) ? NO_GATE[at as keyof typeof NO_GATE] : [];
        if (!Object.hasOwn(ROUTES, at) && !free.length)
          return Object.hasOwn(without, path) || (!OURS.test(at) && !has(path))
            ? []
            : [path + " isn't in the table of gates.ts"];
        if (/^\+page(?:@[^.]*)?\.svelte$/.test(file)) {
          const load = path.slice(0, -file.length) + "+page.server.ts";
          return of.has(load) && exportsOf(load, of.get(load)).some(({ name }) => name === "load")
            ? []
            : [path + " needs a load that asks its gate"];
        }
        if (!/^\+(?:server|(?:page|layout)\.server)\.ts$/.test(file)) return [];
        const handlers = exportsOf(path, source).filter(({ name }) => !/^(?:ssr|csr|trailingSlash|config)$/.test(name));
        const asks = parse(path, source).statements.some(
          node =>
            ts.isImportDeclaration(node) &&
            ts.isStringLiteral(node.moduleSpecifier) &&
            target(path, node.moduleSpecifier.text) === barrel &&
            /\{[^}]*(?<!\bas )\bgate\b(?! as\b)/.test(node.importClause?.getText() ?? ""),
        );
        const stuck = handlers
          .filter(({ name, value }) => free.includes(name) && /\bgate\(/.test(value?.getText() ?? ""))
          .map(({ name }) => `${path} ${name} must answer whatever its gate says`);
        return [
          ...stuck,
          ...handlers
            .filter(({ name, value, door }) => {
              if (free.includes(name)) return false;
              // Who is asking comes after the gate, so nobody learns of an address that is shut.
              if (door?.startsWith("signedIn")) return true;
              // `HEAD` can be `GET`, which is read by itself.
              if (value && ts.isIdentifier(value)) return !handlers.some(({ name }) => name === value.text);
              if (
                !asks ||
                !value ||
                !(ts.isArrowFunction(value) || ts.isFunctionExpression(value)) ||
                !ts.isBlock(value.body) ||
                value.parameters.some(one => one.getText().includes("="))
              )
                return true;
              return !gateLines(path).includes(onOneLine(value.body.statements[0]?.getText() ?? ""));
            })
            .map(({ name }) => `${path} ${name} must ask its own gate before anything else`),
        ];
      });
    }

    it("every route of creators is in the table, and asks its gate before it reads, counts or answers anything", () => {
      expect(ungated(files("src/routes").map((path): Source => [path]))).toEqual([]);
      for (const [path, test] of Object.entries(WITHOUT_THEM)) {
        expect(readFileSync(test, "utf8"), path).toMatch(/\bgate\b|_SINCE\b/);
        expect(readFileSync(test, "utf8"), test + " must load the page it is named for").toContain(
          path.slice("src/".length),
        );
      }

      const up = (path: string) => "../".repeat(path.split("/").length);
      const from = (path: string, names: string, feature = "creators") =>
        `import { ${names} } from "${up(path)}features/${feature}/${feature}.ts";\n`;
      const shut = (address: string, on = "event.locals", then = "error(404)") =>
        `if (!gate(${on}.root, "${address}")) ${then};`;
      const home = "studio/creator/+page.server.ts",
        pick = "studio/creator/post/+page.server.ts",
        clip = "c/[post=id]/+page.server.ts",
        answer = "api/staff/creators/posts/[post=id]/+server.ts";
      const own = "api/creators/posts/[post=id]/+server.ts",
        sweep = "jobs/creators/+server.ts",
        report = "api/creators/posts/[post=id]/report/+server.ts",
        media = "media/fan/[post=id]/[round]/[file]/+server.ts";
      const press = (body: string, door = "fromHere") =>
        `import { ${door} } from "${up(report)}lib/server/from-here.ts";\nexport const POST: RequestHandler = ${door}(async ({ request, locals }) => { ${body} });`;
      const load = (body: string) => `export const load: PageServerLoad = async event => { ${body} };`;
      const reported = shut("/api/creators/posts/[post=id]/report", "locals", "return empty(404)"),
        gone = "return new Response(null, { status: 404, headers: noStore })";
      const route = ([path, source]: readonly [string, string]): Source => ["src/routes/" + path, source];
      proves(
        one => ungated([one], { "src/routes/g/[slug]/+page.server.ts": "a test" }),
        (
          [
            // Not in the table: by what it loads, by its address, and by what it takes from the money.
            [
              "api/v1/games/[game]/fans/+server.ts",
              from("api/v1/games/[game]/fans/+server.ts", "postsOfGame") + "export const GET = () => read();",
            ],
            [
              "staff/desk/+page.server.ts",
              from("staff/desk/+page.server.ts", "postForAddress") + "export const load = () => read();",
            ],
            [
              "studio/money/pool/+page.server.ts",
              from("studio/money/pool/+page.server.ts", "poolFor", "money") + "export const load = () => read();",
            ],
            [
              "studio/money/pool/+page.server.ts",
              `import { dealsOf } from "${up("studio/money/pool/+page.server.ts")}features/money/store/creator-pool";\nexport const load = () => read();`,
            ],
            [
              "studio/money/pool/+page.server.ts",
              'import { ask } from "../creators/ask.server.ts";\nexport const load = () => ask();',
            ],
            ["studio/money/ask.server.ts", 'export { ask } from "./creators/ask.server";'],
            [
              "feed/+page.svelte",
              `<script>import { pick } from "${up("feed/+page.svelte")}lib/words/creators/index.ts";</script>`,
            ],
            ["(rooms)/studio/creator/more/+page.svelte", "<h1>More</h1>"],
            ["api/v1/streams/link/+server.ts", "export const DELETE = () => read();"],
            ["staff/reports/clip/+page.server.ts", "export const load = () => read();"],
            ["studio/money/creators/old/+page.server.ts", "export const load = () => read();"],
            // In it, and shut for nobody, too late, for another address, by another function, or drawn before anybody asks.
            [pick, from(pick, "gate") + load("return { games: await read() };")],
            [
              pick,
              from(pick, "gate") +
                load(`const games = await read(); ${shut("/studio/creator/post")} return { games };`),
            ],
            [pick, from(pick, "gate") + load(`${shut("/c/[post=id]")} return {};`)],
            [pick, load(`${shut("/studio/creator/post")} return {};`)],
            [pick, from(pick, "isSample as gate") + load(`${shut("/studio/creator/post")} return {};`)],
            [
              pick,
              from(pick, "gate") + load(`if (event.locals.viewer) { ${shut("/studio/creator/post")} } return {};`),
            ],
            [pick, `${from(pick, "gate")}export const prerender = true;`],
            [
              pick,
              `${from(pick, "gate")}export const load = async (event, view = await read(event)) => { ${shut("/studio/creator/post")} return view; };`,
            ],
            [report, from(report, "gate") + press("return save();")],
            [report, from(report, "gate") + press(`const said = await request.json(); ${reported} return save(said);`)],
            [report, from(report, "gate") + press(`${reported} return save();`, "signedIn")],
            ["c/[post=id]/+page.svelte", "<h1>A clip</h1>"],
            // Taking back what is one's own waits for no gate, and neither does what staff still owe an answer. Sending does.
            [home, from(home, "gate") + load(`${shut("/studio/creator")} return {};`)],
            [home, from(home, "sendClip") + `${load("return mine();")}\nexport const actions = { send };`],
            [
              answer,
              from(answer, "gate, answerReport") +
                `export const PUT: RequestHandler = async ({ locals }) => { ${shut("/api/staff/creators/posts/[post=id]", "locals", "return empty(404)")} return save(); };`,
            ],
            [
              own,
              from(own, "gate, deletePost") +
                `export const DELETE: RequestHandler = async ({ locals }) => { ${shut("/api/creators/posts/[post=id]", "locals", "return empty(404)")} return drop(); };`,
            ],
            [
              own,
              from(own, "sendClip") +
                "export const DELETE: RequestHandler = async () => drop();\nexport const PUT: RequestHandler = async () => send();",
            ],
            [
              sweep,
              from(sweep, "gate, sweepCreators") +
                'export const POST: RequestHandler = async ({ locals }) => { if (!gate(locals.root, "uploads")) return empty(404); return sweep(); };',
            ],
          ] as const
        ).map(route),
        (
          [
            [pick, from(pick, "gate, postsOfPerson") + load(`${shut("/studio/creator/post")} return {};`)],
            [home, from(home, "postsOfPerson") + load("return mine();")],
            [answer, from(answer, "answerReport") + "export const PUT: RequestHandler = async () => save();"],
            [clip, from(clip, "gate") + load(`${shut("/c/[post=id]")} return {};`)],
            [report, from(report, "gate") + press(`${reported} return save();`)],
            [
              media,
              `${from(media, "gate")}export const GET: RequestHandler = async ({ locals }) => { ${shut("/media/fan/[post=id]/[round]/[file]", "locals", gone)} return read(); };\nexport const HEAD = GET;`,
            ],
            [
              "g/[slug]/+page.server.ts",
              from("g/[slug]/+page.server.ts", "postsOfGame") + "export const load = () => read();",
            ],
            [own, from(own, "deletePost") + "export const DELETE: RequestHandler = async () => drop();"],
            [sweep, from(sweep, "sweepCreators") + "export const POST: RequestHandler = async () => sweep();"],
            [
              "studio/money/+page.server.ts",
              from("studio/money/+page.server.ts", "shareForm", "money") + "export const load = () => read();",
            ],
            [
              "studio/money/shares/+page.server.ts",
              'import { shares } from "../reader.server.ts";\nexport const load = () => shares();',
            ],
            [
              "studio/money/creators/ask.server.ts",
              from("studio/money/creators/ask.server.ts", "inLedger", "money") + "export const ask = () => inLedger();",
            ],
          ] as const
        ).map(route),
      );
      // A page is shut by its load, and not only by one beside it that has none.
      const page = route([clip.replace(".server.ts", ".svelte"), "<h1>A clip</h1>"]);
      expect(ungated([page, route([clip, from(clip, "gate") + load(`${shut("/c/[post=id]")} return {};`)])])).toEqual(
        [],
      );
      expect(ungated([page, route([clip, "export const ssr = false;"])])).not.toEqual([]);
      // Nor does a helper hide where it comes from, one step away or two.
      const desk = route([
          "staff/desk/+page.server.ts",
          'import { latest } from "../latest.server.ts";\nexport const load = () => latest();',
        ]),
        helper = "staff/latest.server.ts",
        third = "c/[post=id]/third.server.ts";
      expect(ungated([desk, route([helper, "export const latest = () => [];"])])).toEqual([]);
      for (const beside of [
        [route([helper, from(helper, "postsOfGame") + "export const latest = () => postsOfGame();"])],
        [
          route([helper, 'export { latest } from "../c/[post=id]/third.server.ts";']),
          route([third, from(third, "postsOfGame") + "export const latest = () => postsOfGame();"]),
        ],
      ])
        expect(ungated([desk, ...beside]).filter(one => one.startsWith("src/routes/staff/desk/"))).not.toEqual([]);
      const bare = route([
        "staff/desk/+page.server.ts",
        'import { latest } from "../latest.server";\nexport const load = () => latest();',
      ]);
      expect(
        ungated([
          bare,
          route([helper, from(helper, "postsOfGame") + "export const latest = () => postsOfGame();"]),
        ]).filter(one => one.startsWith("src/routes/staff/desk/")),
      ).not.toEqual([]);
    });

    /** Something of creators that another feature hands on as its own. A route could use it there, and the rule above would see nothing. */
    function passesOn([path, source]: Source): string[] {
      const ours = (from: string) => (target(path, from) ?? "").startsWith(creators);
      if (!path.startsWith("src/features/") || path.startsWith(creators) || !imports(path, source).some(ours))
        return [];
      const file = parse(path, source),
        names = new Set<string>(),
        from = (node: ts.Expression | undefined) => !!node && ts.isStringLiteral(node) && ours(node.text);
      /** Whether this has one of them as it is, wherever in it. Calling one doesn't, and a function of its own is its own. */
      const has = (node: ts.Node): boolean =>
        ts.isIdentifier(node)
          ? names.has(node.text)
          : ts.isFunctionLike(node) || ts.isTypeNode(node)
            ? false
            : ts.isPropertyAccessExpression(node)
              ? has(node.expression)
              : ts.isPropertyAssignment(node)
                ? has(node.initializer)
                : ts.isCallExpression(node)
                  ? node.arguments.some(has)
                  : (ts.forEachChild(node, has) ?? false);
      for (const one of file.statements)
        if (ts.isImportDeclaration(one) && from(one.moduleSpecifier)) {
          const named = one.importClause?.namedBindings;
          if (named)
            for (const { name } of ts.isNamespaceImport(named) ? [named] : named.elements) names.add(name.text);
        }
      // Under a name of the file's own it is still theirs.
      for (const one of file.statements)
        if (ts.isVariableStatement(one))
          for (const { name, initializer } of one.declarationList.declarations)
            if (initializer && has(initializer)) names.add(name.getText());
      return file.statements
        .filter(one =>
          ts.isExportAssignment(one)
            ? has(one.expression)
            : ts.isExportDeclaration(one) && !one.isTypeOnly
              ? from(one.moduleSpecifier) ||
                (!one.moduleSpecifier &&
                  !!one.exportClause &&
                  ts.isNamedExports(one.exportClause) &&
                  one.exportClause.elements.some(({ propertyName, name }) => names.has((propertyName ?? name).text)))
              : ts.isVariableStatement(one) &&
                /^export\b/.test(one.getText()) &&
                one.declarationList.declarations.some(({ initializer }) => initializer && has(initializer)),
        )
        .map(one => `${path} hands on what is of creators: ${one.getText().slice(0, 80)}`);
    }

    it("no other feature hands on what is of creators as its own", () => {
      expect(all().flatMap(passesOn)).toEqual([]);
      const feed = "src/features/feed/feed.ts",
        barrelOf = '"../creators/creators.ts"';
      proves(
        passesOn,
        [
          [feed, `export { postsOfGame } from ${barrelOf};`],
          [feed, `export * from ${barrelOf};`],
          [feed, `import { postsOfGame } from ${barrelOf};\nexport { postsOfGame as latest };`],
          [feed, `import { postsOfGame } from ${barrelOf};\nexport const latest = postsOfGame;`],
          [feed, `import * as creators from ${barrelOf};\nexport const latest = creators.postsOfGame;`],
          [feed, `import { postsOfGame } from ${barrelOf};\nexport default postsOfGame;`],
          [feed, `import { postsOfGame } from ${barrelOf};\nexport default { latest: postsOfGame };`],
          [feed, `import { postsOfGame } from ${barrelOf};\nexport const posts = { postsOfGame };`],
          [
            feed,
            `import * as creators from ${barrelOf};\nexport const posts = Object.freeze({ all: [creators.postsOfGame] });`,
          ],
          [feed, `import { postsOfGame } from ${barrelOf};\nconst posts = { latest: postsOfGame };\nexport { posts };`],
        ],
        [
          [
            feed,
            `import { postsForPage } from ${barrelOf};\nexport default { postsForPage: (seed: string) => postsForPage(seed, [], []) };`,
          ],
          [feed, `export type { PostCard } from ${barrelOf};`],
          [
            feed,
            `import { postsForPage } from ${barrelOf};\nexport const page = (seed: string) => postsForPage(seed, [], []);`,
          ],
          [feed, 'export { feedPage } from "./service.ts";'],
        ],
      );
    });

    /** What the terminal, the help and the sitemap may say only once the gate is open. */
    const SAID = (
      [
        ["uploads", "fan[ _-]?clips?"],
        ["streams", "twitch|kick\\.com|live[ _-]?streams?|ruken[ _-]streams?|streams[ _-]unlink"],
        ["pool", "creators?[ _-]pool|money[ _-]creators"],
      ] as const
    ).map(([door, words]) => [door, new RegExp(`(?<![a-z])(?:${words})(?![a-z])`, "i")] as const);
    const early = (since: Readonly<Record<Gate, string | null>>) => (one: Source) =>
      SAID.filter(([door, words]) => since[door] === null && words.test(read(one))).map(
        ([door]) => `${one[0]} speaks of ${door}`,
      );

    it("nothing in public speaks of a door that is shut", () => {
      const inPublic = [
        ...files("packages/ruken", /\.(?:js|json|md)$/),
        ...["src/lib/words/help", "src/features/pages/help", "src/routes/sitemap.xml"].flatMap(folder => files(folder)),
      ];
      expect(inPublic.flatMap(path => early(SINCE)([path]))).toEqual([]);
      const none = {
          uploads: null,
          young: null,
          streams: null,
          playerHere: null,
          brings: null,
          pool: null,
          peopleLook: null,
        },
        help = "src/lib/words/help/en.ts",
        games = "packages/ruken/words/games.js";
      proves(
        early(none),
        [
          [help, 'title: "How do I post a fan clip?"'],
          [games, 'usage: "ruken fan-clips"'],
          [games, 'name: "set_fan_clips"'],
          [games, "const fan_clips_post = true;"],
          [games, 'usage: "ruken streams"'],
          [games, 'name: "ruken_streams_unlink"'],
          [games, 'name: "money_creators"'],
          [games, 'says: "Link your Twitch"'],
          ["packages/ruken/parity/money.json", '{ "command": "money creators" }'],
        ],
        [
          [help, 'title: "How do I post a video?"'],
          [games, "// Sends the file as a stream."],
        ],
      );
      proves(
        early({ ...none, uploads: "2027-06-01" }),
        [[games, 'says: "Link your Twitch"']],
        [[help, 'title: "How do I post a fan clip?"']],
      );
    });

    /** What a player brought and what is owed back are each written in one file of money. The second has the line of a hold's end too. */
    function counted(all: Source[]): string[] {
      return (
        [
          ["playerCounted", "store/creators.ts", 1],
          ["creatorLine", "store/creator-lines.ts", 2],
        ] as const
      ).flatMap(([table, file, most]) => {
        const writes = all.flatMap(one =>
          uses(one, [table])
            .filter(({ asks, text }) => (asks ? !READS.test(asks) : CHANGES.test(text)))
            .map(({ asks, text }) => ({ path: one[0], asks, text })),
        );
        // The 50,000-player insert has one array per column. Only that insert, in the same file, may use SQL.
        const bulk = /^\s*INSERT INTO "PlayerCounted"\s*\([^()]*\)\s*SELECT \* FROM unnest\(\s*$/;
        const wrong = writes
          .filter(
            ({ path, asks, text }) =>
              path !== money + file ||
              (!/^create(?:Many)?(?:AndReturn)?$/.test(asks) &&
                !(table === "playerCounted" && !asks && bulk.test(text))),
          )
          .map(({ path, text }) => `${path} writes what creators are owed: ${text}`);
        return writes.length > most ? [...wrong, `${table} is written in too many places`] : wrong;
      });
    }

    it("only one place counts a player for a creator, and only one file takes some of it back", () => {
      expect(counted(all())).toEqual([]);
      const add = "tx.playerCounted.createMany({ data });",
        back = "tx.creatorLine.create({ data });",
        pays = money + "store/creators.ts",
        lines = money + "store/creator-lines.ts";
      expect(
        counted([
          [pays, add + "tx.creatorLine.findMany({});"],
          [lines, back + back],
        ]),
      ).toEqual([]);
      const bulk = 'tx.$executeRaw`INSERT INTO "PlayerCounted" (cents) SELECT * FROM unnest(${values}::int[])`;';
      expect(counted([[pays, bulk]])).toEqual([]);
      for (const [path, source] of [
        [posts, bulk],
        [pays, bulk + add],
        [pays, bulk + bulk],
        [pays, 'tx.$executeRaw`DELETE FROM "PlayerCounted"`;'],
        [payday, add],
        [pays, add + add],
        [pays, "tx.playerCounted.updateMany({});"],
        [pays, back],
        [lines, back + back + back],
        [lines, 'tx.$executeRaw`DELETE FROM "CreatorLine"`;'],
        [posts, 'tx.$executeRaw`INSERT INTO "PlayerCounted" DEFAULT VALUES`;'],
      ] as const)
        expect(counted([[path, source]]), source).not.toEqual([]);
    });

    /** What only `states.ts` makes: the facts, what `canSee()` answered, and what has that in it. */
    const MADE = "(?:PostFacts|SeenPost|SignedPost|PostCard|PlacedPost)";
    const forged = new RegExp(
        `\\bas\\s[^;,(){}=]*\\b${MADE}\\b|(?<![\\w$])<\\s*(?:readonly\\s+)?${MADE}(?:\\[\\])?\\s*>\\s*[({[\\w]`,
      ),
      touches = new RegExp(`\\b(?:${MADE}|encoder)\\b|\\.seen\\b`);
    /** A file's address is made from what `canSee()` answered, which nothing else can make, and only the line of fan clips makes their sizes. */
    function goesRound(one: Source): string[] {
      const [path, source] = one,
        wrong: string[] = [];
      // Most files name none of these, and printing all of src/ is slow.
      if (path !== creators + "addresses.ts" && !touches.test(read(one))) return wrong;
      const text = path.endsWith(".ts") ? code(path, source) : read(one);
      if (path !== creators + "states.ts") {
        if (forged.test(text)) wrong.push(path + " makes the answer of canSee by itself");
        if (path.endsWith(".ts"))
          (function visit(node: ts.Node) {
            if (ts.isSpreadAssignment(node) && /(?:^|\.)seen$/.test(node.expression.getText()))
              wrong.push(path + " changes the answer of canSee");
            ts.forEachChild(node, visit);
          })(parse(path, source));
      }
      if (path === creators + "addresses.ts" && !/\bfileAddress\b[^;]*?\bseen: SignedPost\b/.test(text))
        wrong.push(path + " gives an address to whoever has an id");
      if (
        (path.startsWith(creators) || /^src\/routes\/jobs\/(?:creators|look-clip)\//.test(path)) &&
        /\bencoder\b[^;]*\.stream\(/.test(text)
      )
        wrong.push(path + " goes round the line");
      return wrong;
    }

    it("no address of a clip is made without asking who may see it, and no clip goes round the line", () => {
      expect(everything().flatMap(goesRound)).toEqual([]);
      const address =
          "export const fileAddress = (root: Root, seen: SignedPost, file: string) => sign(root, seen.post, file);",
        keys = creators + "addresses.ts",
        page = "src/routes/c/[post=id]/+page.server.ts";
      proves(
        goesRound,
        [
          [keys, address.replace("seen: SignedPost", "post: string")],
          [keys, address.replace("SignedPost", "SeenPost")],
          [posts, 'const seen = { post: id, as: "anyone" } as SeenPost;'],
          [page, "const seen = row as unknown as SeenPost;"],
          [page, "const card = { seen: { post: id } } as unknown as PostCard;"],
          [page, "const cards = rows as Promise<PlacedPost[]>;"],
          [page, "const facts = row as PostFacts;"],
          [page, "const cards = <PostCard[]>rows;"],
          [page, 'const mine = { ...card.seen, files: "signed" };'],
          [creators + "Card.svelte", '<script lang="ts">const post = value as PlacedPost;</script>'],
          [creators + "sweep.ts", "await root.encoder?.stream(key);"],
          [
            "src/routes/jobs/creators/+server.ts",
            "const { encoder } = root; for (const key of keys) await encoder.stream(key);",
          ],
        ],
        [
          [keys, address],
          [creators + "states.ts", "return { post: post.id } as SeenPost;"],
          [creators + "sweep.ts", "await root.encoder?.line(key);"],
          ["src/features/games/clips.ts", "await encoder.stream(key);"],
          [page, "const cards = new Map<string, PostCard>(), all: PostCard[] = await read();"],
          [creators + "Post.svelte", "{#each posts as post (post.key)}<PostCard {post} />{/each}"],
          [page, "const ids = [...one.seen];"],
        ],
      );
    });

    /** The four places where a clip gets to be seen: a look that found nothing, a person who puts it back, a staff answer on a held or sent-back clip, and the Owner, whose answer `childsafety` hands over. */
    const HUMAN = creators + "store/people-look.ts showClip";
    const SHOWS = [
      "src/features/looks/store/finish.ts finish",
      creators + "store/reports.ts putBack",
      posts + " fromLock",
    ];
    /** What an object says, by its keys without their quotes. Nothing when a key is worked out, or another object is spread into it. */
    function plain(node: ts.Node | undefined): Map<string, ts.Node> | undefined {
      if (!node || !ts.isObjectLiteralExpression(node)) return undefined;
      const said = new Map<string, ts.Node>();
      for (const one of node.properties) {
        if (!one.name || !(ts.isIdentifier(one.name) || ts.isStringLiteralLike(one.name))) return undefined;
        said.set(one.name.text, ts.isPropertyAssignment(one) ? one.initializer : one);
      }
      return said;
    }
    const other = (state: ts.Node | undefined) => !state || (ts.isStringLiteral(state) && state.text !== "shown");
    /** Each other place that writes `shown` as a post's state, or writes to a post in a way that can't be read here. */
    function shows([path, source]: Source): string[] {
      const found: string[] = [];
      if (/creator(?:Post|Mark|Report|Notice)|fanClip|lockedPost|postDay|liveStream/i.test(read([path, source])))
        (function visit(node: ts.Node) {
          const table =
            ts.isIdentifier(node) && node.text === "creatorPost"
              ? ts.isPropertyAccessExpression(node.parent) && node.parent.name === node
                ? node.parent
                : node
              : ts.isElementAccessExpression(node) &&
                  ts.isStringLiteralLike(node.argumentExpression) &&
                  node.argumentExpression.text === "creatorPost"
                ? node
                : undefined;
          if (table) {
            const asks =
                ts.isPropertyAccessExpression(table.parent) && table.parent.expression === table
                  ? table.parent
                  : undefined,
              call =
                asks && ts.isCallExpression(asks.parent) && asks.parent.expression === asks ? asks.parent : undefined;
            const args = plain(call?.arguments[0]),
              writes = ["data", "create", "update"].flatMap(key => (args?.has(key) ? [plain(args.get(key))] : []));
            // A table that is handed on, a write that isn't written out here, or a state that is `shown` or worked out.
            const state = writes[0]?.get("state");
            if (
              `${path} ${home(node)}` === HUMAN &&
              ts.isPropertyAccessExpression(table) &&
              asks?.name.text === "update" &&
              writes.length === 1 &&
              state &&
              ts.isStringLiteral(state) &&
              state.text === "shown"
            )
              return;
            if (
              !asks ||
              !call ||
              (!READS.test(asks.name.text) &&
                !/^delete/.test(asks.name.text) &&
                (!args || writes.some(data => !data || !other(data.get("state")))))
            )
              found.push(home(node));
          }
          // Through a row beside it, a post can be read and joined to, and never written.
          if (ts.isPropertyAssignment(node) && /^["']?(?:post|creatorPosts)["']?$/.test(node.name.getText())) {
            const into = node.parent.parent,
              said = plain(node.initializer);
            if (
              said
                ? ["create", "createMany", "connectOrCreate", "update", "updateMany", "upsert", "set"].some(key =>
                    said.has(key),
                  )
                : ts.isObjectLiteralExpression(node.initializer) ||
                  (ts.isPropertyAssignment(into) && /^["']?(?:data|create|update)["']?$/.test(into.name.getText()))
            )
              found.push(home(node));
          }
          // Up to the `WHERE`, which may name any state.
          if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node))
            for (const [, set = ""] of node
              .getText()
              .matchAll(
                /\bUPDATE\s+(?:ONLY\s+)?(?:"?\w+"?\.)?"CreatorPost"[^;]*?\bSET\b((?:(?!\bWHERE\b)[\s\S])*)/gi,
              )) {
              if (
                /^\s*(?:\$\{|\()|,\s*\$\{/.test(set) ||
                (set.match(/\bstate\b/gi) ?? []).length !==
                  (set.match(/\bstate"?\s*=\s*'(?!shown')\w+'/gi) ?? []).length
              )
                found.push(home(node));
            }
          ts.forEachChild(node, visit);
        })(parse(path, source));
      return found.filter(name => !SHOWS.includes(`${path} ${name}`)).map(name => `${path} ${name} can show a clip`);
    }

    it("a clip gets to be seen in four places only", () => {
      expect(all().flatMap(shows)).toEqual([]);
      const show =
        'tx.creatorPost.updateMany({ where: { id, state: "waiting" }, data: { state: "shown", shownAt: now } });';
      proves(
        shows,
        [
          [
            creators + "store/people-look.ts",
            'function showClip() { tx.creatorPost.update({ where, data: { ...other, state: "shown" } }); }',
          ],
          [creators + "store/people-look.ts", "function showClip() { tx.creatorPost.update(args); }"],
          [posts, `export async function send(tx: Tx) { await ${show} }`],
          ["src/features/looks/store/claim.ts", `export async function claim(tx: Tx) { await ${show} }`],
          [posts, "export const move = (tx: Tx, state: State) => tx.creatorPost.update({ where, data: { state } });"],
          [
            posts,
            'export const move = (tx: Tx) => tx.creatorPost.update({ where, data: { state: fine ? "shown" : "sent_back" } });',
          ],
          [posts, "export const move = (tx: Tx) => tx.creatorPost.update({ where, data });"],
          [posts, "export const move = (tx: Tx, args: Args) => tx.creatorPost.update(args);"],
          [posts, "export const move = (tx: Tx) => tx.creatorPost.update({ where, data: { ...change, why: null } });"],
          [posts, 'export const move = (tx: Tx) => tx.creatorPost.update({ where, data: { "state": "shown" } });'],
          [posts, 'export const move = (tx: Tx) => tx.creatorPost.update({ where, data: { [column]: "shown" } });'],
          [posts, 'export const move = (tx: Tx) => tx["creatorPost"].update({ where, data: { state: "shown" } });'],
          [posts, "export const move = (tx: Tx) => { const table = tx.creatorPost; return table.update(args); };"],
          [posts, "export const move = ({ creatorPost }: Tx) => creatorPost.update(args);"],
          [
            creators + "store/marks.ts",
            'export const move = (tx: Tx) => tx.fanClip.update({ where, data: { tries: 1, post: { update: { state: "shown" } } } });',
          ],
          [
            creators + "store/marks.ts",
            'export const move = (tx: Tx) => tx.user.update({ where, data: { creatorPosts: { updateMany: { where: {}, data: { state: "shown" } } } } });',
          ],
          [
            creators + "store/marks.ts",
            "export const move = (tx: Tx) => tx.creatorMark.update({ where, data: { post: { ...change } } });",
          ],
          [
            creators + "store/marks.ts",
            "export const move = (tx: Tx) => tx.creatorMark.update({ where, data: { post: change } });",
          ],
          [
            posts,
            'export const move = (tx: Tx) => tx.$executeRaw`UPDATE "CreatorPost" SET ("state", "shownAt") = (\'shown\', now()) WHERE id = ${id}`;',
          ],
          [
            posts,
            'export const move = (tx: Tx) => tx.$executeRaw`UPDATE "CreatorPost" SET ${change} WHERE id = ${id}`;',
          ],
          [
            posts,
            "export const move = (tx: Tx) => tx.$executeRaw`UPDATE \"CreatorPost\" SET why = NULL, state = 'shown' WHERE id = ${id}`;",
          ],
          [
            posts,
            'export const move = (tx: Tx) => tx.$executeRaw`UPDATE "CreatorPost" SET "state" = ${to} WHERE id = ${id}`;',
          ],
        ],
        [
          [
            creators + "store/people-look.ts",
            'function showClip() { tx.creatorPost.update({ where, data: { state: "shown" } }); }',
          ],
          ["src/features/looks/store/finish.ts", `export async function finish(tx: Tx) { await ${show} }`],
          [
            posts,
            "export const fromLock = (tx: Tx) => tx.creatorPost.update({ where, data: { state: afterLock(post, rest) } });",
          ],
          [
            posts,
            'export const move = (tx: Tx) => tx.creatorPost.updateMany({ where: { id, state: "shown" }, data: { state: "deleted" } });',
          ],
          [posts, 'export const shown = () => prisma().creatorPost.count({ where: { state: "shown" } });'],
          [
            posts,
            'export const drop = (tx: Tx) => tx.creatorPost.update({ where, data: { "state": "deleted", why } });',
          ],
          [
            creators + "store/marks.ts",
            'export const saved = (asker: Person) => prisma().creatorMark.findMany({ where: { post: { is: { state: "shown" } } }, select: { post: { select: { id: true } } } });',
          ],
          [
            creators + "store/marks.ts",
            "export const like = (tx: Tx) => tx.creatorMark.create({ data: { kind, at, post: { connect: { id } } } });",
          ],
          [
            posts,
            "export const move = (tx: Tx) => tx.$executeRaw`UPDATE \"CreatorPost\" SET state = 'failed' WHERE state = ${from}`;",
          ],
        ],
      );
    });
  });
});

it("leaves the legal dates and the owner's reading of them as they were on 2026-12-31", () => {
  const before = {
    "src/features/pages/changed.ts": "a6a6eef83755d01b8e2c568ba0577cc64041b4dd5bbbd82918368061a0316819",
    "src/features/pages/legal/signed.ts": "1a1909c339f603d051e57f1276cc8afebbd01a1dcb27a311e59ba86744405c50",
  };
  // The dates move in one change of their own, once the owner has read the new words. That change updates these.
  for (const [path, hash] of Object.entries(before))
    expect(createHash("sha256").update(readFileSync(path)).digest("hex"), path).toBe(hash);
});

describe("every staff page and press checks a power", () => {
  const DOOR = "/staff/sign-in";
  const staffAddress = (path: string) => /^\/(?:api\/)?staff(?:\/|$)/.test(addressOf(path)) && addressOf(path) !== DOOR;

  /** The refusal that may come before the guard, letter for letter: a handle that cannot be one. A gate may too. */
  const REFUSALS = ["if (!validHandle(params.handle)) return new Response(null, { status: 404, headers: noStore });"];
  /** The one more the layout has: the door, which it goes round as well, gets the frame and nothing in it. */
  const AT_THE_DOOR = "if (event.route.id === STAFF_SIGN_IN) return { ...frame, shell: null };";
  const LAYOUT = "src/routes/staff/+layout.server.ts";

  /** What runs in here as it is read: each call, wait and change of a value. A function written here runs only when called. */
  function runs(node: ts.Node): ts.Node[] {
    const found: ts.Node[] = [];
    (function visit(node: ts.Node) {
      if (ts.isFunctionLike(node)) return;
      if (
        ts.isCallExpression(node) ||
        ts.isNewExpression(node) ||
        ts.isTaggedTemplateExpression(node) ||
        ts.isAwaitExpression(node) ||
        ts.isDeleteExpression(node) ||
        ts.isPostfixUnaryExpression(node) ||
        (ts.isPrefixUnaryExpression(node) &&
          [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(node.operator)) ||
        (ts.isBinaryExpression(node) &&
          node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
          node.operatorToken.kind <= ts.SyntaxKind.LastAssignment)
      )
        found.push(node);
      ts.forEachChild(node, visit);
    })(node);
    return found;
  }

  /** Whether `name` is the staff barrel's own in this file, and nothing written here takes the name over. */
  function fromBarrel(path: string, file: ts.SourceFile, name: string): boolean {
    let taken = false;
    (function visit(node: ts.Node) {
      if (
        !ts.isImportDeclaration(node) &&
        "name" in node &&
        (node.name as ts.Node | undefined)?.kind === ts.SyntaxKind.Identifier &&
        (node.name as ts.Identifier).text === name
      )
        taken = true;
      if (!ts.isImportDeclaration(node)) ts.forEachChild(node, visit);
    })(file);
    return (
      !taken &&
      file.statements.some(node => {
        const named =
          ts.isImportDeclaration(node) &&
          ts.isStringLiteral(node.moduleSpecifier) &&
          target(path, node.moduleSpecifier.text) === "src/features/staff/staff.ts" &&
          node.importClause?.namedBindings;
        return (
          named && ts.isNamedImports(named) && named.elements.some(one => one.name.text === name && !one.propertyName)
        );
      })
    );
  }

  /** Whether the guard is handed the request as Kit gave it: the handler's own `event`, or its own three parts of one. */
  function asGiven(
    handler: ts.ArrowFunction | ts.FunctionExpression,
    asked: ts.CallExpression,
    before: readonly ts.Node[],
    file: ts.SourceFile,
  ): boolean {
    const given = asked.arguments[0]?.getText(file),
      first = handler.parameters[0];
    if (!first || first.initializer || first.dotDotDotToken) return false;
    // A `var` may take the name of a parameter.
    if (before.some(node => ts.isVariableStatement(node) && !(node.declarationList.flags & ts.NodeFlags.BlockScoped)))
      return false;
    if (given === "event") return ts.isIdentifier(first.name) && first.name.text === "event";
    if (given !== "{ request, locals, params }" || !ts.isObjectBindingPattern(first.name)) return false;
    const own = first.name.elements
      .filter(one => !one.propertyName && !one.initializer && !one.dotDotDotToken)
      .map(one => one.name.getText(file));
    return ["request", "locals", "params"].every(name => own.includes(name));
  }

  /**
   * The power each load and handler of a staff route asks for, with `staffPress` for a press and `staffLoad` for a read. The
   * guard is the staff barrel's own and is in a statement of the handler's own body, where it always runs, and where
   * nothing is called or changed before it. It is handed the request as Kit gave it. What it answers is waited for or
   * returned, and a press's answer is always returned.
   */
  function powersOf(path: string, source?: string): Record<string, string> {
    if (!staffAddress(path)) return {};
    const file = parse(path, source),
      found: Record<string, string> = {};
    for (const { name, value } of exportsOf(path, source)) {
      if (/^(?:prerender|ssr|csr|trailingSlash|config|entries)$/.test(name)) continue;
      const at = `${path} ${name}`;
      if (!value || !(ts.isArrowFunction(value) || ts.isFunctionExpression(value)))
        throw new Error(at + " must be a const written here, so its power can be read");
      const press = !/^(?:load|GET|HEAD|OPTIONS)$/.test(name);
      const guard = press ? "staffPress" : "staffLoad";
      const late = new Error(`${at} must ask ${guard} before it does anything else, and whatever happens`);
      if (!fromBarrel(path, file, guard)) throw new Error(`${at} must take ${guard} from the staff barrel`);
      if (value.parameters.some(one => runs(one).length)) throw late;

      const body: readonly ts.Node[] = ts.isBlock(value.body) ? value.body.statements : [value.body];
      const door = path === LAYOUT && fromBarrel(path, file, "STAFF_SIGN_IN") ? [AT_THE_DOOR] : [];
      const first = body.find(
        node =>
          ![...REFUSALS, ...door, ...gateLines(path)].includes(onOneLine(node.getText(file))) &&
          !(ts.isVariableStatement(node) && !runs(node).length),
      );
      const asked =
        first &&
        runs(first).find(
          (node): node is ts.CallExpression => ts.isCallExpression(node) && node.expression.getText(file) === guard,
        );
      if (!first || !asked) throw late;

      // From the guard out to its statement, only what always runs it. An `if`, a ternary, `&&`, `?.` or a `try` is none of these.
      const around: ts.Node[] = [];
      for (let node: ts.Node = asked; node !== first;) around.push((node = node.parent));
      const always = (node: ts.Node) =>
        ts.isAwaitExpression(node) ||
        ts.isParenthesizedExpression(node) ||
        ts.isObjectLiteralExpression(node) ||
        ts.isPropertyAssignment(node) ||
        ts.isSpreadAssignment(node) ||
        (ts.isCallExpression(node) && !ts.isOptionalChain(node)) ||
        ts.isVariableDeclaration(node) ||
        ts.isVariableDeclarationList(node) ||
        ts.isVariableStatement(node) ||
        ts.isReturnStatement(node);
      if (
        !around.every(always) ||
        runs(first).some(node => node !== asked && !around.includes(node) && node.end <= asked.end)
      )
        throw late;

      if (!asGiven(value, asked, body.slice(0, body.indexOf(first)), file))
        throw new Error(`${at} must hand ${guard} its own event, or { request, locals, params }`);

      const answer = around.filter(node => !ts.isParenthesizedExpression(node));
      const waited = !!answer[0] && ts.isAwaitExpression(answer[0]),
        next = answer[waited ? 1 : 0];
      const returned = !next || ts.isReturnStatement(next);
      if (!returned && (press || !waited))
        throw new Error(`${at} must ${press ? "return" : "wait for"} what ${guard} answers`);

      const power = asked.arguments[1];
      if (!power || !ts.isStringLiteral(power) || !Object.hasOwn(POWERS, power.text))
        throw new Error(`${at} must name a power from jobs.ts`);
      found[name] = power.text;
    }
    return found;
  }

  it("holds in every route", () => {
    const routes = files("src/routes", /^\+(?:server|(?:page|layout)\.server)\.ts$/);
    const lines = new Map(
      presses.map(({ press, lines, byKind }) => [press, byKind ? ["every_job"] : Object.values(lines)]),
    );
    for (const path of routes)
      for (const [name, power] of Object.entries(powersOf(path))) {
        const wanted = lines.get(name + " " + addressOf(path))?.filter(known => Object.hasOwn(POWERS, known)) ?? [];
        // The address of a press about money asks for a money power (below), so one that is the owner's alone asks for the owner first thing inside.
        const inside =
          wanted.join() === "owner" && power.startsWith("money_")
            ? /, "money_\w+", (\w+)\)/.exec(readFileSync(path, "utf8"))?.[1]
            : undefined;
        if (inside)
          expect(
            files("src/features/staff/rooms").some(file =>
              new RegExp(`export const ${inside}: PressRun = async [^\\n]*\\n  access\\.needs\\("owner"\\);`).test(
                readFileSync(file, "utf8"),
              ),
            ),
            `${path} ${name} asks for the owner first`,
          ).toBe(true);
        else if (wanted.length) expect(wanted, `${path} ${name} and its row in the press manifest`).toContain(power);
        const room = name === "load" && roomAt(addressOf(path));
        if (room && Object.hasOwn(ROOMS, room))
          expect(power, path + " and its room").toBe(ROOMS[room as keyof typeof ROOMS]);
      }
    // A money power is closed while there is no provider, so asking for one is what keeps these addresses shut there.
    for (const path of routes)
      if (/^\/(?:api\/)?staff\/money(?:-|\/|$)/.test(addressOf(path)))
        for (const power of Object.values(powersOf(path))) expect(power, path).toStartWith("money_");
    // A page with no load of its own would be drawn for anyone with a staff session.
    for (const path of files("src/routes", /^\+page(?:@[^.]*)?\.svelte$/))
      if (staffAddress(path)) {
        const beside = path.replace(/\+page(?:@[^.]*)?\.svelte$/, "+page.server.ts");
        expect(routes, path + " needs a load that asks for its power").toContain(beside);
        expect(powersOf(beside), beside).toHaveProperty("load");
      }
  });

  it("refuses a route that asks for nothing, asks late, may not ask, or asks for a power there is not", () => {
    const load = "staff/desk/+page.server.ts",
      api = "api/staff/notes/+server.ts";
    const barrel = (path: string, names = "staffLoad, staffPress") =>
      `import { ${names} } from "${"../".repeat(path.split("/").length)}features/staff/staff.ts";\n`;
    const [handle] = REFUSALS;
    const door = `import { fromHere } from "${"../".repeat(api.split("/").length)}lib/server/from-here.ts";\n`;
    const press = (body: string) =>
      `${door}export const POST: RequestHandler = fromHere(({ request, locals, params }) => { ${body} });`;
    const read = (body: string) => `export const load = async event => { ${body} };`;
    const ask = 'staffLoad(event, "every_job", read)',
      pressed = 'staffPress({ request, locals, params }, "look_up", keep)';
    for (const [path, source, power] of [
      [load, `export const load = event => ${ask};`, "every_job"],
      [
        load,
        'export const load = async event => ({ menu: false, view: await staffLoad(event, "to_check", read) });',
        "to_check",
      ],
      [
        load,
        read(
          'const { params } = event; const view = await staffLoad(event, "reports", read); return { view, more: await more() };',
        ),
        "reports",
      ],
      [api, press(`return ${pressed};`), "look_up"],
      [api, press(`${handle} return ${pressed};`), "look_up"],
      [api, press(`if (!gate(locals.root, "/api/staff/notes")) return empty(404); return ${pressed};`), "look_up"],
      [api, 'export const GET = async event => Response.json(await staffLoad(event, "look_up", read));', "look_up"],
      [
        "staff/+layout.server.ts",
        `import { STAFF_SIGN_IN } from "../../features/staff/staff.ts"; ${read(`${AT_THE_DOOR} return ${ask};`)}`,
        "every_job",
      ],
      ["(rooms)/staff/desk/+server.ts", `export const GET = async function (event) { return ${ask}; };`, "every_job"],
    ] as const)
      expect(Object.values(powersOf("src/routes/" + path, barrel(path) + source)), source).toEqual([power]);

    for (const [path, source] of [
      [load, "export const load = () => ({ view: 1 });"],
      [load, 'export const load = event => staffLoad(event, "desk", read);'],
      [load, "export const load = event => staffLoad(event, power, read);"],
      [load, "export const load = event => staffLoad(event);"],
      [load, 'export { load } from "./load.ts";'],
      [load, "export const actions = { go: save };"],
      [api, press("return save();")],
      [api, press('return staffLoad({ request, locals, params }, "look_up", keep);')],
      [api, "export const GET = event => Response.json(read(event));"],
      // It may not run.
      [load, read(`if (event.url.search) return { view: 1 }; return ${ask};`)],
      [load, read(`if (event.locals.staff) await ${ask}; return { view: 1 };`)],
      [load, read(`if (event.locals.staff) { return ${ask}; } return { view: 1 };`)],
      [load, `export const load = async event => ({ view: event.locals.staff ? await ${ask} : null });`],
      [load, `export const load = async event => ({ view: event.locals.staff && await ${ask} });`],
      [load, `export const load = async event => ({ view: event.locals.staff ?? await ${ask} });`],
      [load, `export const load = async event => Response?.json(await ${ask});`],
      [load, read(`const { view = await ${ask} } = event; return { view };`)],
      [load, read(`for (const one of event.all) await ${ask}; return { view: 1 };`)],
      [load, read(`const later = () => ${ask}; return { later };`)],
      [api, press(`if (params.id) return ${pressed}; return save();`)],
      [api, door + `export const POST = fromHere(keep(({ request, locals, params }) => ${pressed}));`],
      [api, `export const POST = other(({ request, locals, params }) => ${pressed});`],
      ["staff/+layout.server.ts", read(`${AT_THE_DOOR} return ${ask};`)],
      [
        "staff/+layout.server.ts",
        `import { STAFF_SIGN_IN } from "../../features/staff/staff.ts"; ${read(`if (event.route.id !== STAFF_SIGN_IN) return { ...frame, shell: null }; return ${ask};`)}`,
      ],
      [
        load,
        `import { STAFF_SIGN_IN } from "../../../features/staff/staff.ts"; ${read(`${AT_THE_DOOR} return ${ask};`)}`,
      ],
      // Its refusal goes nowhere.
      [load, read(`try { await ${ask}; } catch {} return { view: 1 };`)],
      [load, read(`try { return await ${ask}; } catch { return { view: 1 }; }`)],
      [load, read(`${ask}; return { view: await read() };`)],
      [load, read(`const view = ${ask}; return { view: await read() };`)],
      [load, `export const load = event => ({ view: ${ask} });`],
      [load, read(`await ${ask}.catch(() => null); return { view: 1 };`)],
      [api, press(`const answer = await ${pressed}; return save();`)],
      // Something else runs first.
      [load, read(`const view = await read(event); return staffLoad(event, "every_job", () => view);`)],
      [load, read(`const view = read(event); return ${ask};`)],
      [load, read(`read(event); return ${ask};`)],
      [load, read(`new Reader(event); return ${ask};`)],
      [load, read(`const view = read\`all\`; return ${ask};`)],
      [load, `export const load = async event => ({ more: read(event), view: await ${ask} });`],
      [load, `export const load = async event => read(event)(await ${ask});`],
      [load, 'export const load = event => staffLoad(event, "every_job", read(event));'],
      [load, `export const load = async (event, view = read(event)) => ${ask};`],
      [api, press(`await save(); return ${pressed};`)],
      [api, press(`if (!gate(locals.root, "/api/staff/others")) return empty(404); return ${pressed};`)],
      [api, press(`if (save()) return new Response(null, { status: 403, headers: noStore }); return ${pressed};`)],
      // What it is handed is not what Kit gave.
      [load, 'export const load = event => staffLoad({ ...event, locals }, "every_job", read);'],
      [load, 'export const load = event => staffLoad({ locals: { staff: owner }, params: {} }, "every_job", read);'],
      [load, 'export const load = event => staffLoad(other, "every_job", read);'],
      [load, `export const load = () => ${ask};`],
      [load, `export const load = (_, event) => ${ask};`],
      [load, `export const load = ({ event }) => ${ask};`],
      [load, `export const load = (event = owner) => ${ask};`],
      [load, read(`var event = owner; return ${ask};`)],
      [load, read(`event.locals.staff = owner; return ${ask};`)],
      [load, read(`const staff = event.locals.staff = owner; return ${ask};`)],
      [load, read(`const gone = delete event.locals.staff; return ${ask};`)],
      [load, `export const load = async event => ({ staff: event.locals.staff = owner, view: await ${ask} });`],
      [api, `export const POST = ({ request, params }) => ${pressed};`],
      [api, `export const POST = ({ request, locals = owner, params }) => ${pressed};`],
      [api, `export const POST = ({ request, url: locals, params }) => ${pressed};`],
      [
        api,
        'export const POST = ({ request, locals, params }) => staffPress({ request, locals: owner, params }, "look_up", keep);',
      ],
      // It can be given another value.
      [load, `export function load(event) { return ${ask}; }; load = read;`],
      // Another way to write the address.
      ["(rooms)/staff/desk/+page.server.ts", "export const load = () => ({});"],
      ["[x+73]taff/desk/+page.server.ts", "export const load = () => ({});"],
      ["[u+0073]taff/desk/+page.server.ts", "export const load = () => ({});"],
      ["[u+0073-0074]aff/desk/+page.server.ts", "export const load = () => ({});"],
    ] as const)
      expect(() => powersOf("src/routes/" + path, barrel(path) + source), source).toThrow(/ must (?!take)/);

    for (const word of ["let", "var"])
      expect(
        () => powersOf("src/routes/" + load, `${barrel(load)}export ${word} load = event => ${ask}; load = read;`),
        word,
      ).toThrow("Write each as `export const`");

    // Another function has the guard's name.
    const open = "(event, power, read) => read(event)";
    for (const source of [
      `export const load = event => ${ask};`,
      `import { staffLoad } from "./guard.ts"; export const load = event => ${ask};`,
      `${barrel(load, "queue as staffLoad")} export const load = event => ${ask};`,
      `${barrel(load)} export const load = event => ${ask}; function staffLoad(event, power, read) { return read(event); }`,
      `${barrel(load)} export const load = event => { const staffLoad = ${open}; return ${ask}; };`,
      `${barrel(load)} export const load = event => { const { staffLoad } = event; return ${ask}; };`,
      `${barrel(load)} export const load = (event, staffLoad = ${open}) => ${ask};`,
    ])
      expect(() => powersOf("src/routes/" + load, source), source).toThrow("from the staff barrel");
    for (const path of ["staff/sign-in/+page.server.ts", "staffing/+page.server.ts"])
      expect(powersOf("src/routes/" + path, "export const load = () => ({});")).toEqual({});
  });
});
