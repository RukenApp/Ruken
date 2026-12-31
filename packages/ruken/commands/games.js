import { basename, extname } from "node:path";
import { ask, askOrTell } from "../lib/ask.js";
import { readPart } from "../lib/part.js";
import { spinner } from "../lib/say.js";
import { Told } from "../lib/told.js";
import { agreement } from "../words/agreement.js";
import { games as words } from "../words/games.js";
import { general } from "../words/general.js";

/** @typedef {import("../lib/types.js").Ctx} Ctx */

/** The most a video may be, as Ruken counts it. Checked here first so a big file is never read, let alone sent. */
export const VIDEO_MAX_BYTES = 30_000_000;
/** The most a .zip may be, checked here for the same reason. */
export const ZIP_MAX_BYTES = 500_000_000;
/** @type {Record<string, string>} */
const TYPES = { ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime" };
const SHAPES = ["upright", "wide"];
/** The answers that come from a list, and what is on it. A test holds these against Ruken's own. @type {Record<string, string[]>} */
export const CHOICES = {
  plays: ["gamepad", "touch", "keyboard_mouse"],
  players: ["alone", "one_device", "online"],
  servers: [
    "eastern_us_canada",
    "western_us_canada",
    "mexico_central_america",
    "south_america",
    "western_europe",
    "eastern_europe",
    "middle_east",
    "africa",
    "india_south_asia",
    "east_asia",
    "southeast_asia",
    "australia_new_zealand",
    "anywhere",
  ],
  alsoTrue: ["one_hand", "needs_sound", "subtitles", "flashing_lights"],
  madeWith: ["custom_web", "godot", "unity", "unreal", "gamemaker", "bevy", "other"],
  kind: [
    "jumping",
    "puzzle",
    "racing",
    "story",
    "shooting",
    "fighting",
    "cards",
    "sports",
    "cute",
    "short_levels",
    "scary",
    "cozy",
    "with_friends",
    "funny",
    "hard",
  ],
  languages: [
    "en",
    "es",
    "pt-BR",
    "fr",
    "de",
    "it",
    "nl",
    "pl",
    "ru",
    "uk",
    "tr",
    "ar",
    "hi",
    "id",
    "th",
    "vi",
    "ja",
    "ko",
    "zh-Hans",
    "zh-Hant",
  ],
};

/** The eight questions about what's in a game, with the answers each takes. The same test holds these. @type {Record<string, string[]>} */
export const CONTENT = {
  fighting: ["none", "cartoon", "realistic", "blood"],
  scary: ["none", "little", "very"],
  language: ["none", "mild", "strong"],
  drugs: ["none", "drinking", "drugs"],
  nudity: ["none", "nudity", "sex_or_nudity", "explicit"],
  gambling: ["none", "play", "real"],
  jokes: ["none", "some"],
  lootBoxes: ["none", "yes"],
};

/** Reads `none`, or `fighting=cartoon,scary=little` where what isn't named is none, or all eight as JSON. @param {string} text */
function contentOf(text) {
  if (text.startsWith("{")) {
    try {
      return JSON.parse(text);
    } catch {
      throw new Told(words.content(CONTENT));
    }
  }
  /** @type {Record<string, string>} */
  const said = Object.fromEntries(Object.keys(CONTENT).map(topic => [topic, "none"]));
  if (text === "none") return said;
  for (const pair of text.split(/[,\s]+/).filter(Boolean)) {
    const [topic = "", value = ""] = pair.split("=");
    if (!Object.hasOwn(CONTENT, topic) || !CONTENT[topic]?.includes(value)) throw new Told(words.content(CONTENT));
    said[topic] = value;
  }
  return said;
}

/** @param {number} bytes */
function megabytes(bytes) {
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/** @param {string | undefined} name */
function needGame(name) {
  if (!name) throw new Told(words.needsGame);
  return encodeURIComponent(name);
}

/** @param {Ctx} ctx @param {string} shape @param {{ added: boolean, waitsForReview: boolean }} video */
function showVideo(ctx, shape, video) {
  ctx.out(words.videoLine(shape, video.added, video.waitsForReview));
}

/** @param {string[]} _args @param {Ctx} ctx */
async function list(_args, ctx) {
  const { games } = await askOrTell(ctx, "GET", "/api/v1/games");
  if (games.length === 0) {
    ctx.out(words.none);
    return;
  }
  for (const one of games) ctx.out(words.listLine(one.name, one.game, one.words));
}

/** @param {string[]} args @param {Ctx} ctx */
async function show([name], ctx) {
  const game = await askOrTell(ctx, "GET", `/api/v1/games/${needGame(name)}`);
  ctx.out(words.oneName(game.name, game.game));
  ctx.out(words.stateLine(game.words));
  if (game.reason) ctx.out(words.reasonLine(game.reason));
  if (game.oneLine) ctx.out(words.lineLine(game.oneLine));
  if (game.rating) ctx.out(words.ratingLine(game.rating, game.heldRating));
  if (game.files.zip) ctx.out(words.zipLine(game.files.zip));
  if (game.files.repo) ctx.out(words.filesLine(game.files.repo, game.files.branch, game.files.folder));
  ctx.out(words.websitesLine(game.websites));
  for (const line of words.answerLines(game)) ctx.out(line);
  if (game.state === "live") ctx.out(words.playerCountLine(game.playerCount));
  if (game.pullProblem) ctx.out(words.copyProblem(game.pullProblem));
  showVideo(ctx, "upright", game.videos.upright);
  showVideo(ctx, "wide", game.videos.wide);
  for (const one of game.toFix) ctx.out(words.fixLine(one.title, one.words));
  if (game.missing?.length) ctx.out(words.stillToAnswer(game.game, game.missing));
  else if (game.newFilesNeed?.length) ctx.out(words.newFilesNeed(game.game, game.newFilesNeed));
  else ctx.out(game.next ? words.nextQuestion(game.next) : words.nothingLeft);
  if (game.waitsForReview) ctx.out(words.waitsForReview);
}

/** @param {string[]} args @param {Ctx} ctx */
async function video([name, shape, file], ctx) {
  if (!name || !shape || !file) throw new Told(words.videoUsage);
  if (!SHAPES.includes(shape)) throw new Told(words.badShape);
  const type = TYPES[extname(file).toLowerCase()];
  if (type === undefined) throw new Told(words.notAVideo);
  let size;
  try {
    size = await ctx.sizeOf(file);
  } catch {
    throw new Told(words.cantFind(file));
  }
  if (size > VIDEO_MAX_BYTES) throw new Told(words.tooBig(megabytes(size), megabytes(VIDEO_MAX_BYTES)));
  let bytes;
  try {
    bytes = new Uint8Array(await ctx.readFile(file));
  } catch {
    throw new Told(words.cantRead(file));
  }
  const bar = spinner(ctx, words.sending(file, megabytes(size)));
  let game;
  try {
    game = await askOrTell(ctx, "PUT", `/api/v1/games/${needGame(name)}/videos/${shape}`, {
      bytes,
      type,
      onProgress: (sent, all) =>
        bar.update(`${words.sending(file, megabytes(size))}: ${Math.round((sent / all) * 100)}%`),
    });
  } finally {
    bar.stop();
  }
  const waits = game.videos[shape].waitsForReview;
  ctx.out((waits ? words.sentWaits : words.sentIn)(game.name, shape, game.game));
}

/** @param {string[]} args @param {Ctx} ctx */
async function keepOld([name, part], ctx) {
  if (!name || !part) throw new Told(words.keepOldUsage);
  if (!["upright", "wide", "age"].includes(part)) throw new Told(words.badPart);
  const game = await askOrTell(ctx, "DELETE", `/api/v1/games/${needGame(name)}/waiting/${part}`);
  ctx.out(words.keptOld(game.name));
}

/** Splits `--flag value` pairs from the words: answers the plain words and the flags. @param {string[]} args */
function flagged(args) {
  /** @type {string[]} */
  const rest = [];
  /** @type {Record<string, string>} */
  const flags = {};
  for (let at = 0; at < args.length; at += 1) {
    const word = args[at] ?? "";
    if (word.startsWith("--")) {
      flags[word.slice(2)] = args[at + 1] ?? "";
      at += 1;
    } else rest.push(word);
  }
  return { rest, flags };
}

/** @param {string} word */
function ageOf(word) {
  const number = word.replace("+", "");
  if (!["3", "7", "12", "16", "18"].includes(number)) throw new Told(words.badAge);
  return `age_${number}`;
}

/** @param {string} list */
function marksOf(list) {
  const named = {
    sex: "sex_or_nudity",
    nudity: "sex_or_nudity",
    sex_or_nudity: "sex_or_nudity",
    gore: "gore",
    drugs: "drugs",
    none: "none",
  };
  return list
    .split(/[,\s]+/)
    .filter(word => word !== "")
    .map(word => {
      const mark = /** @type {Record<string, string>} */ (named)[word.toLowerCase()];
      if (mark === undefined) throw new Told(words.badMark(word));
      return mark;
    });
}

/** Says what a change did: what the game is called now, and that a live game's change waits. @param {Ctx} ctx @param {any} game */
function saidSaved(ctx, game) {
  ctx.out(words.saved(game.name, game.game));
  if (game.waitsForReview) ctx.out(words.waitsForReview);
  else if (game.state === "live" && game.missing?.length) ctx.out(words.stillToAnswer(game.game, game.missing));
}

/** @param {string[]} args @param {Ctx} ctx */
async function start(args, ctx) {
  const name = args.join(" ").trim();
  if (name === "") throw new Told(words.needsName);
  const game = await askOrTell(ctx, "POST", "/api/v1/games", { json: { name } });
  ctx.out(words.started(game.name, game.game));
}

/** @param {string[]} args @param {Ctx} ctx */
async function set(args, ctx) {
  const { rest, flags } = flagged(args);
  const [name, question, ...value] = rest;
  const game = needGame(name);
  if (!question) throw new Told(words.badQuestion);
  const text = value.join(" ").trim();
  if (text === "" && !value.length && Object.hasOwn(CHOICES, question)) {
    const saved = await askOrTell(ctx, "GET", `/api/v1/games/${game}`);
    const now = [saved[question] ?? []].flat();
    ctx.out(words.choices(decodeURIComponent(game), question, now.map(String), CHOICES[question] ?? []));
    return;
  }
  if (text === "" && question === "content") return ctx.out(words.content(CONTENT));
  if (text === "" && !(question === "about" && value.length)) throw new Told(words.needsValue);
  /** @type {Record<string, unknown>} */
  let json;
  if (question === "name") json = { name: text };
  else if (question === "line") json = { oneLine: text };
  else if (question === "websites") json = { websites: value.flatMap(one => one.split(",")).filter(one => one !== "") };
  else if (question === "marks") json = { contentMarks: marksOf(text) };
  else if (question === "age") {
    json = { ageRating: ageOf(text) };
    if (flags.marks !== undefined) json.contentMarks = marksOf(flags.marks);
  } else if (["about", "address", "madeWith"].includes(question)) json = { [question]: text };
  else if (["kind", "plays", "players", "servers", "languages", "alsoTrue"].includes(question))
    json = { [question]: text === "none" ? [] : text.split(/[,\s]+/) };
  else if (question === "offline") {
    if (!["yes", "no", "true", "false", "on", "off"].includes(text)) throw new Told(words.offline);
    json = { offline: ["yes", "true", "on"].includes(text) };
  } else if (question === "release") json = { release: text === "now" ? null : text };
  else if (question === "content") {
    json = { content: contentOf(text), note: flags.note };
  } else throw new Told(words.badQuestion);
  const { status, body } = await ask(ctx, "PATCH", `/api/v1/games/${game}`, { json });
  if (status >= 200 && status < 300) {
    saidSaved(ctx, body);
    if (question === "content") ctx.out(words.ratingLine(body.heldRating ?? body.rating, null));
    return;
  }
  // The browser sends a maker on to the marks question; a command has no next screen, so it says what to type.
  if (body?.field === "marks" && question === "age" && flags.marks === undefined) {
    throw new Told(words.needsMarks(decodeURIComponent(game)));
  }
  throw new Told(typeof body?.problem === "string" ? body.problem : general.strangeAnswer);
}

/** @param {Ctx} ctx @param {string} file */
export const isHere = (ctx, file) =>
  ctx.sizeOf(file).then(
    () => true,
    () => false,
  );

/**
 * Sends a .zip in parts, so a lost connection costs one of them, and makes it the game's files, or those of a version players pick.
 * @param {Ctx} ctx @param {string} game @param {string} file @param {string} [version]
 */
export async function zip(ctx, game, file, version) {
  let size;
  try {
    size = await ctx.sizeOf(file);
  } catch {
    throw new Told(words.cantFind(file));
  }
  if (size > ZIP_MAX_BYTES) throw new Told(words.zipTooBig(megabytes(size), megabytes(ZIP_MAX_BYTES)));
  const base = `/api/v1/games/${game}/zip`;
  const { id, part } = await askOrTell(ctx, "POST", base, { json: { name: basename(file), size } });
  const line = words.sending(file, megabytes(size));
  const bar = spinner(ctx, line);
  try {
    for (let n = 0; n * part < size; n += 1) {
      let bytes;
      try {
        bytes = await readPart(file, n * part, Math.min(part, size - n * part));
      } catch {
        throw new Told(words.cantRead(file));
      }
      for (let tries = 1; ; tries += 1) {
        try {
          await askOrTell(ctx, "PUT", `${base}/${id}/${n}`, {
            bytes,
            type: "application/zip",
            onProgress: sent => bar.update(`${line}: ${Math.floor(((n * part + sent) / size) * 100)}%`),
          });
          break;
        } catch (error) {
          if (tries === 3 || !(error instanceof Told) || error.message !== general.cantReach) throw error;
          await ctx.sleep(tries * 1000);
        }
      }
    }
    return await askOrTell(ctx, "POST", `${base}/${id}${version ? `?version=${encodeURIComponent(version)}` : ""}`);
  } finally {
    bar.stop();
  }
}

/** @param {string[]} args @param {Ctx} ctx */
async function files(args, ctx) {
  const { rest, flags } = flagged(args);
  const [name, repo] = rest;
  if (name === "list" && rest.length === 2 && !repo?.includes("/")) {
    const result = await askOrTell(ctx, "GET", `/api/v1/games/${needGame(repo)}/files`);
    for (const file of result.files) ctx.out(words.file(file.path, file.bytes));
    if (result.scan) ctx.out(words.scan(result.scan));
    if (result.problem) ctx.out(words.copyProblem(result.problem));
    if (!result.files.length) ctx.out(words.noFiles);
    return;
  }
  const game = needGame(name);
  if (!repo) throw new Told(words.filesUsage);
  // A project on GitHub may have a name that ends in .zip too, so a file that isn't here is said to be missing only when it can't be one.
  if (/\.zip$/i.test(repo) && (!/^[\w.-]+\/[\w.-]+$/.test(repo) || (await isHere(ctx, repo)))) {
    const sent = await zip(ctx, game, repo);
    ctx.out(words.zipIn(sent.name, sent.game));
    if (sent.waitsForReview) ctx.out(words.waitsForReview);
    else if (sent.state === "live") ctx.out(words.zipNext(sent.game));
    return;
  }
  const saved = await askOrTell(ctx, "PATCH", `/api/v1/games/${game}`, {
    json: { files: { repo, branch: flags.branch ?? null, folder: flags.folder ?? "" } },
  });
  saidSaved(ctx, saved);
}

/** @param {string[]} args @param {Ctx} ctx */
async function agree([name], ctx) {
  const maker = await askOrTell(ctx, "GET", "/api/v1/agreement");
  if (maker.agreed) {
    ctx.out(agreement.alreadyAgreed);
    return;
  }
  ctx.out(agreement.heading(maker.version));
  for (const point of maker.points) ctx.out(agreement.point(point.number, point.title, point.body).trimEnd());
  // Only a person's own yes counts: it is typed here, and nothing else can supply it.
  if ((await ctx.prompt(agreement.typeYes)).trim().toLowerCase() !== "yes") throw new Told(agreement.notAgreed);
  await askOrTell(ctx, "POST", "/api/v1/agreement");
  ctx.out(agreement.agreed(name));
}

/** @param {string[]} args @param {Ctx} ctx */
async function send([name], ctx) {
  const game = needGame(name);
  const path = `/api/v1/games/${game}/send`;
  let { status, body } = await ask(ctx, "POST", path);
  // Ruken asks once whose game it is. Only a person's own yes counts: it is typed here, and nothing else can supply it.
  if (typeof body?.mine?.ask === "string") {
    if ((await ctx.prompt(words.typeMine(body.mine.ask))).trim().toLowerCase() !== "yes")
      throw new Told(words.notMine(decodeURIComponent(game)));
    ({ status, body } = await ask(ctx, "POST", path, { json: { mine: true } }));
  }
  if (status >= 200 && status < 300) {
    ctx.out(words.sentForReview(body.name, body.game));
    return;
  }
  const problem = typeof body?.problem === "string" ? body.problem : general.strangeAnswer;
  if (body?.agreement === true) throw new Told(words.agreeFirst(problem, decodeURIComponent(game)));
  if (body?.next === "update") {
    throw new Told(words.sendNewestInstead(problem, decodeURIComponent(game)));
  }
  if (typeof body?.question === "string") {
    throw new Told(words.openQuestion(problem, decodeURIComponent(game), body.question));
  }
  throw new Told(problem);
}

/** @param {string[]} args @param {Ctx} ctx */
async function update([name], ctx) {
  const game = needGame(name);
  const { status, body } = await ask(ctx, "POST", `/api/v1/games/${game}/new-version`);
  if (status >= 200 && status < 300) {
    ctx.out((body.newFiles === false ? words.sentChanges : words.sentNewVersion)(body.name, body.game));
    return;
  }
  const problem = typeof body?.problem === "string" ? body.problem : general.strangeAnswer;
  if (typeof body?.question === "string")
    throw new Told(words.openQuestion(problem, decodeURIComponent(game), body.question));
  throw new Told(body?.next === "send" ? words.sendAgainInstead(problem, decodeURIComponent(game)) : problem);
}

/** @param {string[]} args @param {Ctx} ctx */
async function versions([first, second, third], ctx) {
  const using = first === "use" && second !== undefined;
  const game = needGame(using ? second : first);
  const path = `/api/v1/games/${game}/versions`;
  const { versions: rows } = await askOrTell(ctx, "GET", path);
  if (using) {
    /** @type {{ number: number, label: string } | undefined} */
    const row = rows.find((/** @type {{ label: string }} */ { label }) => label === third);
    if (row === undefined) throw new Told(words.versionsUsage);
    await askOrTell(ctx, "POST", path, { json: { number: row.number } });
    ctx.out(words.playersHave(row.label));
    return;
  }
  for (const row of rows) {
    ctx.out(words.version(row));
    for (const why of row.why) ctx.out(`  ${why}`);
  }
  if (rows.length === 0) ctx.out(words.noVersions);
}

/** @param {string[]} args @param {Ctx} ctx */
async function playerCount([name, onOff], ctx) {
  const game = needGame(name);
  if (onOff !== "on" && onOff !== "off") throw new Told(words.badOnOff);
  const saved = await askOrTell(ctx, "PATCH", `/api/v1/games/${game}`, {
    json: { playerCount: onOff === "on" },
  });
  ctx.out(words.playerCountSet(saved.name, onOff === "on"));
}

/**
 * Asks the person to type the game's name before something that cannot be undone, as the screens ask on a screen of their
 * own. Anything else, or nothing, does nothing.
 * @param {Ctx} ctx @param {string | undefined} name
 */
async function confirmed(ctx, name) {
  const game = await askOrTell(ctx, "GET", `/api/v1/games/${needGame(name)}`);
  const typed = (await ctx.prompt(words.typeName(game.name))).trim().toLowerCase();
  if (typed !== game.name.toLowerCase() && typed !== game.game.toLowerCase()) {
    throw new Told(words.notConfirmed);
  }
  return game;
}

/** @param {string[]} args @param {Ctx} ctx */
async function takeOff([name], ctx) {
  const shown = await confirmed(ctx, name);
  await askOrTell(ctx, "POST", `/api/v1/games/${needGame(name)}/take-off`);
  ctx.out(words.tookOff(shown.name, shown.game));
}

/** @param {string[]} args @param {Ctx} ctx */
async function putBack([name], ctx) {
  const game = await askOrTell(ctx, "POST", `/api/v1/games/${needGame(name)}/put-back`);
  ctx.out(words.putBack(game.name, game.game));
}

/** @param {string[]} args @param {Ctx} ctx */
async function lookAgain([name, ...said], ctx) {
  const why = said.join(" ").trim();
  if (!name || why === "") throw new Told(words.lookAgainUsage);
  const game = await askOrTell(ctx, "POST", `/api/v1/games/${needGame(name)}/appeal`, { json: { words: why } });
  ctx.out(words.askedAgain(game.name));
}

/** @param {string[]} args @param {Ctx} ctx */
async function deleteFiles([name], ctx) {
  const shown = await confirmed(ctx, name);
  await askOrTell(ctx, "DELETE", `/api/v1/games/${needGame(name)}/files`);
  ctx.out(words.filesDeleted(shown.name));
}

/** @param {string[]} args @param {Ctx} ctx */
async function throwAway([name], ctx) {
  await confirmed(ctx, name);
  const gone = await askOrTell(ctx, "DELETE", `/api/v1/games/${needGame(name)}`);
  ctx.out(words.thrownAway(gone.name));
}

/** @type {import("../lib/types.js").Command[]} */
export const games = [
  {
    name: "games",
    usage: general.prefixed("games"),
    summary: "List your games and where each one is.",
    common: true,
    run: list,
  },
  {
    name: "game",
    usage: words.gameUsage,
    summary: "Show one game: where it is, what is left, what to fix.",
    common: true,
    run: show,
  },
  {
    name: "video",
    usage: words.videoUsage,
    summary: "Send a game's upright or wide video from a file.",
    common: true,
    run: video,
  },
  {
    name: "keep-old",
    usage: words.keepOldUsage,
    summary: "Drop a change that waits for review. Players keep what they see.",
    common: false,
    run: keepOld,
  },
  {
    name: "new",
    usage: words.newUsage,
    summary: "Start a game from its name.",
    common: true,
    run: start,
  },
  {
    name: "set",
    usage: words.setUsage,
    summary: "Answer one question about a game.",
    common: true,
    run: set,
  },
  {
    name: "files",
    usage: words.filesUsage,
    summary: "Choose a GitHub folder, send a .zip, or list the stored files with files list <game>.",
    common: true,
    run: files,
  },
  {
    name: "agree",
    usage: words.agreeUsage,
    summary: "Read the maker agreement and agree to it by typing yes.",
    common: false,
    run: agree,
  },
  {
    name: "send",
    usage: words.sendUsage,
    summary: "Send a game for review.",
    common: true,
    run: send,
  },
  {
    name: "update",
    usage: words.updateUsage,
    summary: "Send what changed in a live game for review, with its newest files.",
    common: false,
    run: update,
  },
  {
    name: "versions",
    usage: words.versionsUsage,
    summary: "List every version you sent, or give players an older one again.",
    common: false,
    run: versions,
  },
  {
    name: "player-count",
    usage: words.playerCountUsage,
    summary: "Show or hide the player count on a live game's page.",
    common: false,
    run: playerCount,
  },
  {
    name: "take-off",
    usage: words.takeOffUsage,
    summary: "Take a live game off Ruken. You can put it back.",
    common: false,
    run: takeOff,
  },
  {
    name: "put-back",
    usage: words.putBackUsage,
    summary: "Put a game you took off back, for review.",
    common: false,
    run: putBack,
  },
  {
    name: "look-again",
    usage: words.lookAgainUsage,
    summary: "Ask us to look again at a game we sent back or took down.",
    common: false,
    run: lookAgain,
  },
  {
    name: "delete-files",
    usage: words.deleteFilesUsage,
    summary: "Delete the files a game you took off left behind.",
    common: false,
    run: deleteFiles,
  },
  {
    name: "throw-away",
    usage: words.throwAwayUsage,
    summary: "Throw a game away for good.",
    common: false,
    run: throwAway,
  },
];
