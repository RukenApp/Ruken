// The staff rules (staff spec, section 10): where a record line is written, which files reach the database, what the
// staff AI can touch, who gets a fake, and that every press has a row. The rules every feature shares are in
// tests/architecture.test.ts. Each rule is a function of one file's text, so its table of snippets proves it bites.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { presses } from "./features/staff/presses.ts";
import { addressOf, code, exportsOf, files, imports, parse, target } from "./support/source.ts";

const staff = "src/features/staff/";
const reads = staff + "store/reads.ts";
const CLIENT = "src/lib/server/db.ts";
const GENERATED = "src/lib/server/generated/prisma/client.ts";

function every(node: ts.Node, look: (node: ts.Node) => void) {
  look(node);
  ts.forEachChild(node, child => every(child, look));
}

/** Runs one rule over snippets: those it must refuse, and those it must let through. */
function proves(rule: (source: string) => string[], { refused, allowed }: { refused: string[]; allowed: string[] }) {
  for (const source of refused) expect(rule(source), "must be refused: " + source).not.toEqual([]);
  for (const source of allowed) expect(rule(source), "must be allowed: " + source).toEqual([]);
}

describe("the record's one home", () => {
  const home = "src/features/record/repository.ts";

  /** The home adds and reads lines through Prisma. No other file names the tables, and no file writes SQL about them. */
  function lines(path: string, source?: string): string[] {
    // Most files never mention them, and parsing all of src/ is slow.
    if (!/staffRecord|aiCall/i.test(source ?? readFileSync(path, "utf8"))) return [];
    const text = code(path, source);
    const tables = [...text.matchAll(/\b(?:StaffRecord|AiCall)\b/g)].map(
      ([name]) => `${path} names ${name}: ask src/features/record`,
    );
    const uses = [...text.matchAll(/\b(?:staffRecord|aiCall)\b(?:\s*\.\s*(\w+))?/g)];
    const kept =
      /^(?:create|findMany|findFirst|findFirstOrThrow|findUnique|findUniqueOrThrow|count|groupBy|aggregate)$/;
    return [
      ...tables,
      ...uses
        .filter(([, method]) => path !== home || !kept.test(method ?? ""))
        .map(([use]) => `${path} has ${use}: a line is only added and read, and only in ${home}`),
    ];
  }

  it("holds in every file", () => {
    expect(files("src", /\.(?:[cm]?[jt]sx?|svelte|html|css|json|txt)$/).flatMap(path => lines(path))).toEqual([]);
    expect(code(home)).toContain("staffRecord.create(");
  });

  it("refuses a change, any SQL, and another file", () => {
    proves(source => lines(home, source), {
      refused: [
        "tx.staffRecord.update({})",
        "tx.aiCall.deleteMany()",
        "tx.staffRecord.createMany({})",
        "const { aiCall } = tx;",
        'tx["staffRecord"].delete({})',
        "tx.aiSpotCheck.create({ data: { aiCall: { update: {} } } })",
        'tx.$executeRaw`UPDATE "AiCall" SET sure = 1`',
        'tx.$executeRaw`DELETE FROM "public"."StaffRecord"`',
        'tx.$executeRaw`DELETE FROM public."AiCall"`',
        'tx.$executeRaw`TRUNCATE "AiBudget", "StaffRecord"`',
        'tx.$executeRaw`ALTER TABLE "StaffRecord" DISABLE TRIGGER ALL`',
      ],
      allowed: [
        "tx.staffRecord.create({ data })",
        "prisma().aiCall.findMany({ where: { aiCallId } })",
        "// StaffRecord and AiCall stay.",
        "const shown: Prisma.StaffRecordWhereInput = {};",
      ],
    });
    proves(source => lines("src/features/checks/repository.ts", source), {
      refused: ["prisma().staffRecord.findMany()", 'tx.$queryRaw`SELECT id FROM "AiCall"`'],
      allowed: ["await appendRecord(tx, line);"],
    });
  });
});

