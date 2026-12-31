import { expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path/posix";
import { execFileSync } from "node:child_process";
import { COMMANDS, main } from "../../packages/ruken/cli.js";
import { CHOICES, CONTENT as TOPICS } from "../../packages/ruken/commands/games.js";
import { CONTENT, kinds, languageNames, MADE_WITH, serverAreas } from "../../src/features/games/games.ts";
import { pickMakerWords } from "../../src/lib/words/maker/index.ts";
import { achievements } from "../../packages/ruken/words/achievements.js";
import { slashed } from "../../scripts/paths.ts";
import { gate, ROUTES, type Address } from "../../src/features/creators/gates.ts";
import { PULSE_SINCE } from "../../src/features/play/playing-now.ts";

const directory = "packages/ruken/parity";
type Row = { id: string; command: string; mcp: string | null; built: boolean; actions: string[] };
const rows: Row[] = readdirSync(directory)
  .filter(name => name.endsWith(".json") && name !== "not-carried.json")
  .flatMap(name => JSON.parse(readFileSync(join(directory, name), "utf8")));
const exceptions: { action: string; why: string }[] = JSON.parse(
  readFileSync(join(directory, "not-carried.json"), "utf8"),
);

/** Whether a route of creators is still shut on ruken.io. Its command comes with the change that opens it, and not before. */
const shut = (action: string) => {
  const address = "/" + action.split("#")[0]!;
  return Object.hasOwn(ROUTES, address) && !gate({ auth: { production: true } }, address as Address);
};

/**
 * Presses that are a 404 on ruken.io until the owner's day, each with its gate and that gate's day. Their command comes with the PR that
 * opens the gate, so nobody has a command that can't work yet. From the day on they need one like every other press.
 */
const waiting: { action: string; gate: string; since: string | null }[] = [
  { action: "api/make/[game]/playing-now#PUT", gate: "PULSE_SINCE", since: PULSE_SINCE },
];
/** The presses with no command, each with its gate when that is what has opened. */
const missing = (actions: string[], covered: ReadonlySet<string>, gates = waiting) =>
  actions
    .filter(action => !covered.has(action))
    .flatMap(action => {
      const gate = gates.find(one => one.action === action);
      return !gate ? [action] : gate.since === null ? [] : [action + ", as " + gate.gate + " has a day"];
    });

const asked = "\nWe'll tell you in your Studio inbox when it's checked.";

it("covers every maker endpoint, form action and game state action", async () => {
  const covered = new Set(rows.flatMap(row => row.actions));
  for (const { action, why } of exceptions) {
    expect(why.length).toBeGreaterThan(0);
    covered.add(action);
  }
  const actions: string[] = [];
  for (const folder of ["make", "api/make"]) {
    const root = join("src/routes", folder);
    for (const file of readdirSync(root, { recursive: true, encoding: "utf8" }).map(path => slashed(path))) {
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
  expect(
    missing(
      actions.filter(action => !shut(action)),
      covered,
    ),
  ).toEqual([]);
  expect([...covered].filter(shut)).toEqual([]);
  // The list names only what is there.
  expect(waiting.filter(({ action }) => !actions.includes(action))).toEqual([]);
  for (const row of rows) {
    expect(row.built).toBe(true);
    expect(
      COMMANDS.some(command => command.name === row.command.split(" ")[0]),
      row.command,
    ).toBe(true);
  }
});

it("offers the same answers to pick from as the site", () => {
  const words = pickMakerWords("en");
  expect(CHOICES).toEqual({
    plays: Object.keys(words.studio.controls),
    players: Object.keys(words.questions.playerModes),
    servers: serverAreas,
    alsoTrue: Object.keys(words.studio.good),
    madeWith: MADE_WITH,
    kind: [...kinds.genres, ...kinds.moods],
    languages: Object.keys(languageNames("en")),
  });
  expect(TOPICS).toEqual(
    Object.fromEntries(Object.entries(CONTENT).map(([topic, answers]) => [topic, Object.keys(answers)])),
  );
});

it("wants a command for a press that waited, once its gate has a day", () => {
  const action = "api/make/[game]/new#PUT",
    none = new Set<string>(),
    gate = (since: string | null) => [{ action, gate: "NEW_SINCE", since }];
  expect(missing([action], none, gate(null))).toEqual([]);
  expect(missing([action], none, gate("2027-01-31"))).toEqual([action + ", as NEW_SINCE has a day"]);
  expect(missing([action], new Set([action]), gate("2027-01-31"))).toEqual([]);
  // One that isn't on the list never waits.
  expect(missing([action], none, [])).toEqual([action]);
});

it("offers exactly the parity tools over stdio", () => {
  const reply = execFileSync("node", ["packages/ruken/bin.js", "mcp"], {
    input: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n',
    encoding: "utf8",
  });
  const specs = JSON.parse(reply).result.tools;
  for (const name of ["add_post", "change_post"]) {
    const { inputSchema } = specs.find((tool: { name: string }) => tool.name === name);
    expect(inputSchema.properties.tellFollowers).toEqual({ type: "boolean" });
    expect(inputSchema.required).not.toContain("tellFollowers");
  }
  const answer = specs.find((tool: { name: string }) => tool.name === "answer_help");
  expect(answer.inputSchema.required).toEqual(["game", "thread", "words"]);
  for (const key of answer.inputSchema.required) expect(answer.inputSchema.properties[key]).toEqual({ type: "string" });
  const report = specs.find((tool: { name: string }) => tool.name === "report_message");
  expect(report.inputSchema.required).toEqual(["game", "thread", "message", "reason"]);
  expect(Object.keys(report.inputSchema.properties)).toEqual(["game", "thread", "message", "reason", "note"]);
  const tools = specs.map((tool: { name: string }) => tool.name);
  expect(tools.sort()).toEqual([...new Set(rows.map(row => row.mcp).filter(Boolean))].sort());
  for (const command of ["agree", "throw-away", "page take-down"])
    expect(rows.find(row => row.command === command)?.mcp).toBeNull();
});

it("forwards the optional follower switch from post and post change over CLI and MCP", async () => {
  const requests: object[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      requests.push({ method: request.method, path: new URL(request.url).pathname, body: await request.json() });
      return Response.json({ id: "news" });
    },
  });
  const run = (command: string, input = "") => cli(server.port!, command, input);
  const path = "/api/v1/games/pond/updates";
  const words = { title: "News", body: "Jump" };
  try {
    for (const edit of [false, true]) {
      const command = edit ? "post change pond news" : "post pond";
      const endpoint = edit ? { method: "PATCH", path: path + "/news" } : { method: "POST", path };
      await run(command + " News Jump --tell-followers --picture none");
      expect(requests.shift()).toEqual({ ...endpoint, body: { ...words, tellFollowers: true, pictureKey: null } });
      await run(command + " News Jump --tell-followers off");
      expect(requests.shift()).toEqual({ ...endpoint, body: { ...words, tellFollowers: false } });
      const name = edit ? "change_post" : "add_post";
      for (const tellFollowers of [true, false, undefined, "yes"]) {
        const args = { game: "pond", ...words, ...(edit && { id: "news" }), tellFollowers };
        const output = await run(
          "mcp",
          JSON.stringify({ id: 1, method: "tools/call", params: { name, arguments: args } }) + "\n",
        );
        expect(JSON.parse(output).result.isError).toBe(tellFollowers === "yes");
        if (tellFollowers === "yes") expect(requests).toHaveLength(0);
        else
          expect(requests.shift()).toStrictEqual({
            ...endpoint,
            body: tellFollowers === undefined ? words : { ...words, tellFollowers },
          });
      }
    }
  } finally {
    server.stop(true);
  }
});

async function cli(port: number, command: string, input = "") {
  const child = Bun.spawn(["node", "packages/ruken/bin.js", ...command.split(" ")], {
    env: { PATH: process.env.PATH, RUKEN_URL: "http://localhost:" + port, RUKEN_KEY: "test-key" },
    stdin: new TextEncoder().encode(input),
    stdout: "pipe",
    stderr: "pipe",
  });
  const output = await new Response(child.stdout).text();
  expect(await child.exited, await new Response(child.stderr).text()).toBe(0);
  return output;
}

it("asks for a second look through the CLI and MCP", async () => {
  const requests: object[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      requests.push({ method: request.method, path: new URL(request.url).pathname, body: await request.json() });
      return Response.json({ game: "pond", name: "Pond" });
    },
  });
  const call = async (args: object) =>
    JSON.parse(
      await cli(
        server.port!,
        "mcp",
        JSON.stringify({ id: 1, method: "tools/call", params: { name: "ask_look_again", arguments: args } }) + "\n",
      ),
    ).result;
  try {
    const output = await cli(server.port!, "look-again pond I drew it.");
    expect(output).toBe("We'll look at Pond again. We'll tell you in your Studio inbox.\n");
    const reply = await call({ game: "pond", words: "I drew it." });
    expect([reply.isError, reply.content[0].text]).toEqual([false, output.trim()]);
    const expected = { method: "POST", path: "/api/v1/games/pond/appeal", body: { words: "I drew it." } };
    expect(requests.splice(0)).toEqual([expected, expected]);
    expect((await call({ game: "pond" })).isError).toBe(true);
    expect(requests).toEqual([]);
  } finally {
    server.stop(true);
  }
});

