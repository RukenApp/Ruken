import { gameFilesOf } from "../../../../features/gamefiles/gamefiles.ts";
import {
  filesFrom,
  GameError,
  mustBeWhole,
  ownGameOr404,
  setShowsPlayerCount,
  slugOf,
  type MakerGame,
} from "../../../../features/games/games.ts";
import { pickMakerWords } from "../../../../lib/words/maker/index.ts";
import { offLine } from "../../../../features/shell/hidden-addresses.ts";
import { isOff } from "../../../../lib/hidden.ts";
import { newGamesOpen } from "../../new-games.server.ts";
import { gameProblem, problem } from "../api.server.ts";
import type { GameCall } from "./game-call.server.ts";

const bad = () => problem(400, "That didn't work. Try again.");
const ages = ["age_3", "age_7", "age_12", "age_16", "age_18"];
const marks = ["sex_or_nudity", "gore", "drugs", "none"];

export async function changeFiles({ event, game, userId, service }: GameCall, files: unknown) {
  if (!files || typeof files !== "object" || Array.isArray(files)) return bad();
  const { repo, branch, folder } = files as Record<string, unknown>;
  if (
    typeof repo !== "string" ||
    (branch !== undefined && branch !== null && typeof branch !== "string") ||
    (folder !== undefined && typeof folder !== "string")
  )
    return bad();
  const github = gameFilesOf(event.locals.root);
  const words = pickMakerWords("en");
  try {
    const input = filesFrom({
      repoFullName: repo,
      repoBranch: branch || null,
      repoFolder: folder ?? "",
      madeWith: game.heldAnswers?.files?.madeWith ?? game.madeWith ?? "other",
      connectHosts: game.heldAnswers?.other_websites ?? game.connectHosts,
    });
    if (!(await github.repositories(userId)).some(row => row.fullName === repo))
      return gameProblem(new GameError(words.gameFiles.notVisible), { field: "repo" });
    // New files for a game that waits go to a person as they are.
    if (game.pendingSince) await newGamesOpen();
    if (game.state === "live" && game.pendingSince) mustBeWhole({ ...game, madeWith: input.madeWith });
    await service.answers(game.slug, userId, { question: "files", ...input });
    await github.pull(await ownGameOr404(service, game.slug, userId), newGamesOpen);
  } catch (error) {
    if (!(error instanceof GameError)) throw error;
    const field = (["repo", "branch", "folder"] as const).find(key => words.questions[key] === error.message);
    return gameProblem(error, field ? { field } : {});
  }
}

type Body = Record<string, unknown>;
type Problem = ReturnType<typeof bad>;
type Change = (call: GameCall, body: Body, key: string) => Promise<unknown>;

const isObject = (value: unknown): value is Body => !!value && typeof value === "object" && !Array.isArray(value);
const isList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(one => typeof one === "string");

/** An answer that is saved as it is. */
const asked: Change = ({ game, userId, service }, body, key) =>
  service.answers(game.slug, userId, { question: key, [key]: body[key] });
const field: Change = ({ game, userId, service }, body, key) =>
  service.changeField(game.slug, userId, key as Parameters<typeof service.changeField>[2], body[key]);

const rate: Change = async ({ game, userId, service }, { ageRating, contentMarks }) => {
  if (ageRating !== undefined && (typeof ageRating !== "string" || !ages.includes(ageRating))) return bad();
  if (contentMarks !== undefined && (!isList(contentMarks) || contentMarks.some(mark => !marks.includes(mark))))
    return bad();
  return service.declareRating(
    game.slug,
    userId,
    ageRating as NonNullable<MakerGame["ageRating"]> | undefined,
    contentMarks as MakerGame["contentMarks"] | undefined,
  );
};

/** What each thing that can be changed does. */
const changes: Record<string, Change> = {
  async name({ game, userId, service }, { name }) {
    if (typeof name !== "string") return bad();
    const base = game.state === "draft" && slugOf(name);
    const slug = base && base !== game.slug ? await service.freeSlug(base) : game.slug;
    return service.answers(game.slug, userId, { question: "name", name, slug });
  },
  async oneLine({ game, userId, service }, { oneLine }) {
    if (typeof oneLine !== "string") return bad();
    return service.answers(game.slug, userId, {
      question: "line",
      oneLine: oneLine.replace(/\s*[\r\n]+\s*/g, " "),
    });
  },
  about: asked,
  kind: asked,
  async content({ game, userId, service }, body) {
    if (!isObject(body.content)) return bad();
    const { note, ...answers } = body.content;
    if (note !== undefined && body.note !== undefined) return bad();
    return service.answers(game.slug, userId, {
      question: "whats-in",
      contentAnswers: answers,
      contentNote: note === undefined ? body.note : note,
    });
  },
  // While games that aren't out yet are off, a game comes out once it is checked. One that has a day keeps it.
  release: async ({ event, game, userId, service }, { release }) =>
    release && !game.releasedAt && isOff(event.locals.root, "early")
      ? problem(400, offLine("early"))
      : service.answers(game.slug, userId, { question: "when", release }),
  address: field,
  madeWith: (call, body, key) =>
    body.madeWith === "unreal" && call.game.madeWith !== "unreal" && isOff(call.event.locals.root, "unreal")
      ? Promise.resolve(problem(400, offLine("unreal")))
      : field(call, body, key),
  plays: field,
  players: field,
  servers: field,
  languages: field,
  offline: field,
  alsoTrue: field,
  files: (call, { files }) => changeFiles(call, files),
  async websites({ event, game, userId, service }, { websites }) {
    if (!isList(websites)) return bad();
    const has = !!(game.repoFullName || game.zipName || game.heldAnswers?.files);
    if (has && game.pendingSince) await newGamesOpen();
    await service.answers(game.slug, userId, { question: "websites", connectHosts: websites });
    if (has) await gameFilesOf(event.locals.root).refresh(await ownGameOr404(service, game.slug, userId), newGamesOpen);
  },
  ageRating: rate,
  contentMarks: rate,
  async playerCount({ game }, { playerCount }) {
    if (typeof playerCount !== "boolean") return bad();
    if (game.state !== "live") return problem(400, "This game isn't live.");
    return setShowsPlayerCount(game, playerCount);
  },
};

/** The marks go with an age, and the note goes with what's in a game. Anything else is changed by itself. */
const partOf: Record<string, string> = { contentMarks: "ageRating", note: "content" };

export async function change(call: GameCall, body: Body | null) {
  if (!body) return bad();
  const keys = Object.keys(body).filter(key => !Object.hasOwn(partOf, key) || body[partOf[key]!] === undefined);
  if (keys.length > 1) return problem(400, "Change one thing at a time.");
  const [key] = keys;
  if (key === undefined || !Object.hasOwn(changes, key)) return bad();
  try {
    return (await changes[key]!(call, body, key)) as Problem | undefined;
  } catch (error) {
    if (!(error instanceof GameError)) throw error;
    const at = error.question === "marks" ? "marks" : key === "name" || key === "oneLine" ? key : null;
    return gameProblem(error, at ? { field: at } : {});
  }
}
