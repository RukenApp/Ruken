import { extname } from "node:path";
import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { media as words } from "../words/media.js";

/** @type {Record<string, string>} */
const video = { ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime" };
/** @type {Record<string, string>} */
const image = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };

/** @param {import("../lib/types.js").Ctx} ctx @param {string} method @param {string} path @param {string|undefined} file */
export async function upload(ctx, method, path, file, clip = false) {
  if (!file) throw new Told(words.unreadable);
  const type = (clip ? video : image)[extname(file).toLowerCase()];
  const limit = clip ? 30_000_000 : 5_000_000;
  const size = await ctx.sizeOf(file).catch(() => null);
  if (size === null) throw new Told(words.unreadable);
  if (!type || size > limit) throw new Told(clip ? words.clip : words.picture);
  const bytes = await ctx.readFile(file).catch(() => null);
  if (!bytes || bytes.length !== size) throw new Told(words.unreadable);
  return askOrTell(ctx, method, path, { type, bytes });
}

/** @param {string|undefined} value @param {string} usage */
export function segment(value, usage) {
  if (!value || value === "." || value === "..") throw new Told(usage);
  return encodeURIComponent(value);
}

/** @param {"clips"|"pictures"} name @returns {import("../lib/types.js").Command["run"]} */
function collection(name) {
  const usage = words[name];
  const clip = name === "clips";
  return async (args, ctx) => {
    const changing = args.length > (clip ? 2 : 1);
    const action = changing ? args.shift() : "list";
    const game = segment(args.shift(), usage);
    const shape = clip ? args.shift() : null;
    if (clip && !["upright", "wide"].includes(shape ?? "")) throw new Told(usage);
    const path = `/api/v1/games/${game}/${name}` + (shape ? "/" + shape : "");
    if (action === "list" && !args.length) {
      const rows = (await askOrTell(ctx, "GET", path))[name];
      if (!rows.length) ctx.out(words.empty);
      for (const row of rows) ctx.out(words.row(row));
    } else if (action === "add" && args.length === 1) {
      ctx.out(words.added((await upload(ctx, "POST", path, args[0], clip)).position));
    } else if (action === "remove" && args.length === 1 && /^\d$/.test(args[0] ?? "")) {
      await askOrTell(ctx, "DELETE", path + "/" + args[0]);
      ctx.out(words.removed);
    } else throw new Told(usage);
  };
}

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function post(args, ctx) {
  const action = args.length > 1 && ["list", "add", "change", "delete"].includes(args[0] ?? "") ? args.shift() : "add";
  const game = segment(args.shift(), words.post);
  const id = action === "add" || action === "list" ? "" : "/" + segment(args.shift(), words.post);
  const path = `/api/v1/games/${game}/updates${id}`;
  if (action === "delete" && !args.length) {
    await askOrTell(ctx, "DELETE", path);
    ctx.out(words.removed);
  } else if (!id && !args.length) {
    const { updates } = await askOrTell(ctx, "GET", path);
    if (!updates.length) ctx.out(words.empty);
    for (const item of updates) ctx.out(`${item.id} · ${item.title}\n${item.body}`);
  } else {
    const [title, body, ...flags] = args;
    if (!title || !body || action === "delete") throw new Told(words.post);
    let picture, tellFollowers;
    while (flags.length) {
      const flag = flags.shift();
      if (flag === "--picture" && picture === undefined && flags.length) picture = flags.shift();
      else if (flag === "--tell-followers" && tellFollowers === undefined)
        tellFollowers = flags[0] === "off" || flags[0] === "on" ? flags.shift() === "on" : true;
      else throw new Told(words.post);
    }
    const json = { title, body, pictureKey: picture === "none" ? null : picture, tellFollowers };
    const saved = await askOrTell(ctx, id ? "PATCH" : "POST", path, { json });
    ctx.out(words.saved(saved.id));
  }
}

export const media = [
  { name: "clips", usage: words.clips, common: true, summary: "List, add or remove a clip.", run: collection("clips") },
  {
    name: "pictures",
    usage: words.pictures,
    common: true,
    summary: "List, add or remove a picture.",
    run: collection("pictures"),
  },
  { name: "post", usage: words.post, common: false, summary: "Read or write what's new.", run: post },
];