it("lists, reads, answers and reports private questions through the CLI and MCP", async () => {
  const requests: object[] = [];
  const base = "/api/v1/games/pond/help";
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const path = new URL(request.url).pathname;
      const body = request.method === "POST" ? await request.json() : null;
      requests.push({ path, body, method: request.method, keyed: request.headers.has("Idempotency-Key") });
      const row = {
        id: "abc",
        player: "\u001b[31mAva",
        quote: "Lost",
        state: "open",
        topic: "save",
        studio: "Moon",
        messages: [
          { id: "m1", fromMaker: true, words: "Hello" },
          { id: "m2", fromMaker: false, words: null },
        ],
      };
      return body
        ? Response.json({ message: "def" }, { status: 201 })
        : Response.json(path === base ? { threads: [row] } : row);
    },
  });
  try {
    for (const [command, name, args, suffix, text] of [
      ["inbox pond", "list_help", {}, "", "Ava"],
      [
        "inbox read pond abc",
        "read_help",
        { thread: "abc" },
        "/abc",
        "m1 · Moon · Hello\nm2 · Ava · This message was taken down.",
      ],
      [
        "inbox report pond abc m2 --reason spam",
        "report_message",
        { thread: "abc", message: "m2", reason: "spam" },
        "/abc/messages/m2/report",
        "Thanks for telling us.",
      ],
      [
        "inbox report pond abc m2 --reason scam --note Look",
        "report_message",
        { thread: "abc", message: "m2", reason: "scam", note: "Look" },
        "/abc/messages/m2/report",
        "Thanks for telling us.",
      ],
      [
        "inbox answer pond abc --words Hello",
        "answer_help",
        { thread: "abc", words: "Hello" },
        "/abc/messages",
        "Answer sent.",
      ],
    ] as const) {
      const params = { name, arguments: { game: "pond", ...args } };
      const output = await cli(server.port!, command);
      const reply = JSON.parse(
        await cli(server.port!, "mcp", JSON.stringify({ id: 1, method: "tools/call", params }) + "\n"),
      ).result;
      expect(reply.isError).toBe(false);
      expect(output).toContain(text);
      expect(output).not.toContain("\u001b");
      expect(reply.content[0].text).toBe(output.trim());
      const body = Object.fromEntries(Object.entries(args).filter(([name]) => name !== "thread" && name !== "message")),
        keyed = Object.keys(body).length > 0;
      const expected = { path: base + suffix, keyed, body: keyed ? body : null, method: keyed ? "POST" : "GET" };
      expect(requests.splice(0)).toEqual([expected, expected]);
    }
  } finally {
    server.stop(true);
  }
});

/** Calls every tool in one run of the MCP server, which answers them one after another. */
async function tools(port: number, calls: readonly (readonly [name: string, args: object])[]) {
  const output = await cli(
    port,
    "mcp",
    calls
      .map(
        ([name, args], id) =>
          JSON.stringify({ id, method: "tools/call", params: { name, arguments: { game: "pond", ...args } } }) + "\n",
      )
      .join(""),
  );
  return output
    .trimEnd()
    .split("\n")
    .map(line => JSON.parse(line).result);
}

