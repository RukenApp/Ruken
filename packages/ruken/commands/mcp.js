import achievements from "../parity/achievements.json" with { type: "json" };
import languages from "../parity/languages.json" with { type: "json" };
import extras from "../parity/extras.json" with { type: "json" };
import inbox from "../parity/inbox.json" with { type: "json" };
import kit from "../parity/kit.json" with { type: "json" };
import keys from "../parity/keys.json" with { type: "json" };
import studios from "../parity/studios.json" with { type: "json" };
import notices from "../parity/notices.json" with { type: "json" };
import talks from "../parity/talks.json" with { type: "json" };
import reviews from "../parity/reviews.json" with { type: "json" };
import { createInterface } from "node:readline";
import { readKey } from "../lib/settings.js";
import { mcp as words } from "../words/mcp.js";
import account from "../parity/account.json" with { type: "json" };
import games from "../parity/games.json" with { type: "json" };
import picks from "../parity/picks.json" with { type: "json" };
import github from "../parity/github.json" with { type: "json" };
import page from "../parity/page.json" with { type: "json" };
import media from "../parity/media.json" with { type: "json" };
import look from "../parity/look.json" with { type: "json" };
import playtest from "../parity/playtest.json" with { type: "json" };
import money from "../parity/money.json" with { type: "json" };
import numbers from "../parity/numbers.json" with { type: "json" };

// Arguments are positional unless marked as a flag. Never accept a command line from a client.
/** @typedef {import("../lib/types.js").Ctx} Ctx */
/** @typedef {(argv: string[], ctx: Ctx) => Promise<number>} Main */
/** @typedef {{name?:string, arguments?:Record<string,unknown>}} Params */
/** @type {Record<string, string>} */
const inputs = {
  extras: "game",
  "extras add": "game name --code --says --price --until",
  "extras change": "game code --name --newCode --says --price --until",
  "extras picture": "game code file",
  "extras send": "game code",
  "extras take-off": "game code",
  "extras put-back": "game code",
  "extras remove": "game code",
  achievements: "game",
  "achievements add": "game name --code --how --secret",
  "achievements change": "game code --name --newCode --how --secret",
  "achievements send": "game code",
  "achievements retire": "game code confirm",
  "achievements remove": "game code",
  languages: "game",
  "languages show": "game language",
  "languages add": "game language",
  "languages translate": "game language",
  "languages say": "game language line words",
  "languages looks-right": "game language line",
  "languages send": "game language",
  "languages take-off": "game language",
  "languages remove": "game language",
  kit: "game",
  "kit add": "game kind name --better --code",
  "kit stop": "game kind code confirm",
  inbox: "game",
  "inbox read": "game thread",
  "inbox answer": "game thread --words",
  "inbox report": "game thread message --reason --note",
  reviews: "game",
  "reviews answer": "game review words",
  "reviews report": "game review reason --note",
  talks: "game",
  "talks start": "game title --body",
  "talks pin": "game talk on?",
  "talks close": "game talk on?",
  "talks report": "game talk reason --note",
  studios: "",
  "studios use": "studio",
  team: "",
  "team invite": "handle role?",
  "team take-back": "handle",
  "team remove": "handle",
  changes: "game?",
  "changes ok": "game",
  "changes send-back": "game words --achievement --language",
  keys: "",
  "keys remove": "name",
  history: "game? --before",
  "history undo": "change",
  notices: "",
  "notices set": "kind on",
  invites: "",
  "invites yes": "studio",
  "invites no": "studio",
  whoami: "",
  games: "",
  new: "name",
  game: "game",
  set: "game question value --note --marks",
  files: "game repo --branch --folder",
  "files list": "game",
  video: "game shape file",
  "keep-old": "game part",
  send: "game",
  update: "game",
  versions: "game",
  "versions use": "game version",
  "player-count": "game on",
  picks: "game",
  "picks add": "game name --says --grownUps",
  "picks change": "game code --name --says",
  "picks files": "game code repo --branch --folder",
  "picks content": "game code value --note",
  "picks send": "game code",
  "picks throw-away": "game code confirm",
  "take-off": "game confirm",
  "put-back": "game",
  "look-again": "game words",
  "delete-files": "game confirm",
  github: "",
  repos: "",
  branches: "repo",
  clips: "game shape",
  "clips add": "game shape file",
  "clips remove": "game shape position",
  pictures: "game",
  "pictures add": "game file",
  "pictures remove": "game position",
  "post list": "game",
  post: "game title body --picture --tellFollowers",
  "post change": "game id title body --picture --tellFollowers",
  "post delete": "game id",
  look: "game",
  "look set": "game set font order?",
  "look banner": "game file",
  money: "",
  "money statement": "statement",
  "money shares": "",
  "money ask": "statement line words",
  numbers: "game days?",
  try: "game",
  playtesters: "game",
  "playtesters on": "game",
  "playtesters off": "game",
  "playtesters invite": "game --new",
  "playtesters yes": "game handle",
  "playtesters no": "game handle",
  "playtesters remove": "game handle",
  page: "",
  "page banner": "game? file",
  "page set": "field? value? --sections",
  "page photo": "file",
  "page colours": "",
  "page put-back": "",
  links: "",
  "links add": "title url kind?",
  "links set": "id title url kind?",
  "links hide": "id",
  "links show": "id",
  "links up": "id",
  "links down": "id",
  "links remove": "id",
};
const personal = new Map([
  ["agree", "agree <game>"],
  ["agree_to_deal", "agree <game>"],
  ["throw_away", "throw-away <game>"],
  ["take_page_down", "page take-down"],
  ["page_take_down", "page take-down"],
]);

