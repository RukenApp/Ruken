import type { AppRoot } from "../../lib/server/root.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError, mergedAnswers, type MakerGame, type StillOpen } from "../games/games.ts";
import { githubOf } from "./github.ts";
import { pullGame } from "./pull.ts";
import { gameFilesRepository } from "./repository.ts";
import { uploadsOf } from "./uploads.ts";
import { copyFiles, landZip } from "./zip-game.ts";

export { startGitHub, finishGitHub } from "./github-connect.ts";
export { gameFilesRepository, pullGame };
export { dropOldUploads, uploadsOf } from "./uploads.ts";
export { copyFiles, landZip } from "./zip-game.ts";
export type * from "./ports.ts";

export function gameFilesOf(root: Pick<AppRoot, "auth" | "github" | "files">) {
  const repository = gameFilesRepository();
  return {
    connected: repository.connected,
    repositories: repository.repositories,
    files: repository.files,
    makerReport: repository.makerReport,
    async branchesOf(userId: string, repo: string) {
      const installation = await repository.installation(userId, repo);
      if (!installation) throw new GameError(pickMakerWords("en").gameFiles.notVisible, 403, "files");
      return (await githubOf(root)).branchesOf(repo, installation);
    },
    uploads: (game: Pick<MakerGame, "publicId">) => uploadsOf(root.files, game),
    /** Makes a .zip whose parts are all here the game's newest files. The parts go, unless it can be tried again as it is. */
    async land(game: MakerGame, id: string, stillOpen: StillOpen) {
      const uploads = uploadsOf(root.files, game), upload = await uploads.whole(id);
      try {
        const pull = await landZip({ files: root.files, repository: gameFilesRepository(undefined, stillOpen) }, game, upload);
        await uploads.drop(id);
        return { name: upload.name, bytes: pull.totalBytes };
      } catch (error) {
        if (error instanceof GameError && error.status === 400) await uploads.drop(id);
        throw error;
      }
    },
    /** Gives a game its files again under the websites it uses now: from GitHub, or the ones we have when they came in a .zip. */
    async refresh(game: MakerGame, stillOpen: StillOpen) {
      const from = { ...game, ...mergedAnswers(game) };
      if (from.repoFullName) await this.pull(game, stillOpen);
      else if (from.zipName) await copyFiles({ files: root.files, repository: gameFilesRepository(undefined, stillOpen) }, game);
    },
    /** What is newest on GitHub for this game. Null for a game whose files come in a .zip. */
    async newest(game: MakerGame) {
      const { repoFullName, repoBranch } = { ...game, ...mergedAnswers(game) };
      if (!repoFullName) return null;
      const installation = await repository.installation(game.makerUserId, repoFullName);
      if (!installation) throw new GameError(pickMakerWords("en").gameFiles.notVisible, 403, "files");
      return (await githubOf(root)).commitOf(repoFullName, repoBranch, installation);
    },
    /** Fetches a game's files, and sends the game too with `send`. When they go to a person, `stillOpen` is asked again first. */
    async pull(game: MakerGame, stillOpen: StillOpen, send = false) {
      return pullGame({ github: await githubOf(root), files: root.files, repository: gameFilesRepository(undefined, stillOpen) }, game, send);
    },
  };
}