it("reads money and asks about it through the CLI and MCP with the same requests, and nothing there can change it", async () => {
  const requests: string[] = [],
    bodies: unknown[] = [],
    base = "/api/v1/money",
    id = "a".repeat(24),
    late = "c".repeat(24);
  const answers: Record<string, object> = {
    [base]: {
      says: ["Payday is paused. Your money is safe."],
      yours: "Waiting · $82.25",
      studios: [
        {
          name: "\u001b[31mFern",
          made: ["October so far · $62.23"],
          statements: [{ id, says: "September 2026 · final · $66.84" }],
        },
        { name: "Moss", made: [], statements: [] },
      ],
    },
    [base + "/shares"]: {
      asks: ["Moss wants to change shares · You said yes"],
      studios: [{ name: "Fern", people: ["You · 60%", "Mia · 40%"], says: ["Everyone said yes."] }],
    },
    [base + "/statements/" + id]: {
      title: "September 2026 · Fern",
      says: "Final on October 10.",
      made: "What Fern made",
      total: "Fern's money · −$0.05",
      shared: "Shared out",
      below: "It comes off later.",
      mayAsk: true,
      lines: [
        { says: "Extras sold · 1 sale · $4.99", why: null, asked: [] },
        {
          says: "A fix to August 2026 · −$5.04",
          why: "Counted twice",
          asked: ["You asked: Why?\u001b[31m", "Asked · waiting for an answer"],
        },
      ],
      people: [{ says: "You (Fern) · 100% · −$0.05", asked: [] }],
      fake: "$1.00 went back.",
      held: {
        title: "Held money",
        asked: ["You asked: Which plays?\u001b[31m", "Ruken answered · October 15", "Those of October 3."],
      },
    },
    [base + "/statements/" + late]: {
      title: "May 2026 · Fern",
      says: "",
      made: "What Fern made",
      total: "Fern's money · $4.99",
      shared: "Shared out",
      below: null,
      mayAsk: false,
      lines: [{ says: "Extras sold · 1 sale · $4.99", why: null, asked: [] }],
      people: [],
    },
    [base + "/questions"]: { says: "Sent. A person answers in your Studio inbox." },
  };
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      requests.push(request.method + " " + pathname);
      if (request.method !== "GET") bodies.push(await request.json());
      return answers[pathname]
        ? Response.json(answers[pathname])
        : Response.json({ problem: "This isn't here." }, { status: 404 });
    },
  });
  const change = `\nTo change something, go to http://localhost:${server.port}/studio/money.`;
  const cases = [
      [
        "money",
        "show_money",
        {},
        base,
        `Payday is paused. Your money is safe.\nWaiting · $82.25\n\nFern\n  October so far · $62.23\n  Statements\n    September 2026 · final · $66.84 · ${id}\n\nMoss\n  No statements yet\n\n` +
          "To read one, type npx @ruken/cli money statement and the code at the end of its line." +
          change,
      ],
      [
        "money shares",
        "show_shares",
        {},
        base + "/shares",
        "Moss wants to change shares · You said yes\nFern\n  You · 60%\n  Mia · 40%\n  Everyone said yes.\n" + change,
      ],
      [
        "money statement " + id,
        "show_statement",
        { statement: id },
        base + "/statements/" + id,
        "September 2026 · Fern\nFinal on October 10.\n\nWhat Fern made\n  1. Extras sold · 1 sale · $4.99\n  2. A fix to August 2026 · −$5.04\n    Counted twice\n    You asked: Why?\n    Asked · waiting for an answer\n" +
          "  Fern's money · −$0.05\n\nShared out\nIt comes off later.\n  3. You (Fern) · 100% · −$0.05\n$1.00 went back.\n\nHeld money\n  You asked: Which plays?\n  Ruken answered · October 15\n  Those of October 3.\n\nTo ask about a line, type npx @ruken/cli money ask " +
          id +
          ", the line's number and your question.",
      ],
      // Once nobody may ask about it any more, its lines have no numbers.
      [
        "money statement " + late,
        "show_statement",
        { statement: late },
        base + "/statements/" + late,
        "May 2026 · Fern\n\nWhat Fern made\n  Extras sold · 1 sale · $4.99\n  Fern's money · $4.99\n\nShared out",
      ],
      [
        "money ask " + id + " 3 Why so few?",
        "ask_about_money",
        { statement: id, line: 3, words: "Why so few?" },
        base + "/questions",
        "Sent. A person answers in your Studio inbox.",
      ],
    ] as const,
    expected = cases.map(([, , , path]) => (path.endsWith("/questions") ? "POST " : "GET ") + path);
  const call = async (name: string, args: object) =>
    JSON.parse(
      await cli(
        server.port!,
        "mcp",
        JSON.stringify({ id: 1, method: "tools/call", params: { name, arguments: args } }) + "\n",
      ),
    ).result;
  try {
    for (const [command, , , , text] of cases) expect(await cli(server.port!, command)).toBe(text + "\n");
    expect(requests.splice(0)).toEqual(expected);
    for (const [, name, args, , text] of cases)
      expect(await call(name, args)).toEqual({ content: [{ type: "text", text }], isError: false });
    expect(requests.splice(0)).toEqual(expected);
    expect(await call("show_statement", { statement: "b".repeat(24) })).toEqual({
      content: [{ type: "text", text: "This isn't here." }],
      isError: true,
    });
    expect(requests.splice(0)).toHaveLength(1);
    expect(bodies).toEqual(Array(2).fill({ statement: id, line: 3, says: "Why so few?" }));

    // Words after the command that would change something are no command, and nothing is asked of Ruken.
    const err: string[] = [],
      ctx = {
        env: { RUKEN_URL: "http://localhost:" + server.port, RUKEN_KEY: "test-key" },
        fetch,
        out() {},
        err: (line: string) => err.push(line),
      } as never;
    for (const wrong of [
      "money bank",
      "money tax",
      "money ask",
      "money ask " + id,
      "money ask " + id + " 3",
      "money ask " + id + " Why so few?",
      "money ask " + id + " 0 Why?",
      "money shares fern 100",
      "money statement",
      "money statement " + id + " fix",
    ])
      expect(await main(wrong.split(" "), ctx), wrong).toBe(1);
    expect([new Set(err), requests]).toEqual([new Set([COMMANDS.find(({ name }) => name === "money")!.usage]), []]);
  } finally {
    server.stop(true);
  }

  // The routes only read but for the one that asks, and no tool or command changes who gets money or where it goes.
  const root = "src/routes/api/v1/money",
    routes = readdirSync(root, { recursive: true, encoding: "utf8" })
      .map(path => slashed(path))
      .filter(path => path.endsWith("+server.ts"));
  expect(routes).toHaveLength(5);
  expect(routes).toContain("creators/+server.ts");
  for (const route of routes)
    expect(Object.keys(await import("../../" + join(root, route))), route).toEqual([
      route.startsWith("questions/") ? "POST" : "GET",
    ]);
  expect(
    rows.filter(({ command }) => command.split(" ")[0] === "money").map(({ mcp, actions }) => [mcp, actions]),
  ).toEqual([
    ["show_money", []],
    ["show_statement", []],
    ["show_shares", []],
    ["ask_about_money", []],
  ]);
});

