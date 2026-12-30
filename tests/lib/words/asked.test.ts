import { afterAll, expect, it } from "bun:test";
import ts from "typescript";
import { readFileSync } from "node:fs";
import { GameError } from "../../../src/features/games/fields.ts";
import { ownGameOr404 } from "../../../src/features/games/own-game.ts";
import { dayWords } from "../../../src/features/checks/seats.ts";
import { answering } from "../../../src/lib/server/answering.ts";
import { addWords, languageOf } from "../../../src/lib/words/languages.ts";
import { languages } from "../../../src/lib/words/index.ts";
import { asked, onPage } from "../../../src/lib/words/asked.ts";
import { words as maker } from "../../../src/lib/words/maker/en.ts";
import { files } from "../../support/source.ts";

const worded = (language: string) => ({ ...maker, questions: { ...maker.questions, missing: language + " missing" } });
addWords({ "./maker/zz.ts": worded("zz"), "./maker/yy.ts": worded("yy") });
afterAll(() => {
  for (const language of ["zz", "yy"]) languages.delete(language);
});

const refused = () =>
  ownGameOr404(
    {
      gameForMaker: async () => {
        await Bun.sleep(1);
        return null;
      },
    },
    "moon-golf",
    "mia",
  ).then(
    () => "",
    (error: GameError) => error.message,
  );

it("answers each request in its own language, however many run at once, and in English where nobody asked", async () => {
  expect(
    await Promise.all([
      answering({ language: "zz" }, refused),
      answering({ language: "yy" }, refused),
      refused(),
      answering({ language: "en" }, refused),
    ]),
  ).toEqual(["zz missing", "yy missing", maker.questions.missing, maker.questions.missing]);
});

it("follows a language that is only known on the way", () => {
  const to = { language: "en" };
  answering(to, () => {
    to.language = "zz";
    expect(asked()).toBe("zz");
  });
  expect(asked()).toBe("en");
});

it("goes by a page's own language in a browser, but English in a staff room", () => {
  expect(["/staff", "/staff/ai", "/staffing", "/make"].map(path => onPage(path, "fr"))).toEqual([
    "en",
    "en",
    "fr",
    "fr",
  ]);
});

it("writes a decision day as the language does", () => {
  expect(dayWords("2026-11-27")).toBe("Friday, November 27");
  expect(answering({ language: "fr" }, () => dayWords("2026-11-27"))).toBe("vendredi 27 novembre");
});

/** Every place that picks English on purpose, and how often: what is kept for others to read, what only staff or a program reads, and names our AI knows things by. */
const ENGLISH = {
  "src/features/accounts/computer-keys.ts": 1,
  "src/features/checks/decision-day.ts": 1,
  "src/features/checks/listings.ts": 2,
  "src/features/checks/repository.ts": 1,
  "src/features/checks/review.ts": 1,
  "src/features/checks/review-order.ts": 1,
  "src/features/gamefiles/files-check.ts": 1,
  "src/features/games/editions.ts": 1,
  "src/features/games/pictures.ts": 1,
  "src/features/games/reports.ts": 1,
  "src/features/games/service.ts": 1,
  "src/features/helpchat/pages.ts": 3,
  "src/features/profiles/store/labels.ts": 1,
  "src/features/record/repository.ts": 1,
};