/** @param {{command:string, browser:string, mcp:string|null}} row */
function tool(row) {
  const fields = (inputs[row.command] ?? "")
    .split(" ")
    .filter(Boolean)
    .map(token => ({
      key: token.replace(/^--|\?$/g, ""),
      flag: token.startsWith("--"),
      optional: (token.startsWith("--") && !["--words", "--reason"].includes(token)) || token.endsWith("?"),
    }));
  const properties = Object.fromEntries(
    fields.map(({ key }) => [
      key,
      {
        type: ["new", "on", "tellFollowers", "secret", "grownUps"].includes(key)
          ? "boolean"
          : ["position", "set", "line"].includes(key)
            ? "integer"
            : key === "value"
              ? ["string", "boolean", "integer", "object", "array"]
              : "string",
      },
    ]),
  );
  if (row.command === "page set")
    Object.assign(properties, {
      sections: {
        type: "array",
        uniqueItems: true,
        maxItems: 5,
        items: { type: "string", enum: ["links", "activity", "reposts", "reviews", "games"] },
      },
    });
  const required = fields.filter(field => !field.optional).map(field => field.key);
  const inputSchema = { type: "object", properties, required, additionalProperties: false };
  if (row.command === "page set")
    Object.assign(inputSchema, { oneOf: [{ required: ["field", "value"] }, { required: ["sections"] }] });
  return { command: row.command, fields, spec: { name: row.mcp, description: row.browser, inputSchema } };
}

const tools = [
  ...account,
  ...games,
  ...picks,
  ...github,
  ...page,
  ...media,
  ...look,
  ...playtest,
  ...numbers,
  ...money,
  ...inbox,
  ...talks,
  ...reviews,
  ...extras,
  ...achievements,
  ...languages,
  ...kit,
  ...studios,
  ...keys,
  ...notices,
]
  .filter(row => row.command !== "look banner" && row.mcp && !("browserOnly" in row && row.browserOnly))
  .map(tool);

/** @param {string} text */
function answer(text, isError = false) {
  return { content: [{ type: "text", text }], isError };
}