it("makes extras and sends them for a check through the CLI and MCP with the same requests", async () => {
  const requests: object[] = [];
  const base = "/api/v1/games/pond/extras",
    one = base + "/frog-island";
  const row = {
    code: "frog-island",
    name: "\u001b[31mFrog",
    kind: "keep",
    says: "Levels",
    priceCents: 299,
    youGetCents: 182,
    picture: null,
    lastDay: null,
    words: "In the store",
    sold: 3,
    change: null,
  };
  const change = {
    ...row,
    name: "Big Frog",
    kind: "pass",
    lastDay: "2027-03-31",
    priceCents: null,
    youGetCents: null,
    words: "Not finished",
  };
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const path = new URL(request.url).pathname,
        { method } = request;
      requests.push({ method, path, body: method === "GET" ? null : await request.json() });
      return Response.json(
        method === "GET" ? { closed: "\u001b[31mYour store is off.", extras: [{ ...row, change }] } : row,
      );
    },
  });
  const code = "frog-island",
    shown =
      "frog-island · Frog · Something to keep · $2.99 · You get about $1.82 · No picture · In the store\n  Levels\n  3 sold";
  try {
    const cases = [
      [
        "extras pond",
        "list_extras",
        {},
        "GET",
        base,
        null,
        "Your store is off.\n" +
          shown +
          "\n  Your change: Big Frog · Season pass until 2027-03-31 · No price yet · No picture · Not finished\n  Levels",
      ],
      [
        "extras add pond Frog --says Levels --price 2.99",
        "add_extra",
        { name: "Frog", says: "Levels", price: "2.99" },
        "POST",
        base,
        { name: "Frog", says: "Levels", priceCents: 299 },
        shown,
      ],
      // Ruken alone says which prices there are, so both send whatever was typed.
      [
        "extras add pond Frog --price $3.00",
        "add_extra",
        { name: "Frog", price: "$3.00" },
        "POST",
        base,
        { name: "Frog", priceCents: 300 },
        shown,
      ],
      [
        "extras add pond Frog --price three",
        "add_extra",
        { name: "Frog", price: "three" },
        "POST",
        base,
        { name: "Frog", priceCents: null },
        shown,
      ],
      [
        "extras change pond frog-island --name Frog --until 2027-03-31",
        "change_extra",
        { code, name: "Frog", until: "2027-03-31" },
        "PATCH",
        one,
        { name: "Frog", kind: "pass", lastDay: "2027-03-31" },
        shown,
      ],
      // The AI tool says a new code apart from the one that says which extra.
      [
        "extras add pond Frog --code pond-frog",
        "add_extra",
        { name: "Frog", code: "pond-frog" },
        "POST",
        base,
        { name: "Frog", code: "pond-frog" },
        shown,
      ],
      [
        "extras change pond frog-island --code pond-frog",
        "change_extra",
        { code, newCode: "pond-frog" },
        "PATCH",
        one,
        { code: "pond-frog" },
        shown,
      ],
      [
        "extras change pond frog-island --until none",
        "change_extra",
        { code, until: "none" },
        "PATCH",
        one,
        { kind: "keep" },
        shown,
      ],
      [
        "extras picture pond frog-island remove",
        "set_extra_picture",
        { code, file: "remove" },
        "PATCH",
        one,
        { picture: null },
        shown,
      ],
      [
        "extras send pond frog-island",
        "send_extra",
        { code },
        "POST",
        one + "/state",
        { action: "send" },
        shown + asked,
      ],
      [
        "extras take-off pond frog-island",
        "take_extra_off",
        { code },
        "POST",
        one + "/state",
        { action: "take-off" },
        shown,
      ],
      [
        "extras put-back pond frog-island",
        "put_extra_back",
        { code },
        "POST",
        one + "/state",
        { action: "put-back" },
        shown,
      ],
      [
        "extras remove pond frog-island",
        "remove_extra",
        { code },
        "DELETE",
        one,
        {},
        "Deleted. What's in the store stays.",
      ],
    ] as const;
    const expected = cases.map(([, , , method, path, body]) => ({ method, path, body }));
    for (const [command, , , , , , text] of cases) expect(await cli(server.port!, command)).toBe(text + "\n");
    expect(requests.splice(0)).toEqual(expected);
    const wrong = [
      ["add_extra", {}],
      ["change_extra", { code }],
      ["send_extra", {}],
    ] as const;
    const replies = await tools(server.port!, [...cases.map(([, name, args]) => [name, args] as const), ...wrong]);
    expect(replies.splice(0, cases.length).map(reply => [reply.isError, reply.content[0].text])).toEqual(
      cases.map(one => [false, one[6]]),
    );
    expect(replies.map(reply => reply.isError)).toEqual(wrong.map(() => true));
    expect(requests).toEqual(expected);
  } finally {
    server.stop(true);
  }
});

it("says that few players have an achievement, and never how many", () => {
  const award = {
    code: "dry-feet",
    name: "Dry feet",
    how: "Touch no water",
    secret: false,
    state: "live",
    words: "Live",
    percent: "few" as const,
    change: null,
  };
  expect(achievements.row(award)).toBe(
    "dry-feet · Dry feet · Not a secret · Live\n  Touch no water\n  Fewer than 10 players have it",
  );
});

