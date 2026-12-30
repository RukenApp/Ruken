import { editionsOf, GameError, type MakerGame } from "../../../../features/games/games.ts";
import { myEditions } from "../../../../features/studio/studio.ts";
import { pickEditionWords } from "../../../../lib/words/editions/index.ts";
import { pickWords } from "../../../../lib/words/index.ts";

const { page, wrong } = pickEditionWords("en"),
  { ages } = pickWords("en").gamePage;
const states = { draft: page.draft, waiting: page.waiting, sent_back: page.sentBack, live: page.live };

/** The versions players pick from, as the terminal reads them. */
export const pickRows = async (game: MakerGame) =>
  (await myEditions(game)).map(({ code, name, line, adults, state, out, files, age, needs, why }) => ({
    version: code,
    name,
    says: line,
    grownUps: adults,
    state,
    playersHaveOne: out,
    words: states[state],
    files: files.zip ?? (files.repo && [files.repo, files.branch].filter(Boolean).join(" · ")),
    age: age && ages[age],
    needs: state === "live" ? [] : needs.map(need => page.needs[need]),
    why,
  }));

export async function pickView(game: MakerGame, code: string) {
  const row = (await pickRows(game)).find(one => one.version === code);
  if (!row) throw new GameError(wrong.missing, 404);
  return row;
}

/** The id its files are kept under. */
export const pickId = async (game: MakerGame, code: string) => (await editionsOf(game).get(code)).id;