/** @param {Main} main @param {Ctx} ctx @param {Params} params */
async function call(main, ctx, params) {
  const name = params?.name ?? "";
  const item = tools.find(tool => tool.spec.name === name);
  if (!item) return answer(personal.has(name) ? words.person(personal.get(name) ?? "") : words.unknown, true);
  const args = params.arguments ?? {};
  if (
    typeof args !== "object" ||
    Array.isArray(args) ||
    Object.keys(args).some(key => !Object.hasOwn(item.spec.inputSchema.properties, key))
  )
    return answer(words.invalid, true);
  if (name === "set_page" && args.sections === undefined && (args.field === undefined || args.value === undefined))
    return answer(words.invalid, true);
  if (
    name === "set_page" &&
    args.sections !== undefined &&
    (Object.keys(args).length !== 1 ||
      !Array.isArray(args.sections) ||
      args.sections.some(id => typeof id !== "string" || !/^(links|activity|reposts|reviews|games)$/.test(id)))
  )
    return answer(words.invalid, true);
  const argv =
    name === "set_banner" && args.game !== undefined
      ? ["look", "banner"]
      : item.command === "post"
        ? ["post", "add"]
        : item.command.split(" ");
  for (const { key, optional, flag } of item.fields) {
    const value = args[key];
    if (optional && value === undefined) continue;
    if (key === "confirm") {
      if (value !== (args.code ?? args.game))
        return answer(args.code === undefined ? words.confirm : words.confirmCode, true);
      continue;
    }
    if (key === "game" && (typeof value !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value)))
      return answer(words.invalid, true);
    const type = item.spec.inputSchema.properties[key]?.type;
    const actual =
      key === "sections" && Array.isArray(value) ? "array" : Number.isInteger(value) ? "integer" : typeof value;
    if (value == null || !(Array.isArray(type) ? type.includes(actual) : type === actual))
      return answer(words.invalid, true);
    if (key === "tellFollowers") {
      argv.push("--tell-followers", value ? "on" : "off");
      continue;
    }
    if (key === "secret" || key === "grownUps") {
      argv.push(key === "secret" ? "--secret" : "--grown-ups", value ? "yes" : "no");
      continue;
    }
    // `code` already says which one to change.
    if (flag && value !== false) argv.push("--" + (key === "newCode" ? "code" : key));
    if (key === "new") continue;
    if (key === "on") argv.push(value ? "on" : "off");
    else if (Array.isArray(value)) argv.push(value.join(",") || "none");
    else argv.push(typeof value === "object" ? JSON.stringify(value) : String(value));
  }
  /** @type {string[]} */
  const log = [];
  const code = await main(argv, {
    ...ctx,
    interactive: false,
    raw: () => {},
    prompt: async () => String(args.confirm ?? ""),
    out: line => log.push(line),
    err: line => log.push(line),
  });
  const key = await readKey(ctx.env);
  const text = log.join("\n").replace(/rk_[a-z2-7]{52}/g, "[redacted]");
  return answer(key ? text.replaceAll(key, "[redacted]") : text, code !== 0);
}

/** @param {Main} main @param {Ctx} ctx @param {{id?:string|number, method:string, params?:Params}} request */
async function respond(main, ctx, request) {
  const { id, method, params } = request;
  /** @type {Record<string,unknown>} */
  const reply = { jsonrpc: "2.0", id };
  if (id === undefined) return;
  switch (method) {
    case "initialize":
      reply.result = {
        protocolVersion: "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "ruken", version: "0.2.0" },
      };
      break;
    case "tools/list":
      reply.result = { tools: tools.map(tool => tool.spec) };
      break;
    case "tools/call":
      reply.result = await call(main, ctx, params ?? {});
      break;
    default:
      reply.error = { code: -32601, message: "Method not found" };
  }
  ctx.out(JSON.stringify(reply));
}

/** @param {Main} main @returns {import("../lib/types.js").Command} */
export function mcp(main) {
  return {
    name: "mcp",
    usage: words.usage,
    summary: words.summary,
    common: true,
    async run(_, ctx) {
      for await (const line of createInterface({ input: process.stdin })) {
        try {
          await respond(main, ctx, JSON.parse(line));
        } catch {
          ctx.out(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid request" } }));
        }
      }
    },
  };
}