it("makes achievements and sends them for a check through the CLI and MCP with the same requests, and asks before it retires one", async () => {
  const requests: object[] = [];
  const base = "/api/v1/games/pond/achievements",
    one = base + "/dry-feet",
    code = "dry-feet";
  const row = {
    code,
    name: "\u001b[31mDry feet",
    how: "Touch no water",
    secret: false,
    state: "live",
    words: "Live",
    percent: 64,
    change: null,
  };
  const change = { name: "Drier feet", how: null, secret: true, words: "Not finished" };
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const path = new URL(request.url).pathname,
        { method } = request;
      requests.push({ method, path, body: method === "GET" ? null : await request.json() });
      return Response.json(method === "GET" ? { achievements: [{ ...row, change }] } : row);
    },
  });
  const shown = "dry-feet · Dry feet · Not a secret · Live\n  Touch no water\n  64% of players have it";
  const drafted = "\n  Your change: Drier feet · Secret · Not finished\n  Doesn't say how to earn it yet";
  try {
    const cases = [
      ["achievements pond", "list_achievements", {}, "GET", base, null, shown + drafted],
      [
        "achievements add pond Feet --how Jump --secret yes",
        "add_achievement",
        { name: "Feet", how: "Jump", secret: true },
        "POST",
        base,
        { name: "Feet", how: "Jump", secret: true },
        shown,
      ],
      [
        "achievements add pond Feet --code dry-feet",
        "add_achievement",
        { name: "Feet", code },
        "POST",
        base,
        { name: "Feet", code },
        shown,
      ],
      [
        "achievements change pond dry-feet --name Feet --code feet --secret no",
        "change_achievement",
        { code, name: "Feet", newCode: "feet", secret: false },
        "PATCH",
        one,
        { name: "Feet", code: "feet", secret: false },
        shown,
      ],
      [
        "achievements send pond dry-feet",
        "send_achievement",
        { code },
        "POST",
        one + "/state",
        { action: "send", shown: { code, name: change.name, how: change.how, secret: change.secret } },
        shown + drafted + "\nNow: Live" + asked,
      ],
      [
        "achievements retire pond dry-feet",
        "retire_achievement",
        { code, confirm: code },
        "POST",
        one + "/state",
        { action: "retire" },
        shown,
      ],
      [
        "achievements remove pond dry-feet",
        "remove_achievement",
        { code },
        "DELETE",
        one,
        {},
        "Deleted. What players can earn stays.",
      ],
    ] as const;
    // Retiring reads first whether it is live, and sending what it says, which goes along.
    const expected = cases.flatMap(([, name, , method, path, body]) => [
      ...(name === "retire_achievement" || name === "send_achievement"
        ? [{ method: "GET", path: base, body: null }]
        : []),
      { method, path, body },
    ]);
    for (const [command, , , , , , text] of cases)
      expect(await cli(server.port!, command, code + "\n")).toBe(text + "\n");
    expect(requests.splice(0)).toEqual(expected);
    const wrong = [
      ["retire_achievement", { code }],
      ["retire_achievement", { code, confirm: "pond" }],
      ["add_achievement", {}],
      ["add_achievement", { name: "Feet", secret: "yes" }],
      ["change_achievement", { code }],
      ["send_achievement", {}],
    ] as const;
    const replies = await tools(server.port!, [...cases.map(([, name, args]) => [name, args] as const), ...wrong]);
    expect(replies.splice(0, cases.length).map(reply => [reply.isError, reply.content[0].text])).toEqual(
      cases.map(one => [false, one[6]]),
    );
    expect(replies.map(reply => reply.isError)).toEqual(wrong.map(() => true));
    expect(requests).toEqual(expected);
  } finally {
    server.stop(true);
  }
});

it("writes a game's languages and sends them for a check through the CLI and MCP with the same requests", async () => {
  const requests: object[] = [],
    base = "/api/v1/games/pond/languages",
    one = base + "/fr";
  const row = {
    code: "fr",
    name: "Fran\u001b[31mçais",
    live: true,
    state: "draft",
    seen: "2026-12-28T01:00:00.000Z",
    translating: false,
    ask: null,
    why: null,
    lines: [
      { from: "Hop.", to: "Saute.", by: "maker", seen: true },
      { from: "Wet", to: "Mouillé", by: "ai", seen: false },
      { from: "Hats", to: null, by: "maker", seen: false },
    ],
  };
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const path = new URL(request.url).pathname,
        { method } = request,
        body = await request.text();
      requests.push({ method, path, body: body ? JSON.parse(body) : null });
      return Response.json(
        method === "GET"
          ? { ai: true, languages: [row] }
          : path.endsWith("/send")
            ? { ...row, state: "waiting", live: false, lines: row.lines.slice(0, 1) }
            : row,
      );
    },
  });
  const shown =
      "fr · Français · Not finished\n  1 line to write, 1 line to look at\n  Players still read the one from before.",
    read = { method: "GET", path: base, body: null };
  const said = "1. Hop.\n   Saute.\n2. Wet\n   Mouillé (our AI wrote it, look at it)\n3. Hats\n   (nothing yet)";
  try {
    const cases = [
      ["languages pond", "list_languages", {}, [read], shown],
      ["languages show pond fr", "show_language", { language: "fr" }, [read], `${shown}\n${said}`],
      [
        "languages add pond fr",
        "add_language",
        { language: "fr" },
        [{ method: "POST", path: base, body: { language: "fr" } }],
        shown,
      ],
      [
        "languages translate pond fr",
        "translate_language",
        { language: "fr" },
        [{ method: "POST", path: one + "/translate", body: {} }],
        shown,
      ],
      [
        "languages say pond fr 3 Chapeaux",
        "write_language_line",
        { language: "fr", line: 3, words: "Chapeaux" },
        [read, { method: "PATCH", path: one, body: { from: "Hats", to: "Chapeaux" } }],
        "Hats\n  Chapeaux\n" + shown,
      ],
      [
        "languages looks-right pond fr 2",
        "approve_language_line",
        { language: "fr", line: 2 },
        [read, { method: "PATCH", path: one, body: { from: "Wet" } }],
        "Wet\n  Mouillé\n" + shown,
      ],
      [
        "languages send pond fr",
        "send_language",
        { language: "fr" },
        [read, { method: "POST", path: one + "/send", body: { seen: row.seen } }],
        `${shown}\n${said}\nNow: Waiting for a check${asked}`,
      ],
      [
        "languages take-off pond fr",
        "take_language_off",
        { language: "fr" },
        [{ method: "POST", path: one + "/take-off", body: {} }],
        shown,
      ],
      [
        "languages remove pond fr",
        "remove_language",
        { language: "fr" },
        [{ method: "DELETE", path: one, body: {} }],
        "Deleted. What players read stays.",
      ],
    ] as const;
    for (const [command, , , wanted, text] of cases) {
      expect(await cli(server.port!, command), command).toBe(text + "\n");
      expect(requests.splice(0), command).toEqual([...wanted]);
    }
    const wrong = [
      ["add_language", {}],
      ["show_language", { language: "de" }],
      ["write_language_line", { language: "fr", line: 4, words: "Non" }],
      ["approve_language_line", { language: "fr", line: 0 }],
    ] as const;
    const replies = await tools(server.port!, [...cases.map(([, name, args]) => [name, args] as const), ...wrong]);
    expect(replies.splice(0, cases.length).map(reply => [reply.isError, reply.content[0].text])).toEqual(
      cases.map(one => [false, one[4]]),
    );
    expect(replies.map(reply => reply.isError)).toEqual(wrong.map(() => true));
    expect(requests.filter(one => (one as { method: string }).method !== "GET")).toEqual(
      cases.flatMap(([, , , wanted]) => wanted.filter(({ method }) => method !== "GET")),
    );
  } finally {
    server.stop(true);
  }
});

