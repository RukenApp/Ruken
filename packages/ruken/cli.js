import { achievements } from "./commands/achievements.js";
import { languages } from "./commands/languages.js";
import { extras } from "./commands/extras.js";
import { inbox } from "./commands/inbox.js";
import { kit } from "./commands/kit.js";
import { keys } from "./commands/keys.js";
import { notices } from "./commands/notices.js";
import { studios } from "./commands/studios.js";
import { talks } from "./commands/talks.js";
import { reviews } from "./commands/reviews.js";
import { media } from "./commands/media.js";
import { look } from "./commands/look.js";
import { playtest } from "./commands/playtest.js";
import { money } from "./commands/money.js";
import { numbers } from "./commands/numbers.js";
import { mcp } from "./commands/mcp.js";
import { account } from "./commands/account.js";
import { games } from "./commands/games.js";
import { github } from "./commands/github.js";
import { picks } from "./commands/picks.js";
import { page } from "./commands/page.js";
import { player } from "./commands/player.js";
import { me } from "./commands/me.js";
import { staff } from "./commands/staff.js";
import own from "./package.json" with { type: "json" };
import { Told } from "./lib/told.js";
import { general } from "./words/general.js";
import { PREFIX } from "./words/prefix.js";

/** Every command: its name, how it is typed, one plain sentence, whether the short help shows it, and what runs it. */
export /** @type {import("./lib/types.js").Command[]} */
const COMMANDS = [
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
  ...player,
  ...me,
  ...staff,
  mcp(main),
];

/**
 * What was typed in a terminal. `--json` first or last answers in one line of JSON for a script to read: what Ruken answered last,
 * and the lines a person would have read, or the problem. An AI helper's calls go to `main`, so a word of theirs is never a flag.
 *
 * @param {string[]} typed @param {import("./lib/types.js").Ctx} ctx
 */
export async function run(typed, ctx) {
  const json = typed[0] === "--json" || typed.at(-1) === "--json";
  if (!json) return main(typed, ctx);
  /** @type {string[]} */
  const said = [];
  /** @type {string[]} */
  const wrong = [];
  /** @type {unknown} */
  let data = null;
  const code = await main(typed[0] === "--json" ? typed.slice(1) : typed.slice(0, -1), {
    ...ctx,
    interactive: false,
    out: line => said.push(line),
    // Still said as it happens, apart from the JSON: signing in has a link to open.
    err: line => {
      wrong.push(line);
      ctx.err(line);
    },
    answered: body => {
      data = body;
    },
  });
  // A line about progress is no problem, so only the last one says what stopped it.
  ctx.out(JSON.stringify(code === 0 ? { ok: true, data, said } : { ok: false, problem: wrong.at(-1) ?? "" }));
  return code;
}

/** The command somebody most likely meant: one or two letters off, or two that changed places. @param {string} typed */
function meant(typed) {
  const near = COMMANDS.map(({ name }) => ({ name, off: slips(typed, name) })).sort((a, b) => a.off - b.off)[0];
  return near && near.off <= (typed.length > 5 ? 2 : 1) ? near.name : undefined;
}

/** How many letters to add, drop, change or swap to get from one word to the other. @param {string} from @param {string} to */
function slips(from, to) {
  const rows = [Array.from({ length: to.length + 1 }, (_, n) => n)];
  for (let i = 1; i <= from.length; i++) {
    const row = [i];
    for (let j = 1; j <= to.length; j++) {
      const swapped = i > 1 && j > 1 && from[i - 1] === to[j - 2] && from[i - 2] === to[j - 1];
      row[j] = Math.min(
        Number(rows[i - 1]?.[j]) + 1,
        Number(row[j - 1]) + 1,
        Number(rows[i - 1]?.[j - 1]) + (from[i - 1] === to[j - 1] ? 0 : 1),
        swapped ? Number(rows[i - 2]?.[j - 2]) + 1 : Infinity,
      );
    }
    rows.push(row);
  }
  return Number(rows.at(-1)?.at(-1));
}

/**
 * Runs one command line. `ctx` holds everything that touches the world (the network, the files, the screen), so a test
 * runs this with stand-ins. Answers the exit code: 0 when it worked, 1 when the person was told what to fix.
 */
export async function main(/** @type {string[]} */ args, /** @type {import("./lib/types.js").Ctx} */ ctx) {
  const [first, ...rest] = args;
  try {
    if (first === undefined || first === "--help" || first === "-h" || first === "help") {
      help(ctx, first === "help" ? rest[0] : undefined);
      return 0;
    }
    if (first === "--version" || first === "-v" || first === "version") {
      ctx.out(own.version);
      return 0;
    }
    const command = COMMANDS.find(one => one.name === first);
    if (command === undefined) throw new Told(general.unknownCommand(first, meant(first)));
    await command.run(rest, ctx);
    return 0;
  } catch (thrown) {
    if (thrown instanceof Told) {
      ctx.err(thrown.message);
      return 1;
    }
    ctx.err(general.strangeAnswer);
    return 1;
  }
}

/**
 * @param {import("./lib/types.js").Ctx} ctx
 * @param {string | undefined} which
 */
function help(ctx, which) {
  if (which !== undefined && which !== "all") {
    const one = COMMANDS.find(command => command.name === which);
    if (one === undefined) throw new Told(general.unknownCommand(which, meant(which)));
    ctx.out(general.helpOne(one.usage, one.summary));
    return;
  }
  const shown = which === "all" ? COMMANDS : COMMANDS.filter(command => command.common);
  ctx.out(general.helpTop);
  for (const command of shown) ctx.out(`  ${command.usage}\n    ${command.summary}`);
  if (which !== "all") ctx.out(general.helpMore(PREFIX));
}
