import type { AppRoot } from "../../lib/server/root.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError, type MakerGame } from "../games/games.ts";
import { githubOf } from "./github.ts";
import { pullGame } from "./pull.ts";
import { gameFilesRepository, type StillOpen } from "./repository.ts";

export { startGitHub, finishGitHub } from "./github-connect.ts";
export { gameFilesRepository, pullGame };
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
    /** Fetches a game's files. With `stillOpen` it sends the game too, once that has been asked again. */
    async pull(game: MakerGame, stillOpen?: StillOpen) {
      return pullGame({ github: await githubOf(root), files: root.files,
        repository: stillOpen ? gameFilesRepository(undefined, stillOpen) : repository }, game, !!stillOpen);
    },
  };
}