it("lists, adds and stops stats and events through the CLI and MCP with the same requests, and asks before it stops one", async () => {
  const requests: object[] = [];
  const base = "/api/v1/games/pond/signals",
    code = "best-time";
  const time = { id: "one", kind: "stat", code, name: "\u001b[31mBest time", lowerIsBetter: true, stopped: false };
  const splash = { id: "two", kind: "event", code, name: "Splash", lowerIsBetter: false, stopped: false },
    old = { ...splash, code: "old", stopped: true };
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const path = new URL(request.url).pathname,
        { method } = request;
      requests.push({ method, path, body: method === "GET" ? null : await request.json() });
      return Response.json(
        method === "GET" ? { signals: [time, splash, old] } : method === "DELETE" ? { ...splash, stopped: true } : time,
      );
    },
  });
  const shown = "best-time · Best time · A best score or time · Lower is better",
    list = { method: "GET", path: base, body: null };
  const post = (body: object) => ({ method: "POST", path: base, body });
  try {
    const cases = [
      [
        "kit pond",
        "list_signals",
        {},
        [list],
        shown + "\nbest-time · Splash · Something that happens\nold · Splash · Something that happens · Stopped",
      ],
      [
        "kit add pond stat Time --better lower --code best-time",
        "add_signal",
        { kind: "stat", name: "Time", better: "lower", code },
        [post({ kind: "stat", name: "Time", lowerIsBetter: true, code })],
        shown,
      ],
      [
        "kit add pond stat Time --better higher",
        "add_signal",
        { kind: "stat", name: "Time", better: "higher" },
        [post({ kind: "stat", name: "Time", lowerIsBetter: false })],
        shown,
      ],
      [
        "kit add pond event Splash",
        "add_signal",
        { kind: "event", name: "Splash" },
        [post({ kind: "event", name: "Splash" })],
        shown,
      ],
      // A stat has the same code, so the address says that it is the event.
      [
        "kit stop pond event best-time",
        "stop_signal",
        { kind: "event", code, confirm: code },
        [list, { method: "DELETE", path: base + "/event/best-time", body: {} }],
        "best-time · Splash · Something that happens · Stopped",
      ],
      // One that is stopped already stays as it is.
      [
        "kit stop pond event old",
        "stop_signal",
        { kind: "event", code: "old", confirm: "old" },
        [list],
        "old · Splash · Something that happens · Stopped",
      ],
    ] as const;
    const expected = cases.flatMap(([, , , asked]) => [...asked]);
    for (const [command, , , , text] of cases) expect(await cli(server.port!, command, code + "\n")).toBe(text + "\n");
    expect(requests.splice(0)).toEqual(expected);
    const wrong = [
      ["stop_signal", { kind: "event", code }],
      ["stop_signal", { kind: "event", code, confirm: "pond" }],
      ["stop_signal", { code, confirm: code }],
      ["add_signal", { name: "Splash" }],
      ["add_signal", { kind: "score", name: "Splash" }],
      ["add_signal", { kind: "event", name: "Splash", better: "lower" }],
    ] as const;
    const replies = await tools(server.port!, [...cases.map(([, name, args]) => [name, args] as const), ...wrong]);
    expect(replies.splice(0, cases.length).map(reply => [reply.isError, reply.content[0].text])).toEqual(
      cases.map(one => [false, one[4]]),
    );
    expect(replies.map(reply => reply.isError)).toEqual(wrong.map(() => true));
    expect(requests).toEqual(expected);
  } finally {
    server.stop(true);
  }
});

it("prints what brought players and how each clip did, and nothing of it where Ruken doesn't count it", async () => {
  const few = "Fewer than 10",
    row = {
      state: "ready",
      peoplePlayed: 24,
      change: { peoplePlayed: 4 },
      retention: { nextDay: 38 },
      daily: [{ day: "2027-01-02", people: few }],
      alike: 30,
    };
  const reviews = { score: 4.6, before: 4.5, fresh: 14, all: 128 };
  const deeper = {
    since: "2027-01-01",
    feed: { shown: 400, watched: 90, played: 12, stayed: few, ofWatched: 13, ofPlayed: null },
    clips: [
      { shape: "upright", n: 1, shown: 300, tapped: 4, best: true },
      { shape: "wide", n: 1, shown: 100, tapped: null, best: false },
      { shape: "wide", n: 2, shown: few, tapped: null, best: false },
    ],
    sources: [
      { key: "maker_page", share: 100 },
      { key: "friend", share: few },
    ],
    devices: [{ key: "tablet", share: 100 }],
    places: [
      { key: "MX", share: 60 },
      { key: "other", share: 40 },
    ],
  };
  const answers: object[] = [
    { ...row, deeper, reviews },
    row,
    { ...row, reviews: { score: null, before: null, fresh: 2, all: 2 } },
    { ...row, reviews: { score: 4.6, before: null, fresh: null, all: 128 } },
    { ...row, reviews: "failed" },
  ];
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => Response.json(answers.shift()) });
  try {
    const before = "Players: 24 (+4%)\nBack next day: 38%\nGames like it: about 30% back next day\n",
      after = "2027-01-02 · Fewer than 10\n";
    expect(await cli(server.port!, "numbers pond")).toBe(
      before +
        `Counted since 2027-01-01:
Clips shown: 400
Clips watched for 3 seconds: 90
Play tapped on a clip: 12
Played 5 minutes from a clip: Fewer than 10
Upright clip 1: shown 300 times, 4% tapped Play (best)
Wide clip 1: shown 100 times, fewer than 10 tapped Play
Wide clip 2: shown fewer than 10 times
Came from: your page 100%
Came from: a friend Fewer than 10
Played on: tablet 100%
Lives in: MX 60%
Lives in: other places 40%
Reviews: 4.6 stars, was 4.5 · 14 new · 128 in all
` +
        after,
    );
    expect(await cli(server.port!, "numbers pond")).toBe(before + after);
    expect(await cli(server.port!, "numbers pond")).toBe(before + "Reviews: 2 new · 2 in all\n" + after);
    expect(await cli(server.port!, "numbers pond")).toBe(before + "Reviews: 4.6 stars · 128 in all\n" + after);
    expect(await cli(server.port!, "numbers pond")).toBe(
      before + "Reviews: they didn't load. Try again in a minute.\n" + after,
    );
  } finally {
    server.stop(true);
  }
});

