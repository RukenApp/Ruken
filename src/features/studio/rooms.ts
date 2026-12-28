import type { ChangesWords } from "../../lib/words/changes/index.ts";
import { makeFormat } from "../../lib/words/format.ts";
import type { AskedOwner, Part, GamePage, HeldAnswers, QuestionId } from "../games/games.browser.ts";

export interface Game {
  slug: string; name: string; poster?: string; state: string; everLive: boolean; soon: Date | null;
  /** When it last changed as this page shows it, so what an Owner sends is this very version. */ seen?: string | null;
  sent: boolean; parts: (keyof HeldAnswers)[]; other: boolean;
}
/** Null for a maker's own game, where nobody asks an Owner. */
export type Asked = AskedOwner | null;
export interface Summary {
  name: string; oneLine: string; about: string; repoFullName: string; zip?: { name: string } | null; hosts: string; copied: boolean;
  kind: string[]; controls: string[]; languages: string[]; playerModes: string[]; age: GamePage["age"] | null;
  playsOffline: boolean | null; goodToKnow: string[]; serverAreas: string[];
  contentAnswers?: unknown; contentNote: string; releasedAt: Date | null; clips: number; pictures: number; missing: QuestionId | null;
}
/** One ask on a list: a game's, or one achievement's, with what an Owner wrote when it came back. `first` is for a game that was never sent. */
export interface AskRow { id: string; by: string | null; slug: string; game: string; first: boolean; award: { id: string; name: string } | null; back: { by: string | null; words: string } | null }
export const askTitle = ({ by, game, first, award, back }: AskRow, w: ChangesWords) =>
  back ? w.inbox.back(back.by, award ? w.inbox.award(award.name) : w.inbox.page(game)) : award ? w.title.award(by, award.name, game) : first ? w.title.first(by, game) : w.title.page(by, game);
/** Where it is answered, and where whoever got it back goes on. */
export const askPath = ({ slug, award, back }: AskRow) => `/make/${slug}` + (award ? `/achievements/${award.id}` : back ? "" : "/ok");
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
