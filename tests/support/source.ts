// How the architecture rules read the source: which files there are, what each one loads, and what a route exports.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path/posix";
import ts from "typescript";

export function files(dir: string, extensions = /\.(ts|svelte)$/): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (path === "src/lib/server/generated") return [];
    return statSync(path).isDirectory() ? files(path, extensions) : extensions.test(name) ? [path] : [];
  });
}

export const parse = (path: string, source = readFileSync(path, "utf8")) =>
  ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);

/** What an `import()` that names no file is read as: it matches no file, so a rule can refuse it. */
export const UNREADABLE = "a path worked out at run time";

/** Everything a script loads, as the compiler reads it: a comment or a template inside `import()` hides nothing. */
function loads(path: string, source: string): string[] {
  const found: string[] = [];
  const add = (node: ts.Node | undefined) => found.push(node && ts.isStringLiteralLike(node) ? node.text : UNREADABLE);
  (function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node)) add(node.moduleSpecifier);
    else if (ts.isExportDeclaration(node) && node.moduleSpecifier) add(node.moduleSpecifier);
    else if (ts.isExternalModuleReference(node)) add(node.expression);
    else if (ts.isImportTypeNode(node)) add(ts.isLiteralTypeNode(node.argument) ? node.argument.literal : undefined);
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node.arguments[0]);
    ts.forEachChild(node, visit);
  })(parse(path, source));
  return found;
}

const known = new Map<string, string[]>();

/** What a file loads. Several rules ask it of all of src/, so each file on disk is read once. */
export function imports(path: string, source?: string): string[] {
  if (source !== undefined) return importsIn(path, source);
  if (!known.has(path)) known.set(path, importsIn(path, readFileSync(path, "utf8")));
  return known.get(path)!;
}

function importsIn(path: string, source: string): string[] {
  if (!path.endsWith(".svelte")) return loads(path, source);
  const scripts = [...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].flatMap(([, script]) =>
    loads(path, script!),
  );
  // The markup can import too, in an {#await}.
  const written = source.matchAll(
    /import\s*["']([^"']+)["']|(?:import|export)[^"']*?from\s+["']([^"']+)["']|import\s*\(\s*(?:["'`]([^"'`]+)["'`])?/g,
  );
  return [...new Set([...scripts, ...[...written].map(m => m[1] ?? m[2] ?? m[3] ?? UNREADABLE)])];
}

/** Where an import lands, as a path from the repo root: relative imports and SvelteKit's $lib alias. */
export function target(path: string, from: string): string | undefined {
  if (from.startsWith(".")) return join(path, "..", from);
  if (from === "$lib" || from.startsWith("$lib/")) return join("src/lib", from.slice("$lib".length));
  return undefined;
}

/** What a file needs before it can start: every import and re-export but those of types alone. An `import()` comes later, so it isn't one. */
export function startsWith(path: string, source = readFileSync(path, "utf8")): string[] {
  const scripts = path.endsWith(".svelte")
    ? [...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(([, script]) => script!)
    : [source];
  return scripts.flatMap(script =>
    parse(path, script).statements.flatMap(one => {
      const from =
        ts.isImportDeclaration(one) && !one.importClause?.isTypeOnly
          ? one.moduleSpecifier
          : ts.isExportDeclaration(one) && !one.isTypeOnly
            ? one.moduleSpecifier
            : undefined;
      const lands = from && ts.isStringLiteral(from) ? target(path, from.text) : undefined;
      return lands ? [lands] : [];
    }),
  );
}

/** The groups of files that need each other before any of them can start, each in order. `needs` says what a file starts with. */
export function circles(needs: ReadonlyMap<string, readonly string[]>): string[][] {
  // Tarjan's: a file whose lowest reach is itself closes a group.
  const place = new Map<string, number>(),
    lowest = new Map<string, number>(),
    open: string[] = [],
    found: string[][] = [];
  function visit(file: string) {
    place.set(file, place.size);
    lowest.set(file, place.get(file)!);
    open.push(file);
    for (const next of needs.get(file)!) {
      if (!needs.has(next)) continue;
      if (!place.has(next)) visit(next);
      if (open.includes(next)) lowest.set(file, Math.min(lowest.get(file)!, lowest.get(next)!));
    }
    if (lowest.get(file) !== place.get(file)) return;
    const group = open.splice(open.indexOf(file));
    if (group.length > 1 || needs.get(file)!.includes(file)) found.push(group.sort());
  }
  for (const file of needs.keys()) if (!place.has(file)) visit(file);
  return found;
}

/** A TypeScript file with its comments left out, so a rule about code does not catch a word of prose. */
export function code(path: string, source = readFileSync(path, "utf8")): string {
  return path.endsWith(".ts") ? ts.createPrinter({ removeComments: true }).printFile(parse(path, source)) : source;
}

/**
 * The address a route file answers. A (group) folder is never in it, an [[optional]] one can be left out, and [x+73] and
 * [u+0073] are other ways to write a letter.
 */
export function addressOf(path: string): string {
  return path
    .slice("src/routes".length, path.lastIndexOf("/"))
    .replace(/\/(?:\([^)]*\)|\[\[[^\]]*\]\])/g, "")
    .replace(/\[[xu]\+([0-9a-f-]+)\]/gi, (_, hex: string) =>
      String.fromCharCode(...hex.split("-").map(unit => parseInt(unit, 16))),
    );
}