it("sees studios, a team and invites through the CLI and MCP, and changes them with the same requests", async () => {
  const requests: string[] = [],
    base = "/api/v1/studios",
    fern = { handle: "pixelfern", name: "Pixel Fern", role: "owner", games: 1, now: true, paused: false };
  const studios = {
    studios: [
      { handle: "mia", name: "Mia", role: null, games: 2, now: false, paused: false },
      fern,
      { ...fern, handle: "frogs", name: "Frogs", role: "numbers", now: false, paused: true },
    ],
  };
  const team = {
    studio: "Pixel Fern",
    people: [{ handle: "mia", name: "Mia", role: "owner" }],
    asked: [{ handle: "leo", name: "Leo", role: "numbers" }],
  };
  const answers: Record<string, object> = {
    [base]: studios,
    [base + "/team"]: team,
    [base + "/invites"]: { invites: [{ handle: "moss", studio: "Moss", by: "Jo", role: "numbers" }] },
  };
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      requests.push([request.method, pathname, request.method === "GET" ? "" : await request.text()].join(" ").trim());
      return Response.json(answers[pathname]);
    },
  });
  const list =
    "  me · Mia · Just you · 2 games\n* @pixelfern · Pixel Fern · Owner · 1 game\n  @frogs · Frogs · Can see numbers · paused by Ruken\n* is where you work now. Your games and page commands are about that studio.";
  const people = "The team of Pixel Fern\n@mia · Mia · Owner\nWaiting for a yes\n@leo · Leo · Can see numbers",
    asked = "@moss · Jo asked you to join Moss · Can see numbers";
  const cases = [
    ["studios", "list_studios", {}, `GET ${base}`, list],
    ["studios use me", "use_studio", { studio: "me" }, `PUT ${base} {"studio":"me"}`, list],
    ["team", "list_team", {}, `GET ${base}/team`, people],
    ["team invite leo", "invite_to_team", { handle: "leo" }, `POST ${base}/team {"do":"invite","who":"leo"}`, people],
    [
      "team invite leo edit",
      "invite_to_team",
      { handle: "leo", role: "edit" },
      `POST ${base}/team {"do":"invite","who":"leo","role":"edit"}`,
      people,
    ],
    [
      "team take-back leo",
      "take_back_team_invite",
      { handle: "leo" },
      `POST ${base}/team {"do":"take-back","who":"leo"}`,
      people,
    ],
    ["team remove leo", "remove_from_team", { handle: "leo" }, `POST ${base}/team {"do":"remove","who":"leo"}`, people],
    ["invites", "list_studio_invites", {}, `GET ${base}/invites`, asked],
    ["invites yes moss", "join_studio", { studio: "moss" }, `POST ${base}/invites {"studio":"moss","yes":true}`, asked],
    [
      "invites no moss",
      "decline_studio_invite",
      { studio: "moss" },
      `POST ${base}/invites {"studio":"moss","yes":false}`,
      asked,
    ],
  ] as const;
  try {
    for (const [command, name, args, request, text] of cases) {
      expect(await cli(server.port!, command)).toBe(text + "\n");
      const reply = JSON.parse(
        await cli(
          server.port!,
          "mcp",
          JSON.stringify({ id: 1, method: "tools/call", params: { name, arguments: args } }) + "\n",
        ),
      ).result;
      expect(reply).toEqual({ content: [{ type: "text", text }], isError: false });
      expect(requests.splice(0), command).toEqual([request, request]);
    }
  } finally {
    server.stop(true);
  }
});

it("shows a game's history and a helper's keys through the CLI and MCP, undoes a change, and makes a key only by hand", async () => {
  const requests: string[] = [],
    keys = "/api/v1/keys",
    past = "/api/v1/history";
  const changes = [
    { id: 7, title: "Leo changed Moss Run's About", line: "Checked by Ruken · 2 hours ago", undo: true },
    { id: null, title: "Leo joined the team", line: "Can edit · 3 days ago", undo: false },
  ];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const { pathname, search } = new URL(request.url),
        body = request.method === "GET" ? "" : await request.text();
      requests.push([request.method, pathname + search, body].join(" ").trim());
      if (body)
        return Response.json(body.includes('"make"') ? { key: "rk_new", said: "Key made." } : { said: "Done." });
      return Response.json(
        pathname === keys
          ? { keys: [{ name: "Build", role: "Can edit", used: "used 1 minute ago" }], none: "No keys yet." }
          : { changes, more: search ? null : 7, none: "No changes yet." },
      );
    },
  });
  const list =
    "#7 Leo changed Moss Run's About\n    Checked by Ruken · 2 hours ago\nLeo joined the team\n    Can edit · 3 days ago\nUndo one with npx @ruken/cli history undo and its number.";
  try {
    for (const [command, name, args, request, text] of [
      ["keys", "list_keys", {}, `GET ${keys}`, "Build · Can edit · used 1 minute ago"],
      ["keys remove Build", "remove_key", { name: "Build" }, `POST ${keys} {"do":"remove","name":"Build"}`, "Done."],
      ["history", "list_history", {}, `GET ${past}`, list + "\nSee older ones with npx @ruken/cli history --before 7"],
      [
        "history moss-run --before 7",
        "list_history",
        { game: "moss-run", before: "7" },
        `GET ${past}?game=moss-run&before=7`,
        list,
      ],
      ["history undo #7", "undo_change", { change: "7" }, `POST ${past} {"undo":7}`, "Done."],
    ] as const) {
      expect(await cli(server.port!, command)).toBe(text + "\n");
      const reply = JSON.parse(
        await cli(
          server.port!,
          "mcp",
          JSON.stringify({ id: 1, method: "tools/call", params: { name, arguments: args } }) + "\n",
        ),
      ).result;
      expect(reply, name).toEqual({ content: [{ type: "text", text }], isError: false });
      expect(requests.splice(0), command).toEqual([request, request]);
    }
    expect(await cli(server.port!, "keys make Build --role edit")).toBe("rk_new\nKey made.\n");
    expect(requests.splice(0)).toEqual([`POST ${keys} {"do":"make","name":"Build","role":"edit"}`]);
    for (const wrong of ["keys make", "keys lend Build", "history undo", "history undo soon"])
      await expect(cli(server.port!, wrong), wrong).rejects.toThrow("npx @ruken/cli");
    expect(requests).toEqual([]);
  } finally {
    server.stop(true);
  }
});

