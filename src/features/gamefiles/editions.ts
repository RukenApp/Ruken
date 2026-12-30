import type { AppRoot } from "../../lib/server/root.ts";
import { clearedHeld, filesFrom, mergedAnswers, type MakerGame } from "../games/games.ts";
import { githubOf } from "./github.ts";
import { pullGame } from "./pull.ts";
import { editionFilesRepository } from "./repository.ts";
import { landZip } from "./zip-game.ts";
import type { Upload } from "./uploads.ts";

type From = { repoFullName: string | null; repoBranch: string | null; repoFolder: string };

/** The game as its files are read for one version: what its maker says of it now, with this version's own place to get them. */
const sourceOf = (game: MakerGame, from: From) => ({ ...game, ...mergedAnswers(game), ...clearedHeld, ...from });

export function editionFilesOf(root: Pick<AppRoot, "auth" | "github" | "files">, game: MakerGame, editionId: string) {
  const repository = editionFilesRepository(editionId),
    { files } = root;
  return {
    /** Copies a version's files from GitHub: what is newest on the branch its maker picked. */
    async pull(input: Record<string, unknown>) {
      const { repoFullName, repoBranch, repoFolder } = filesFrom({ ...input, madeWith: "other", connectHosts: [] });
      return pullGame(
        { github: await githubOf(root), files, repository },
        sourceOf(game, { repoFullName, repoBranch, repoFolder }),
      );
    },
    zip: (upload: Upload) =>
      landZip({ files, repository }, sourceOf(game, { repoFullName: null, repoBranch: null, repoFolder: "" }), upload),
  };
}