describe("the staff barrels and the store", () => {
  /** The files a barrel passes on. It fails on a line that is anything but `export * from`, or `export type * from`. */
  function passedOn(path: string, typesOnly = false): string[] {
    const file = parse(path);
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
    expect(passedOn(staff + "staff.browser.ts").sort()).toEqual(
      [...rooms.filter(path => path.endsWith(".browser.ts")), staff + "views.ts"].sort(),
    );
    // The AI may import this one, so it passes on types and nothing that runs.
    expect(passedOn(staff + "ports.ts", true).sort()).toEqual(services.sort());
  });

  // Every request asks the door whether it carries a staff session. Through the repository it would load all of staff as the Worker starts.
  const DOOR = `${staff}rooms/sign-in.ts -> ../store/access.ts`;
  it("only the staff repository, the store itself and the door import the store, and the AI imports the store's reads", () => {
    const wrong = files("src")
      .flatMap(path =>
        imports(path)
          .filter(from => target(path, from)?.startsWith(staff + "store/"))
          .filter(
            from =>
              path !== staff + "repository.ts" &&
              !path.startsWith(staff + "store/") &&
              !(path.startsWith(staff + "ai/") && target(path, from) === reads),
          )
          .map(from => `${path} -> ${from}`),
      )
      .filter(line => line !== DOOR);
    expect(wrong).toEqual([]);
  });

  /** A store file uses the database client and never hands it on: the barrels would pass it to every room. */
  function handsOn(source: string): string[] {
    const file = parse(staff + "store/access.ts", source);
    const found: string[] = [];
    every(file, node => {
      const refuse = (why: string) => found.push(`${node.parent.getText(file).slice(0, 80)}: ${why}`);
      if (ts.isExportDeclaration(node) && node.moduleSpecifier && !node.isTypeOnly)
        refuse("a store file exports only what it writes itself");
      if (
        ts.isImportDeclaration(node) &&
        target(file.fileName, (node.moduleSpecifier as ts.StringLiteral).text) === CLIENT &&
        !plainClient(node)
      )
        refuse("import the client by name, as `prisma`");
      if (!ts.isIdentifier(node) || node.text !== "prisma" || ts.isImportSpecifier(node.parent)) return;
      const call = node.parent,
        user = call.parent,
        next = user.parent;
      const asked =
        ts.isPropertyAccessExpression(user) &&
        (ts.isPropertyAccessExpression(next) || ts.isCallExpression(next) || ts.isTaggedTemplateExpression(next));
      // Asked for something, given to a helper, or named inside a function: anything else could hand it on.
      const kept =
        asked ||
        ts.isCallExpression(user) ||
        ts.isParameter(user) ||
        (ts.isVariableDeclaration(user) && !ts.isSourceFile(next.parent.parent));
      if (!ts.isCallExpression(call) || call.expression !== node || !kept)
        refuse("call prisma() where it is used, and export what it read");
    });
    return found;
  }

  it("no store file hands on the database client", () => {
    for (const path of files(staff + "store")) expect(handsOn(readFileSync(path, "utf8")), path).toEqual([]);
    const from = 'import { prisma } from "../../../lib/server/db.ts";\n';
    proves(handsOn, {
      refused: [
        'export { prisma } from "../../../lib/server/db.ts";',
        'export * from "../../../lib/server/db.ts";',
        from + "export { prisma };",
        from + "export { prisma as db };",
        from + "export const db = prisma;",
        from + "export const db = () => prisma();",
        from + "export function db() { return prisma(); }",
        from + "export const db = prisma();",
        from + "export default prisma();",
        from + "export const db = { prisma };",
        from + "export const db = () => ({ rows: prisma() });",
        from + "export const users = () => prisma().user;",
        'import { prisma as db } from "../../../lib/server/db.ts";\nexport { db };',
        'import * as db from "../../../lib/server/db.ts";\nexport { db };',
      ],
      allowed: [
        `import { prisma, type PrismaClient } from "../../../lib/server/db.ts";
        export function rows(db: PrismaClient = prisma()) { return { ticks: () => db.staffTick.findMany() }; }`,
        from + "export const add = () => prisma().$transaction(tx => tx.staffNote.create({ data }));",
        from + "export const limit = () => createRateLimiter(prisma(), clock).hit(key, rule);",
        from + "export async function held() { const db = prisma(); return db.staffNote.count(); }",
      ],
    });
  });
});

