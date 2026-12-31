import { inAsked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import languages from "./library/languages.json" with { type: "json" };
import serverAreas from "./library/server-areas.json" with { type: "json" };

export { serverAreas };
/** What a game can be in, each by its name in `language`. In English they are ours. */
export function languageNames(language: string): Record<string, string> {
  if (language === "en") return languages;
  const names = new Intl.DisplayNames(language, { type: "language" });
  return Object.fromEntries(
    Object.entries(languages).map(([code, english]) => {
      const [first = "", ...rest] = names.of(code) ?? english;
      return [code, first.toLocaleUpperCase(language) + rest.join("")];
    }),
  );
}
const w = inAsked(language => pickMakerWords(language).questions);
export const SLUG_MAX = 40;
export const RESERVED_GAME_SLUGS = new Set(["new", "github", "page", "inbox", "people", "held", "studio"]);
export const MADE_WITH = ["custom_web", "godot", "unity", "unreal", "gamemaker", "bevy", "other"];

export class GameError extends Error {
  readonly status: number;
  readonly question?: string;
  readonly suggestion?: string;

  constructor(message: string, status = 400, question?: string, suggestion?: string) {
    super(message);
    this.status = status;
    this.question = question;
    this.suggestion = suggestion;
  }
}

export function nameProblem(name: string) {
  if (!name.trim()) return w.noName;
  if ([...name].length > 60) return w.longName;
  if ((name.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < 3) return w.shortName;
}

/** The same thing asked for twice within this time was meant once. */
export const AGAIN_MS = 10 * 60_000;

export function slugOf(name: string) {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .slice(0, SLUG_MAX)
    .replace(/-$/, "");
  return slug.length >= 3 ? slug : null;
}

export function slugProblem(slug: string) {
  if (slug.length < 3 || slug.length > SLUG_MAX || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return w.slug;
}

export async function freeSlug(slug: string, taken: (candidates: string[]) => Promise<string[]>) {
  if (slugProblem(slug)) throw new GameError(w.slug);
  const stem = slug.slice(0, SLUG_MAX - 2).replace(/-$/, "");
  const candidates = [slug, ...Array.from({ length: 8 }, (_, i) => stem + "-" + String(i + 2))];
  const used = new Set(await taken(candidates));
  const free = candidates.find(value => !RESERVED_GAME_SLUGS.has(value) && !used.has(value));
  if (!free) throw new GameError(w.noAddress);
  return free;
}

export function oneLineProblem(line: string) {
  if (!line.trim()) return w.noLine;
  if ([...line].length > 60) return w.longLine;
}

export function aboutProblem(about: string) {
  if ([...about].length > 280) return w.longAbout;
  if (/:\/\/|www\./i.test(about)) return w.link;
}

const HOST_NAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:\d{1,5})?$/;
export function connectHostsFrom(text: string) {
  const hosts = text
    .split("\n")
    .map(line => line.trim().toLowerCase())
    .filter(Boolean);
  if (hosts.length > 5 || new Set(hosts).size !== hosts.length || !hosts.every(host => HOST_NAME.test(host)))
    return { problem: w.hosts };
  return { hosts };
}

export function text(value: unknown): string {
  if (typeof value !== "string" || value.includes("\0")) throw new GameError(w.invalid);
  return value;
}

export function websites(input: unknown) {
  if (!Array.isArray(input)) throw new GameError(w.hosts);
  const checked = connectHostsFrom(input.map(text).join("\n"));
  if (!checked.hosts) throw new GameError(w.hosts);
  return checked.hosts;
}

/** Whether a game has files that can be sent: it says where they come from, and what came passed our checks. */
export const hasFiles = (
  game: { repoFullName: string | null; zipName: string | null; madeWith: string | null; pullProblem: string | null },
  copied: boolean,
) => !!((game.repoFullName || game.zipName) && game.madeWith && copied && !game.pullProblem);

/** Where a game's files come from. `zipName` is the .zip we already have: its name never comes from the request. */
export function filesFrom(input: Record<string, unknown>, zipName: string | null = null) {
  const madeWith = text(input.madeWith);
  const made = () => {
    if (!MADE_WITH.includes(madeWith)) throw new GameError(w.engine);
    return { madeWith, connectHosts: websites(input.connectHosts ?? []) };
  };
  if (zipName) return { repoFullName: null, repoBranch: null, repoFolder: "", zipName, ...made() };
  const repoBranch = input.repoBranch === null ? null : text(input.repoBranch);
  const repoFullName = text(input.repoFullName),
    repoFolder = text(input.repoFolder ?? "");
  if (
    !/^[A-Za-z0-9_.-]{1,39}\/[A-Za-z0-9_.-]{1,100}$/.test(repoFullName) ||
    repoFullName.split("/").some(part => /^\.+$/.test(part))
  )
    throw new GameError(w.repo);
  if (
    repoBranch !== null &&
    (!repoBranch ||
      repoBranch.length > 200 ||
      repoBranch.includes("..") ||
      [...repoBranch].some(c => c <= " " || c === "\x7f"))
  )
    throw new GameError(w.branch);
  if (
    repoFolder.length > 200 ||
    repoFolder.startsWith("/") ||
    repoFolder.endsWith("/") ||
    repoFolder.split("/").includes("..")
  )
    throw new GameError(w.folder);
  return { repoFullName, repoBranch, repoFolder, zipName: null, ...made() };
}

export function picks(value: unknown, allowed: string[]) {
  if (
    !Array.isArray(value) ||
    new Set(value).size !== value.length ||
    !value.every(code => typeof code === "string" && allowed.includes(code))
  )
    throw new GameError(w.invalid);
  return value as string[];
}

export const playsOnFromControls = (controls: readonly string[]) =>
  controls.includes("touch") ? ("phone_and_computer" as const) : ("computer_only" as const);

export function factFields(input: Record<string, unknown>) {
  const controls = picks(input.controls ?? [], ["gamepad", "touch", "keyboard_mouse"]);
  const playerModes = picks(input.playerModes, ["alone", "one_device", "online"]);
  const areas = picks(input.serverAreas ?? [], serverAreas);
  if (areas.includes("anywhere") && areas.length > 1) throw new GameError(w.areas);
  const codes = picks(input.languages ?? [], Object.keys(languages));
  const goodToKnow = picks(input.goodToKnow ?? [], ["one_hand", "needs_sound", "subtitles", "flashing_lights"]);
  return {
    controls: ["gamepad", ...controls.filter(code => code !== "gamepad")],
    playsOn: playsOnFromControls(controls),
    playerModes,
    serverAreas: areas,
    languages: ["en", ...codes.filter(code => code !== "en")],
    goodToKnow,
  };
}

export function factsFrom(input: Record<string, unknown>) {
  const online = Array.isArray(input.playerModes) && input.playerModes.includes("online");
  const facts = factFields({ ...input, serverAreas: online ? input.serverAreas : [] });
  if (!facts.playerModes.length || (online && !facts.serverAreas.length)) throw new GameError(w.choose);
  if (typeof input.playsOffline !== "boolean") throw new GameError(w.offline);
  return { ...facts, playsOffline: input.playsOffline };
}
