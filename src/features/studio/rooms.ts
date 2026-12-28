import { makeFormat } from "../../lib/words/format.ts";
import type { Part, GamePage, HeldAnswers, QuestionId } from "../games/games.browser.ts";

export interface Game {
  slug: string; name: string; poster?: string; state: string; everLive: boolean; soon: Date | null;
  sent: boolean; parts: (keyof HeldAnswers)[]; other: boolean;
}
export interface Summary {
  name: string; oneLine: string; about: string; repoFullName: string; zip?: { name: string } | null; hosts: string; copied: boolean;
  kind: string[]; controls: string[]; languages: string[]; playerModes: string[]; age: GamePage["age"] | null;
  playsOffline: boolean | null; goodToKnow: string[]; serverAreas: string[];
  contentAnswers?: unknown; contentNote: string; releasedAt: Date | null; clips: number; pictures: number; missing: QuestionId | null;
}
export type Fix = { part: Part; reason: string; fixed: boolean };
export type Update = { id: string; title: string; body: string; pictureKey: string | null; tellFollowers: boolean; waiting: boolean };

export function release(at: Date, language: string) {
  const format = makeFormat({ language, timeZone: "America/Chicago" });
  return format.date(at) + " · " + format.release(at).time;
}

export function editPath(slug: string, part: Part, from = "") {
  const base = "/make/" + slug;
  if (part === "page_look") return "/g/" + slug + "?edit=1";
  if (part === "updates") return base + "/page";
  const question = {
    name: "name", one_line: "line", files: "files", other_websites: "files", plays_on: "facts",
    age_rating: "whats-in", pictures: "clips", wide_video: "clips", upright_video: "clips",
    facts: "facts", kind: "kind", about: "about", release: "when",
  }[part];
  return base + "/" + question + "?onechange" + (from ? "&" + from : "");
}