it("has no answer fixed to English outside the rooms that are in English", () => {
  const fixed = files("src")
    .filter(
      path => !/^src\/(stories|lib\/words|features\/staff|routes\/(api\/v1|jobs|staff|.*api\/staff))\//.test(path),
    )
    .map(
      path =>
        [
          path,
          readFileSync(path, "utf8")
            .replace(/(?<!:)\/\/.*|\/\*[^]*?\*\//g, "")
            .match(/pick\w*Words\((?:"en")?\)/g)?.length ?? 0,
        ] as const,
    )
    .filter(([, times]) => times);
  expect(Object.fromEntries(fixed)).toEqual(ENGLISH);
  expect(languageOf("zz.ts")?.language).toBe("zz");
});

/** What takes a word out as a file loads: anything outside a function that reads the words, or picks them for whoever asks. */
function taken(source: string) {
  const file = ts.createSourceFile("a.ts", source, ts.ScriptTarget.Latest, true),
    values = file.statements
      .filter(ts.isVariableStatement)
      .flatMap(({ declarationList }) => [...declarationList.declarations]),
    isCall = (node: ts.Node | undefined, name: RegExp): node is ts.CallExpression =>
      !!node && ts.isCallExpression(node) && name.test(node.expression.getText()),
    /** The value itself, without what TypeScript says about it. */
    bare = (node: ts.Node | undefined): ts.Node | undefined =>
      node &&
      (ts.isAsExpression(node) ||
        ts.isSatisfiesExpression(node) ||
        ts.isNonNullExpression(node) ||
        ts.isParenthesizedExpression(node))
        ? bare(node.expression)
        : node,
    isWords = (one: ts.VariableDeclaration) => isCall(bare(one.initializer), /(?:^|\.)inAsked$/),
    names = new Set(values.filter(isWords).map(one => one.name.getText()));
  const early = (node: ts.Node): boolean => {
    // Words are only the whole value of a name. Anything more reads them at once.
    if (isCall(node, /(?:^|\.)inAsked$/)) return true;
    // A function that is called where it is written runs at once.
    const called = ts.isCallExpression(node) ? bare(node.expression) : undefined;
    if (called && (ts.isArrowFunction(called) || ts.isFunctionExpression(called)))
      return !!ts.forEachChild(called, early) || (node as ts.CallExpression).arguments.some(early);
    if (ts.isFunctionLike(node) || ts.isTypeNode(node)) return false;
    if (isCall(node, /(?:^|\.)pick\w*Words$/) && isCall(node.arguments[0], /(?:^|\.)asked$/)) return true;
    if (ts.isPropertyAccessExpression(node)) return early(node.expression);
    // A plain name of a property reads nothing. A worked out one does.
    if (ts.isPropertyAssignment(node))
      return (ts.isComputedPropertyName(node.name) && early(node.name)) || early(node.initializer);
    return (ts.isIdentifier(node) && names.has(node.text)) || !!ts.forEachChild(node, early);
  };
  /** What a pattern falls back on, such as `{ a = w.b }`. */
  const fallsBack = (node: ts.Node): boolean =>
    ts.isBindingElement(node)
      ? (!!node.initializer && early(node.initializer)) ||
        (!!node.propertyName && ts.isComputedPropertyName(node.propertyName) && early(node.propertyName)) ||
        fallsBack(node.name)
      : !ts.isIdentifier(node) && !!ts.forEachChild(node, fallsBack);
  const atOnce = values.filter(
    one => fallsBack(one.name) || (!!one.initializer && !isWords(one) && early(one.initializer)),
  );
  return [...atOnce, ...file.statements.filter(ts.isExpressionStatement).filter(early)].map(one => one.getText());
}
/** Words that are taken apart where they are made, which reads them at once. */
const TAKEN_APART = /\{[^{}]*\}\s*=\s*inAsked\(/;

it("takes no word out before anyone asks, which would keep it in English for everybody", () => {
  const w = "const w = inAsked(pick);\n";
  for (const bad of [
    "const a = w.b;",
    "const A = [w.b, w.c];",
    "const { b } = w;",
    "const a = use(w);",
    "export const A = {\n  a: w.b,\n};",
    "const w2 = pickMakerWords(asked());",
    "const A = mk.pickMakerWords(asked());",
    "const v = inAsked(pick) as any;\nconst A = v.b;",
    "const { a = w.b } = {};",
    "const { [w.b]: a } = {};",
    "const A = { [w.b.c]: 1 };",
    "const A = { w };",
    "const a = inAsked(pick).b;",
    "const v = inAsked(pick) ?? other;",
    "let v;\nv = inAsked(pick);",
    "const a = (() => w.b)();",
    "const a = (function () {\n  return w.b;\n})();",
    // The same, as Prettier lays out long ones.
    "const other = 1,\n  a = w.b;",
    "const a =\n  w.b;",
    "const A = [\n  {\n    a: w.b,\n  },\n];",
    "const a = use(\n  1,\n  w,\n);",
  ])
    expect(taken(w + bad), bad).toHaveLength(1);
  for (const good of [
    "const a = () => w.b;",
    "const A = {\n  a: () => w.b,\n};",
    "function a() {\n  const b = w.c;\n}",
    "const other = 1,\n  a = () =>\n    w.b;",
    "const a = b.w;",
    "const A = { w: 1 };",
    "const { w: a } = b;",
    "const v = inAsked(pick) as any;",
    "const a = (() => 1)();",
  ])
    expect(taken(w + good), good).toEqual([]);
  expect("const { a, b } = inAsked(pick);").toMatch(TAKEN_APART);
  expect("const {\n  a,\n  b,\n} = inAsked(pick);").toMatch(TAKEN_APART);
  for (const path of files("src", /\.ts$/)) {
    const source = readFileSync(path, "utf8");
    // Only the names of the parts, which are the same in every language.
    expect(
      taken(source).filter(line => !line.includes("= Object.keys(words.parts)")),
      path,
    ).toEqual([]);
    expect(source, path).not.toMatch(TAKEN_APART);
  }
});
