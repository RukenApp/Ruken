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

export async function change(call: GameCall, body: Record<string, unknown> | null) {
  if (!body) return bad();
  const { game, userId, service } = call;
  const keys = Object.keys(body).filter(
    key => !(key === "contentMarks" && body.ageRating !== undefined) && !(key === "note" && body.content !== undefined),
  );
  if (keys.length > 1) return problem(400, "Change one thing at a time.");
  const [key] = keys;
  const { name, oneLine, websites, ageRating, contentMarks, playerCount } = body;
  try {
    switch (key) {
      case "name": {
        if (typeof name !== "string") return bad();
        const base = game.state === "draft" && slugOf(name);
        const slug = base && base !== game.slug ? await service.freeSlug(base) : game.slug;
        return await service.answers(game.slug, userId, { question: "name", name, slug });
      }
      case "oneLine":
        if (typeof oneLine !== "string") return bad();
        return await service.answers(game.slug, userId, {
          question: "line",
          oneLine: oneLine.replace(/\s*[\r\n]+\s*/g, " "),
        });
      case "about":
      case "kind":
        return await service.answers(game.slug, userId, { question: key, [key]: body[key] });
      case "content": {
        const content = body.content;
        if (!content || typeof content !== "object" || Array.isArray(content)) return bad();
        const { note, ...answers } = content as Record<string, unknown>;
        if (note !== undefined && body.note !== undefined) return bad();
        return await service.answers(game.slug, userId, {
          question: "whats-in",
          contentAnswers: answers,
          contentNote: note === undefined ? body.note : note,
        });
      }
      case "release":
        return await service.answers(game.slug, userId, { question: "when", release: body.release });
      case "address":
      case "madeWith":
      case "plays":
      case "players":
      case "servers":
      case "languages":
      case "offline":
      case "alsoTrue":
        return await service.changeField(game.slug, userId, key, body[key]);
      case "files":
        return await changeFiles(call, body.files);
      case "websites": {
        if (!Array.isArray(websites) || websites.some(value => typeof value !== "string")) return bad();
        const has = !!(game.repoFullName || game.zipName || game.heldAnswers?.files);
        if (has && game.pendingSince) await newGamesOpen();
        await service.answers(game.slug, userId, { question: "websites", connectHosts: websites });
        if (has)
          await gameFilesOf(call.event.locals.root).refresh(
            await ownGameOr404(service, game.slug, userId),
            newGamesOpen,
          );
        return;
      }
      case "ageRating":
      case "contentMarks":
        if (ageRating !== undefined && (typeof ageRating !== "string" || !ages.includes(ageRating))) return bad();
        if (contentMarks !== undefined && (!Array.isArray(contentMarks) || contentMarks.some(m => !marks.includes(m))))
          return bad();
        return await service.declareRating(
          game.slug,
          userId,
          ageRating as NonNullable<MakerGame["ageRating"]> | undefined,
          contentMarks as MakerGame["contentMarks"] | undefined,
        );
      case "playerCount":
        if (typeof playerCount !== "boolean") return bad();
        if (game.state !== "live") return problem(400, "This game isn't live.");
        return await setShowsPlayerCount(game, playerCount);
      default:
        return bad();
    }
  } catch (error) {
    if (!(error instanceof GameError)) throw error;
    const field = error.question === "marks" ? "marks" : key === "name" || key === "oneLine" ? key : null;
    return gameProblem(error, field ? { field } : {});
  }
}