/** `import { prisma } from …/db.ts`, by that name and with nothing else that runs. */
function plainClient(node: ts.ImportDeclaration): boolean {
  const names = node.importClause?.namedBindings;
  return (
    !node.importClause?.name &&
    !!names &&
    ts.isNamedImports(names) &&
    names.elements.every(
      ({ name, propertyName, isTypeOnly }) => isTypeOnly || (name.text === "prisma" && !propertyName),
    )
  );
}

/** The schema's models, each with its fields and what each field holds. */
const MODELS = new Map(
  files("prisma/schema", /\.prisma$/).flatMap(path =>
    [...readFileSync(path, "utf8").matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(
      ([, name, body]) =>
        [name!, new Map([...body!.matchAll(/^\s+(\w+)\s+(\w+)/gm)].map(([, field, type]) => [field!, type!]))] as const,
    ),
  ),
);

/**
 * A phone number, an email, a birthday or a sign-in place. A `Verification` keeps the number it was sent to in `identifier`,
 * and a child safety case what is known of the account in `facts` and its picture under `lockedKey`.
 */
const PERSONAL = /\b(?:phoneNumber|email|paperEmail|adultOn|ipAddress|identifier|facts|lockedKey)\b/;
const HOLDERS = [...MODELS]
  .filter(([, fields]) => [...fields.keys()].some(field => PERSONAL.test(field)))
  .map(([name]) => name);

/** What the staff AI's folder may load: the library, but on the server side only the ports; the staff types; the reads; and its own files. */
function aiLoads(source: string, path = staff + "ai/writer.ts"): string[] {
  const loaded = [...imports(path, source), ...(/\bimport\.meta\b/.test(code(path, source)) ? ["import.meta"] : [])];
  return loaded
    .filter(from => {
      const to = target(path, from) ?? "";
      if (to.startsWith("src/lib/server/"))
        return !/^src\/lib\/server\/(?:ai-decisions|ai-writer|picture-check|link-check)\.ts$/.test(to);
      return !to.startsWith("src/lib/") && !to.startsWith(staff + "ai/") && to !== staff + "ports.ts" && to !== reads;
    })
    .map(from => `${path} loads ${from}: read through ../store/reads.ts, and let the room outside this folder write`);
}

/** What is wrong with a query, if anything. It must be one plain SELECT that names its columns and calls only these. */
function sqlFault(sql: string): string | undefined {
  // Words that can stand before a bracket, then the functions a count or a queue needs. None can write.
  const known = new RegExp(
    "^(?:" +
      [
        "select|from|join|lateral|on|using|where|and|or|not|in|any|all|exists|as|over|filter|case|when|then|else|by|having|union|distinct",
        "count|sum|avg|min|max|coalesce|nullif|greatest|least|round|length|lower|date_trunc|extract|cast|row_number",
      ].join("|") +
      ")$",
    "i",
  );
  if (!/^\s*SELECT\b/i.test(sql) || /;|--|\/\*|\\|\bU&/i.test(sql))
    return "write one SELECT, with no comment and no escape";
  if (/\b(?:INSERT|UPDATE|DELETE|TRUNCATE|MERGE|INTO|CREATE|ALTER|DROP|GRANT|CALL|LOCK|FOR)\b/i.test(sql))
    return "this file only reads; pass a value that is one of these words as ${value}";
  const call = [...sql.matchAll(/([\w$."]+)\s*\(/g)].find(([, name]) => !known.test(name!));
  if (call) return `${call[1]}() is not on the list of functions that only read`;
  if (sql.replace(/\bcount\s*\(\s*\*\s*\)/gi, "").includes("*")) return "name each column";
  if (/\b(?:pg_|information_schema)/i.test(sql) || new RegExp(`\\b(?:${HOLDERS.join("|")})\\b`).test(sql))
    return `ask Prisma, with a select: ${HOLDERS.join(", ")} hold personal details`;
}

/**
 * What in the AI's one read file could write, hand on the client, or read a personal detail. The client may only be
 * used as `prisma().<model>.<read>({ … select … })` or prisma().$queryRaw`SELECT …`, so any other use is refused.
 */
function beyondReading(source: string): string[] {
  const file = parse(reads, source);
  const found: string[] = [];
  const refuse = (node: ts.Node, instead: string) => {
    found.push(`${node.getText(file).slice(0, 80)}: ${instead}`);
  };
  const good = new Set<ts.Node>();

  /** A `{ … }` as its parts, or nothing when a part, such as a spread, cannot be read here. */
  function parts(node: ts.Node | undefined): Map<string, ts.Expression> | undefined {
    if (!node || !ts.isObjectLiteralExpression(node)) return undefined;
    const all = new Map<string, ts.Expression>();
    for (const part of node.properties) {
      if (ts.isShorthandPropertyAssignment(part)) all.set(part.name.text, part.name);
      else if (ts.isPropertyAssignment(part) && (ts.isIdentifier(part.name) || ts.isStringLiteral(part.name)))
        all.set(part.name.text, part.initializer);
      else return undefined;
    }
    return all;
  }

  /** Whether an ask names each field it takes, and the same again inside every relation. */
  function picks(ask: ts.Node | undefined, model: string): boolean {
    const asked = parts(ask),
      select = parts(asked?.get("select")),
      fields = MODELS.get(model);
    if (!fields || !select?.size || asked!.has("include")) return false;
    return [...select].every(([name, value]) => {
      const type = fields.get(name);
      if (name === "_count") return true;
      return !!type && (MODELS.has(type) ? picks(value, type) : value.kind === ts.SyntaxKind.TrueKeyword);
    });
  }

  function use(node: ts.Identifier) {
    const call = node.parent,
      model = call.parent;
    const only = "use the client only as prisma().<model>.<read>({ … }) or prisma().$queryRaw`SELECT …`";
    if (!ts.isCallExpression(call) || call.expression !== node || !ts.isPropertyAccessExpression(model))
      return refuse(call, only);
    if (model.name.text === "$queryRaw") {
      const query = model.parent;
      if (!ts.isTaggedTemplateExpression(query)) return refuse(query, only);
      good.add(model.name);
      const { template } = query;
      const fault = sqlFault(
        ts.isNoSubstitutionTemplateLiteral(template)
          ? template.text
          : template.head.text + template.templateSpans.map(span => "$1" + span.literal.text).join(""),
      );
      return fault && refuse(query, fault);
    }
    const read = model.parent,
      run = read.parent;
    if (!ts.isPropertyAccessExpression(read) || !ts.isCallExpression(run) || run.expression !== read)
      return refuse(read, only);
    good.add(read.name);
    const name = model.name.text[0]!.toUpperCase() + model.name.text.slice(1);
    const pick = "write out `select: { … }` here, with true for a field and a select of its own for a relation";
    switch (read.name.text) {
      case "count":
        return;
      case "groupBy": {
        const asked = parts(run.arguments[0]),
          by = asked?.get("by");
        const plain =
          by &&
          ts.isArrayLiteralExpression(by) &&
          by.elements.every(ts.isStringLiteral) &&
          [...asked!.keys()].every(key => /^(?:by|where|having|orderBy|take|skip|_count)$/.test(key));
        return plain || refuse(run, 'write out `by: ["…"]` here, and take only _count with it');
      }
      case "findMany":
        return picks(run.arguments[0], name) || refuse(run, pick);
      case "findFirst":
      case "findFirstOrThrow":
      case "findUnique":
      case "findUniqueOrThrow":
        if (!picks(run.arguments[0], name)) refuse(run, pick);
        // Until it is awaited, one row can still be asked for its relations whole, as in .user().
        return ts.isAwaitExpression(run.parent) || refuse(run, "await it here");
      default:
        return refuse(read, "this file only reads; a write goes in the room's own store file");
    }
  }

  every(file, node => {
    if (ts.isIdentifier(node) && node.text === "prisma" && !ts.isImportSpecifier(node.parent)) use(node);
  });
  every(file, node => {
    const name = ts.isIdentifier(node) || ts.isStringLiteralLike(node) ? node.text : "";
    if (PERSONAL.test(name)) refuse(node, "the AI never reads a personal detail");
    if (ts.isIdentifier(node) && /^(?:create|update|upsert|delete)(?:Many)?(?:AndReturn)?$/.test(name))
      refuse(node.parent, "this file only reads; a write goes in the room's own store file");
    if (/^(?:find(?:Many|(?:First|Unique)(?:OrThrow)?)|\$[a-z]\w*)$/.test(name) && !good.has(node))
      refuse(node.parent, "read straight from prisma(), in the form above");
    if (ts.isExportDeclaration(node) && node.moduleSpecifier) refuse(node, "export only what is written here");
    if (ts.isImportDeclaration(node)) {
      const to = target(reads, (node.moduleSpecifier as ts.StringLiteral).text) ?? "";
      if (to === CLIENT && !plainClient(node)) refuse(node, "import the client by name, as `prisma`");
      if (to === GENERATED && !node.importClause?.isTypeOnly) refuse(node, "import only types from Prisma's own code");
    } else if (node.kind === ts.SyntaxKind.ImportKeyword || ts.isMetaProperty(node))
      refuse(node, "import at the top of the file");
  });
  for (const from of imports(reads, source)) {
    const to = target(reads, from) ?? "";
    if (!to.startsWith("src/lib/") || (to.startsWith("src/lib/server/") && to !== CLIENT && to !== GENERATED))
      found.push(`${from}: import only the library, and only the database client from its server side`);
  }
  return found;
}

describe("the staff AI only reads", () => {
  it("its folder loads nothing that can write", () => {
    const paths = files(staff + "ai", /./);
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) {
      expect(path).toEndWith(".ts");
      expect(aiLoads(readFileSync(path, "utf8"), path)).toEqual([]);
    }
    proves(aiLoads, {
      refused: [
        'import { staffRows } from "../repository.ts";',
        "await import(`../repository.ts`);",
        'await import(/* now */ "../repository.ts");',
        "await import(path);",
        'import.meta.glob("../repository.ts");',
        'type Rows = import("../repository.ts").Rows;',
        'import type { AppRoot } from "../../../lib/server/root.ts";',
        'import { prisma } from "../../../lib/server/db.ts";',
        'import { staffLoad } from "../staff.ts";',
        'import { appendRecord } from "../../record/record.ts";',
        'import { deskRows } from "../store/desk.ts";',
        'import { readFile } from "node:fs/promises";',
      ],
      allowed: [
        'import { openReports } from "../store/reads.ts";',
        'import type { Brief } from "../ports.ts";',
        'import type { Writer } from "../../../lib/server/ai-writer.ts";',
        'import { systemClock } from "../../../lib/clock.ts";',
        'import { asked } from "./decisions.ts";',
      ],
    });
  });

  it("the store's reads cannot write, hand on the client or read a personal detail", () => {
    expect(HOLDERS).toContain("User");
    expect(beyondReading(readFileSync(reads, "utf8"))).toEqual([]);
    const sql = (query: string) => "prisma().$queryRaw`" + query + "`";
    proves(beyondReading, {
      refused: [
        // A write.
        "prisma().talk.update({ where, data })",
        "prisma().talk.deleteMany()",
        "tx.user.createManyAndReturn({ data })",
        "prisma().talk['upsert']({})",
        "const { create } = prisma().talk",
        "prisma().$executeRaw`SELECT 1`",
        "prisma().$transaction([])",
        "prisma().$queryRawUnsafe(text)",
        "prisma().$queryRaw(text)",
        'prisma()["$executeRaw"]`SELECT 1`',
        sql('DELETE FROM "Talk"'),
        sql('SELECT id FROM "Talk" FOR UPDATE'),
        sql('SELECT id FROM "Talk" FOR SHARE'),
        sql("SELECT 1; SELECT 2"),
        sql("WITH a AS (SELECT 1) SELECT 1"),
        sql('SELECT id INTO copy FROM "Talk"'),
        sql("SELECT setval('a', 1)"),
        sql("SELECT nextval ('a')"),
        sql("SELECT pg_catalog.setval('a', 1)"),
        sql("SELECT \"setval\"('a', 1)"),
        sql("SELECT pg_advisory_lock(1)"),
        // The client, handed on.
        'export { prisma } from "../../../lib/server/db.ts";',
        'export * from "../../../lib/server/db.ts";',
        "export { prisma };",
        "export const db = () => prisma();",
        "export const db = prisma;",
        "const db = prisma(); db.talk.count();",
        "ask(prisma())",
        "export const talks = () => prisma().talk;",
        "export const read = prisma().talk.findMany;",
        'import { prisma as db } from "../../../lib/server/db.ts";',
        'import * as db from "../../../lib/server/db.ts";\nexport { db };',
        'import { PrismaClient } from "../../../lib/server/generated/prisma/client.ts";',
        'import { rootOf } from "../../../lib/server/root.ts";',
        'const db = await import("../../../lib/server/db.ts");',
        'import.meta.glob("../../../lib/server/db.ts");',
        'import { createRateLimiter } from "../../../lib/server/rate-limit.ts";',
        'import { talks } from "../../talks/talks.ts";',
        // A personal detail, named or in a whole row.
        "prisma().user.findMany({ select: { email: true } })",
        'prisma().user.findMany({ select: { ["phone" + "Number"]: true } })',
        "prisma().user.findMany()",
        "prisma().user.findMany({ where })",
        "prisma().user.findMany(ask)",
        "prisma().user.findMany({ select })",
        "prisma().user.findMany({ select: undefined })",
        "prisma().user.findMany({ select: {} })",
        "prisma().user.findMany({ select: { ...all } })",
        "prisma().user.findMany({ select: { id: true }, ...ask })",
        'prisma().user["findMany"]()',
        "const { findMany } = prisma().user;",
        "db.user.findMany({ select: { id: true } })",
        "prisma().talk.findMany({ select: { user: true } })",
        "prisma().talk.findMany({ select: { user: {} } })",
        "prisma().talk.findMany({ select: { replies: { select: { user: true } } } })",
        "prisma().talk.findMany({ include: { user: true } })",
        "prisma().talk.findMany({ select: { id: true }, include: { user: true } })",
        "prisma().talk.findUnique({ where: { id }, select: { id: true } }).user()",
        "export const one = () => prisma().talk.findFirst({ select: { id: true } });",
        "prisma().user.groupBy({ by })",
        'prisma().user.groupBy({ by: ["phoneNumber"] })',
        'prisma().user.groupBy({ by: ["status"], _max: all })',
        sql('SELECT "phoneNumber" FROM "User"'),
        sql('SELECT id FROM "User"'),
        sql('SELECT to_jsonb(u) FROM "User" u'),
        sql('SELECT u::text FROM "User" u'),
        sql('SELECT ALL * FROM "Talk"'),
        sql('SELECT t.* FROM "Talk" t'),
        sql('SELECT row_to_json(t) FROM "Talk" t'),
        sql("SELECT \\u0022User\\u0022"),
        sql("SELECT query FROM pg_stat_activity"),
        sql('SELECT value FROM "Verification"'),
        sql('SELECT id FROM "Talk", public."Session" s'),
      ],
      allowed: [
        `import { chicagoDayOf } from "../../../lib/clock.ts";
        import { prisma } from "../../../lib/server/db.ts";
        import type { Prisma } from "../../../lib/server/generated/prisma/client.ts";
        // An update to a talk is never made here.
        export const talks = () => prisma().talk.findMany({
          where: { user: { status: "active" } }, orderBy: { at: "desc" },
          select: { id: true, title: true, user: { select: { id: true, name: true } }, _count: { select: { replies: true } } },
        });
        export async function one(id: string) {
          return await prisma().talk.findUnique({ where: { id }, select: { id: true } });
        }
        export const counts = () => Promise.all([
          prisma().talk.count(), prisma().user.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: true }),
        ]);`,
        'prisma().$queryRaw<{ n: number }[]>`SELECT count(*) AS n FROM "Talk" t WHERE t."updatedAt" > ${since}`',
        sql(`SELECT t.id, coalesce(max(r.at), t.at) AS "lastAt" FROM "Talk" t LEFT JOIN "TalkReply" r ON (r."talkId" = t.id)
          WHERE t."gameId" IN (\${a}, \${b}) AND EXISTS (SELECT 1 FROM "TalkReport" p WHERE p."talkId" = t.id) GROUP BY t.id`),
      ],
    });
  });
});

it("hands out the fake checks, AI and refunds only when it is not production", () => {
  const root = "src/lib/server/root.ts";
  const fakes = /\bcreateFake(?:Decisions|Writer|PictureChecker|LinkChecker|Looker)\b/;
  const homes = ["ai-decisions", "ai-writer", "picture-check", "link-check", "looker"].map(
    name => `src/lib/server/${name}.ts`,
  );
  expect(
    files("src")
      .filter(path => fakes.test(code(path)))
      .sort(),
  ).toEqual([...homes, root].sort());
  const file = parse(root);
  const made: string[] = [];
  every(file, node => {
    if (!ts.isIdentifier(node) || !fakes.test(node.text) || ts.isImportSpecifier(node.parent)) return;
    let at: ts.Node = node;
    while (at.parent && !ts.isFunctionDeclaration(at)) at = at.parent;
    const home = ts.isFunctionDeclaration(at) ? at.name?.text : undefined;
    expect(home, node.text + " is on the production side").toBe("previewPorts");
    made.push(node.text);
  });
  // What makes the fakes is asked in one place, where it isn't production.
  const asks: string[] = [];
  every(file, node => {
    if (!ts.isIdentifier(node) || node.text !== "previewPorts" || ts.isFunctionDeclaration(node.parent)) return;
    const call = node.parent,
      choice = call.parent;
    expect(ts.isCallExpression(call) && ts.isConditionalExpression(choice) && choice.whenFalse === call).toBe(true);
    asks.push((choice as ts.ConditionalExpression).condition.getText(file));
  });
  expect(asks).toEqual(["production"]);
  expect(made).toHaveLength(homes.length);
  for (const path of files("src"))
    for (const from of imports(path))
      if (/fake-refunds(?:\.ts)?$/.test(from))
        expect(path, path + " -> " + from).toStartWith("src/features/membership/");
});

describe("the press manifest", () => {
  /** Every press a route file makes: a mutating handler or a form action, under /staff and /api/staff alike. */
  function pressesOf(path: string, source?: string): string[] {
    const address = addressOf(path);
    if (!/^\/(?:api\/)?staff(?:\/|$)/.test(address)) return [];
    const values = exportsOf(path, source);
    if (path.endsWith("/+server.ts"))
      return values
        .filter(({ name }) => /^(?:POST|PUT|PATCH|DELETE|fallback)$/.test(name))
        .map(({ name }) => `${name} ${address}`);
    return values
      .filter(({ name }) => name === "actions")
      .flatMap(({ value }) => {
        const actions = value && ts.isSatisfiesExpression(value) ? value.expression : value;
        const names =
          actions && ts.isObjectLiteralExpression(actions) ? actions.properties.map(({ name }) => name) : [undefined];
        return names.map(name => {
          if (!name || !(ts.isIdentifier(name) || ts.isStringLiteral(name)))
            throw new Error(`${path} must name each form action itself`);
          return `POST ${address}?/${name.text}`;
        });
      });
  }

  it("finds a press wherever it is written, and refuses one it cannot read", () => {
    const post = "export const POST: RequestHandler = () => save();",
      form = "export const actions = { go: save } satisfies Actions;";
    for (const [path, source, press] of [
      ["api/staff/zz/+server.ts", post, "POST /api/staff/zz"],
      ["staff/desk/+server.ts", post, "POST /staff/desk"],
      ["staff/desk/+page.server.ts", form, "POST /staff/desk?/go"],
      ["api/staff/zz/+page.server.ts", form, "POST /api/staff/zz?/go"],
      ["(team)/staff/desk/+server.ts", post, "POST /staff/desk"],
      ["[[lang]]/api/staff/zz/+server.ts", post, "POST /api/staff/zz"],
      ["[x+73]taff/desk/+server.ts", post, "POST /staff/desk"],
      ["staff/+server.ts", 'export { save as PUT } from "./save.ts";', "PUT /staff"],
      ["staff/desk/+server.ts", "export async function fallback() {}", "fallback /staff/desk"],
    ])
      expect(pressesOf("src/routes/" + path, source), path).toEqual([press!]);
    for (const [path, source] of [
      ["staff/desk/+server.ts", "export import POST = save.POST;"],
      ["staff/desk/+server.ts", 'export * from "./save.ts";'],
      ["staff/desk/+server.ts", "export const { POST } = save;"],
      ["staff/desk/+page.server.ts", 'export { actions } from "./save.ts";'],
      ["staff/desk/+page.server.ts", "export const actions = { ...all };"],
      ["staff/desk/+page.server.ts", "export const actions = make();"],
      ["staff/desk/+page.server.ts", "export const actions = { [name]: save };"],
    ])
      expect(() => pressesOf("src/routes/" + path, source), source).toThrow();
    for (const [path, source] of [
      ["staffing/+server.ts", post],
      ["staff/desk/+server.ts", "export const GET = () => read();"],
    ])
      expect(pressesOf("src/routes/" + path, source)).toEqual([]);
  });

  it("has one row for every staff press, and a handler for every row", () => {
    const found = files("src/routes", /^\+(?:server|page\.server)\.ts$/).flatMap(path => pressesOf(path));
    const named = presses.map(({ press }) => press);
    expect(new Set(named).size, "a press has two rows").toBe(named.length);
    for (const { press, lines } of presses) {
      expect(Object.keys(lines).length, press).toBeGreaterThan(0);
      for (const action of Object.keys(lines)) expect(action, press).toMatch(/^[a-z_]+(?:\.[a-z_]+)*$/);
    }
    expect(found.sort()).toEqual(named.sort());
  });
});

describe("the time on a staff page", () => {
  /** Staff read one clock, Chicago's. A page with another names an hour, and sometimes a day, that no other page does. */
  const zones = (source: string) =>
    (source.match(/timeZone: "[^"]+"/g) ?? []).filter(zone => zone !== 'timeZone: "America/Chicago"');

  it("is Chicago's in every room", () => {
    const wrong = files("src/features/staff", /\.(?:svelte|ts)$/).flatMap(path =>
      zones(readFileSync(path, "utf8")).map(zone => path + " has " + zone),
    );
    // The day somebody turned 18 is a day and no moment.
    expect(wrong).toEqual([staff + 'ChildSafetyCase.svelte has timeZone: "UTC"']);
  });
});