it("reads what needs an Owner's OK through the CLI and MCP, and says yes only to what it just showed", async () => {
  const requests: string[] = [],
    path = "/api/v1/studios/changes",
    seen = "2026-12-28T01:00:00.000Z",
    none = "Nothing in this studio needs an Owner's OK.";
  const detail = {
    title: "Leo changed Moss Run's page",
    seen,
    lines: [
      { label: "What it's about", before: "Moss.", after: "Windy moss." },
      { label: "Pictures", before: null, after: "2 new pictures" },
    ],
  };
  let changes: object[] = [
    { title: detail.title, game: "moss-run", achievement: null, back: null },
    { title: 'Leo wrote "Dry feet" for Moss Run', game: "moss-run", achievement: "dry-feet", back: null },
    { title: "Leo wrote Français for Moss Run", game: "moss-run", achievement: null, language: "fr", back: null },
    { title: 'Mia sent back "Fog"', game: "moss-run", achievement: "fog", back: "Which fog?" },
  ];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const { pathname, search } = new URL(request.url),
        body = request.method === "GET" ? "" : await request.text();
      requests.push([request.method, pathname + search, body].join(" ").trim());
      return Response.json(
        body
          ? { said: body.includes("send-back") ? "Sent back." : "Sent Moss Run for a check." }
          : search
            ? detail
            : { changes, none },
      );
    },
  });
  const run = "npx @ruken/cli",
    shown = `${detail.title}\n  What it's about\n    before: Moss.\n    now:    Windy moss.\n  Pictures: 2 new pictures`;
  const cases = [
    [
      "changes",
      "list_changes",
      {},
      [`GET ${path}`],
      `${detail.title} · see it with ${run} changes moss-run\nLeo wrote "Dry feet" for Moss Run · see it with ${run} achievements moss-run, then send it with ${run} achievements send moss-run dry-feet\nLeo wrote Français for Moss Run · read it with ${run} languages show moss-run fr, then send it with ${run} languages send moss-run fr\nMia sent back "Fog" · Which fog?`,
    ],
    [
      "changes moss-run",
      "list_changes",
      { game: "moss-run" },
      [`GET ${path}?game=moss-run`],
      `${shown}\nSay yes with ${run} changes ok moss-run, or ${run} changes send-back moss-run "what to change".`,
    ],
    [
      "changes ok moss-run",
      "ok_change",
      { game: "moss-run" },
      [`GET ${path}?game=moss-run`, `POST ${path} {"do":"ok","game":"moss-run","seen":"${seen}"}`],
      `${shown}\nSent Moss Run for a check.`,
    ],
    [
      "changes send-back moss-run Why?",
      "send_change_back",
      { game: "moss-run", words: "Why?" },
      [`POST ${path} {"do":"send-back","game":"moss-run","words":"Why?"}`],
      "Sent back.",
    ],
    [
      "changes send-back moss-run Why? --achievement dry-feet",
      "send_change_back",
      { game: "moss-run", words: "Why?", achievement: "dry-feet" },
      [`POST ${path} {"do":"send-back","game":"moss-run","words":"Why?","achievement":"dry-feet"}`],
      "Sent back.",
    ],
    [
      "changes send-back moss-run Why? --language fr",
      "send_change_back",
      { game: "moss-run", words: "Why?", language: "fr" },
      [`POST ${path} {"do":"send-back","game":"moss-run","words":"Why?","language":"fr"}`],
      "Sent back.",
    ],
  ] as const;
  try {
    for (const [command, name, args, asked, text] of cases) {
      expect(await cli(server.port!, command)).toBe(text + "\n");
      const reply = JSON.parse(
        await cli(
          server.port!,
          "mcp",
          JSON.stringify({ id: 1, method: "tools/call", params: { name, arguments: args } }) + "\n",
        ),
      ).result;
      expect(reply).toEqual({ content: [{ type: "text", text }], isError: false });
      expect(requests.splice(0), command).toEqual([...asked, ...asked]);
    }
    changes = [];
    expect(await cli(server.port!, "changes")).toBe(none + "\n");
  } finally {
    server.stop(true);
  }
});

it("asks an Owner whose game it is before their first yes, and sends only a typed yes", async () => {
  const sent: object[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      if (request.method === "GET") return Response.json({ title: "Leo changed Moss Run", seen: null, lines: [] });
      const body = (await request.json()) as { mine?: boolean };
      sent.push(body);
      return body.mine
        ? Response.json({ said: "Sent Moss Run for a check." })
        : Response.json({ problem: "Say it's yours.", mine: { ask: "Did you make this?" } }, { status: 400 });
    },
  });
  const ok = { do: "ok", game: "moss-run", seen: null };
  try {
    expect(await cli(server.port!, "changes ok moss-run", "yes\n")).toContain("Sent Moss Run for a check.");
    expect(sent.splice(0)).toEqual([ok, { ...ok, mine: true }]);
    // A helper has nobody to ask, so nothing goes.
    const reply = JSON.parse(
      await cli(
        server.port!,
        "mcp",
        JSON.stringify({
          id: 1,
          method: "tools/call",
          params: { name: "ok_change", arguments: { game: "moss-run" } },
        }) + "\n",
      ),
    ).result;
    expect(reply).toMatchObject({
      content: [{ text: expect.stringContaining("Only you can say yes, in a terminal") }],
      isError: true,
    });
    expect(sent).toEqual([ok]);
  } finally {
    server.stop(true);
  }
});

it("sees what Ruken emails about and turns one off through the CLI and MCP, with the same requests", async () => {
  const requests: string[] = [],
    path = "/api/v1/notices",
    rows = [
      { kind: "help", title: "A player needs help", on: true },
      { kind: "talks", title: "New talks", on: false },
    ];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      requests.push(
        [request.method, new URL(request.url).pathname, request.method === "GET" ? "" : await request.text()]
          .join(" ")
          .trim(),
      );
      return Response.json({ email: "mi•••@example.com", notices: rows });
    },
  });
  const list =
    "What we email to mi•••@example.com. It all stays in your Studio too.\nhelp · A player needs help · on\ntalks · New talks · off";
  const cases = [
    ["notices", "list_notices", {}, `GET ${path}`],
    ["notices set talks off", "set_notice", { kind: "talks", on: false }, `PUT ${path} {"kind":"talks","on":false}`],
    ["notices set help on", "set_notice", { kind: "help", on: true }, `PUT ${path} {"kind":"help","on":true}`],
  ] as const;
  try {
    for (const [command, name, args, request] of cases) {
      expect(await cli(server.port!, command)).toBe(list + "\n");
      const reply = JSON.parse(
        await cli(
          server.port!,
          "mcp",
          JSON.stringify({ id: 1, method: "tools/call", params: { name, arguments: args } }) + "\n",
        ),
      ).result;
      expect(reply).toEqual({ content: [{ type: "text", text: list }], isError: false });
      expect(requests.splice(0), command).toEqual([request, request]);
    }
  } finally {
    server.stop(true);
  }
});
