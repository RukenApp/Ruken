import type { CheckState } from "../../lib/machines/check.ts";
import type { ContentAnswers, QuestionId } from "../games/games.browser.ts";
import { fetchWithin } from "../../lib/machines/budget.ts";

export interface GameRow {
  slug: string;
  name: string;
  next: QuestionId | null;
  mark: Exclude<CheckState, "appealAsked">;
  soon?: Date | null;
  update?: boolean;
  poster?: string | null;
  /** How many people played it this week, or wishlisted one that isn't out. Null under 10, and nothing when it isn't known. */
  people?: number | null;
  /** How long it has waited for a check, in milliseconds. */
  waited?: number;
  /** How many things there are to fix. */
  fixes?: number;
}
/** A .zip that is here and passed our checks. How big it is isn't known of one from before. */
export type Zip = { name: string; bytes?: number };
export type Project = { fullName: string; defaultBranch: string };

export function blank() {
  return {
    slug: "",
    name: "",
    draft: true,
    oneLine: "",
    about: "",
    kind: [] as string[],
    repoFullName: "",
    repoBranch: "",
    repoFolder: "",
    hosts: "",
    madeWith: "",
    copied: false,
    source: "git" as "git" | "zip",
    zip: null as Zip | null,
    refusal: null as string | null,
    playerModes: [] as string[],
    controls: ["gamepad"],
    languages: ["en"],
    serverAreas: [] as string[],
    goodToKnow: [] as string[],
    playsOffline: null as boolean | null,
    contentAnswers: {
      fighting: "none",
      scary: "none",
      language: "none",
      drugs: "none",
      nudity: "none",
      gambling: "none",
      jokes: "none",
      lootBoxes: "none",
    } as ContentAnswers,
    contentNote: "",
    release: null as string | null,
  };
}

export type Form = ReturnType<typeof blank>;
export type Initial = Partial<Omit<Form, "contentAnswers">> & { contentAnswers?: unknown };

export function answers(initial: Initial): Form {
  const base = blank();
  return {
    ...base,
    ...initial,
    contentAnswers: { ...base.contentAnswers, ...(initial.contentAnswers as ContentAnswers) },
    controls: [...new Set(["gamepad", ...(initial.controls ?? [])])],
    languages: [...new Set(["en", ...(initial.languages ?? [])])],
  };
}

export function fileAnswer(form: Form) {
  const { repoFullName, repoBranch, repoFolder, madeWith, hosts, source } = form;
  if (source === "zip") return { question: "files", zip: true, madeWith, connectHosts: hosts.split("\n") };
  return { question: "files", repoFullName, repoBranch, repoFolder, madeWith, connectHosts: hosts.split("\n") };
}

export function answerFor(question: QuestionId, form: Form) {
  const {
    name,
    slug,
    oneLine,
    about,
    kind,
    controls,
    playerModes,
    serverAreas,
    languages,
    playsOffline,
    goodToKnow,
    contentAnswers,
    contentNote,
    release,
  } = form;
  switch (question) {
    case "name":
      return { question, name, slug };
    case "line":
      return { question, oneLine };
    case "files":
      return fileAnswer(form);
    case "clips":
      return { question };
    case "about":
      return { question, about };
    case "kind":
      return { question, kind };
    case "facts":
      return { question, controls, playerModes, serverAreas, languages, playsOffline, goodToKnow };
    case "whats-in":
      return { question, contentAnswers, contentNote };
    case "when":
      return { question, release };
  }
}

export function chips(words: Record<string, string>) {
  return Object.entries(words).map(([value, label]) => ({ value, label }));
}

/** A save here may ask GitHub first, so it gets longer than a page does. A file takes as long as it takes. */
const SAVE_MS = 30_000;
/** These bring or copy all of a game's files, up to 500 MB, before they answer. One given up on would have to start again. */
const MOVE_MS = 5 * 60_000;
const MOVES = /^\/api\/make\/[^/]+\/(?:state|send|ok|zip\/[^/]+|versions\/new|editions\/[^/]+\/(?:files|send))(?:\?|$)/;

/** How long this waits for its answer. */
export const waitFor = (path: string, input: unknown) =>
  MOVES.test(path) || (input as { question?: string } | null)?.question === "files" ? MOVE_MS : SAVE_MS;

export async function post<T>(
  path: string,
  input: unknown,
  fallback: string,
  signal?: AbortSignal,
  method = "POST",
): Promise<T> {
  // A picture goes as it is, and the browser says its type and its length.
  const sent =
    input instanceof Blob
      ? { body: input }
      : { body: JSON.stringify(input), headers: { "content-type": "application/json" } };
  const ask = input instanceof Blob ? fetch : fetchWithin(waitFor(path, input));
  const response = await ask(path, { method, ...sent, signal }).catch(() => null);
  if (!response) throw new Error(fallback);
  if (response.status === 204) return undefined as T;
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error(result?.problem ?? fallback);
  return result;
}