/** The checks in src/lib/server/from-here.ts that a handler can stand behind. */
const DOORS = /^(?:fromHere|notFromElsewhere|signedIn)(?:Privately)?$/;

/** The door a handler written here stands behind, and the handler: only the door itself, by its own name, counts. */
function behindDoor(path: string, file: ts.SourceFile, value: ts.Node | undefined): { door?: string; value?: ts.Node } {
  if (!value || !ts.isCallExpression(value) || !ts.isIdentifier(value.expression)) return { value };
  const door = value.expression.text,
    [handler] = value.arguments;
  const ours =
    DOORS.test(door) &&
    file.statements.some(
      one =>
        ts.isImportDeclaration(one) &&
        ts.isStringLiteral(one.moduleSpecifier) &&
        target(path, one.moduleSpecifier.text) === "src/lib/server/from-here.ts" &&
        one.importClause?.namedBindings &&
        ts.isNamedImports(one.importClause.namedBindings) &&
        one.importClause.namedBindings.elements.some(({ name, propertyName }) => name.text === door && !propertyName),
    );
  const written = handler && (ts.isArrowFunction(handler) || ts.isFunctionExpression(handler));
  return ours && written && value.arguments.length === 1 ? { door, value: handler } : { value };
}

/** Something a route file exports: its name, the handler or value written here, and the door a handler stands behind. */
export type Exported = { name: string; value?: ts.Node; door?: string };

/**
 * Every value a route file exports. `value` is what it is written as here: nothing when the file only passes it on.
 * A form this cannot read is an error, so no handler can slip past a rule in it.
 */
export function exportsOf(path: string, source?: string): Exported[] {
  const file = parse(path, source);
  return file.statements.flatMap((statement): Exported[] => {
    const unread = () =>
      new Error(
        `${path} exports this in a form the rules cannot read. Write each as \`export const\`: ` +
          statement.getText(file).slice(0, 80),
      );
    if (ts.isExportDeclaration(statement)) {
      if (statement.isTypeOnly) return [];
      if (!statement.exportClause || !ts.isNamedExports(statement.exportClause)) throw unread();
      return statement.exportClause.elements.filter(e => !e.isTypeOnly).map(e => ({ name: e.name.text }));
    }
    if (ts.isExportAssignment(statement)) throw unread();
    if (
      !ts.canHaveModifiers(statement) ||
      !ts.getModifiers(statement)?.some(m => m.kind === ts.SyntaxKind.ExportKeyword) ||
      ts.isTypeAliasDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement)
    )
      return [];
    if (ts.isFunctionDeclaration(statement) && statement.name) return [{ name: statement.name.text, value: statement }];
    // A `let` can be given another value further down, so what it is written as here says nothing.
    if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) throw unread();
    return statement.declarationList.declarations.map(({ name, initializer }) => {
      if (!ts.isIdentifier(name)) throw unread();
      return { name: name.text, ...behindDoor(path, file, initializer) };
    });
  });
}
