import type { AppRoot } from "../../lib/server/root.ts";
import { asked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import {
  GameError,
  hasChanges,
  mergedAnswers,
  mustBeWhole,
  recordClips,
  type MakerGame,
  type StillOpen,
} from "../games/games.ts";
import { editionFilesOf } from "./editions.ts";
import { githubOf } from "./github.ts";
import { pullGame } from "./pull.ts";
import { gameFilesRepository } from "./repository.ts";
import { noRoomFor } from "./room.ts";
import { partsOf, uploadsOf } from "./uploads.ts";
import { copyFiles, landZip } from "./zip-game.ts";

export function gameFilesOf(root: Pick<AppRoot, "auth" | "github" | "files">) {
  const repository = gameFilesRepository();
  return {
    connected: repository.connected,
    repositories: repository.repositories,
    files: repository.files,
    makerReport: repository.makerReport,
    async branchesOf(userId: string, repo: string) {
      const installation = await repository.installation(userId, repo);
      if (!installation) throw new GameError(pickMakerWords(asked()).gameFiles.notVisible, 403, "files");
      return (await githubOf(root)).branchesOf(repo, installation);
    },
    uploads(game: Pick<MakerGame, "publicId" | "makerUserId">) {
      const uploads = uploadsOf(root.files, game);
      return {
        ...uploads,
        /** What waits for their other games counts here too, or parts nobody unpacks would be room without an end. */
        start: (input: Record<string, unknown>) =>
          uploads.start(input, async size => {
            const full = await noRoomFor(root.files, repository, game.makerUserId, size, publicId =>
              publicId === game.publicId ? [] : [partsOf(publicId)],
            );
            if (full) throw new GameError(full.problem, 400, "files");
          }),
      };
    },
    /**
     * Makes a .zip whose parts are all here the game's newest files, or those of a version beside it (`editionId`). The parts go, unless
     * it can be tried again as it is.
     */
    async land(game: MakerGame, id: string, stillOpen: StillOpen, editionId?: string) {
      const uploads = uploadsOf(root.files, game),
        before = await uploads.landed(id);
      if (before) return before;
      // It would take the place of what waits. A .zip says "other" itself when nobody said what the game is made with.
      if (!editionId && game.state === "live" && game.pendingSince)
        mustBeWhole({ ...game, madeWith: game.madeWith ?? "other" });
      try {
        const upload = await uploads.whole(id);
        const pull = editionId
          ? await editionFilesOf(root, game, editionId).zip(upload)
          : await landZip({ files: root.files, repository: gameFilesRepository(undefined, stillOpen) }, game, upload);
        const landed = { name: upload.name, bytes: pull.totalBytes };
        // The files are the game's from here on, whatever happens to the parts.
        await uploads.settle(id, landed).catch(() => {});
        return landed;
      } catch (error) {
        if (!(error instanceof GameError)) throw error;
        if (error.status === 400) await uploads.drop(id);
        // Asked twice at once, the first can have landed while this one was at work.
        const meanwhile = error.status === 409 && (await uploads.landed(id).catch(() => null));
        if (meanwhile) return meanwhile;
        throw error;
      }
    },
    /** Gives a game its files again under the websites it uses now: from GitHub, or the ones we have when they came in a .zip. */
    async refresh(game: MakerGame, stillOpen: StillOpen) {
      const from = { ...game, ...mergedAnswers(game) };
      if (from.repoFullName) await this.pull(game, stillOpen);
      else await this.settle(game, stillOpen);
    },
    /**
     * Asked before a game is sent as it is: files from a .zip are held against its answers of now. GitHub's are copied again instead.
     * With `send` a game that needed a new copy is sent with it. Says whether it was.
     */
    async settle(game: MakerGame, stillOpen: StillOpen, send = false) {
      const from = { ...game, ...mergedAnswers(game) };
      if (from.repoFullName || !from.zipName) return false;
      if (send) await recordClips(root.files, game.id);
      return (
        (await copyFiles({ files: root.files, repository: gameFilesRepository(undefined, stillOpen) }, game, send)) &&
        send
      );
    },
    /** Whether what is newest on GitHub waits for a check already, as when the answer to sending it got lost. Its scan follows the answers of now. */
    async sentAlready(game: MakerGame) {
      const { pendingSince, pendingPullId, livePullId, pullProblem, toFix } = game;
      if (!pendingSince || !pendingPullId || pendingPullId === livePullId || pullProblem || toFix.length) return false;
      const [newest, was] = await Promise.all([this.newest(game), repository.scanned(pendingPullId)]);
      if (
        !newest ||
        was?.commitSha !== newest.sha ||
        was.connectHosts.join() !== (game.heldAnswers?.other_websites ?? game.connectHosts).join()
      )
        return false;
      await copyFiles({ files: root.files, repository }, game);
      return true;
    },
    /**
     * Sends what changed in a live game without copying its files from GitHub, when what is newest there is what we have. New websites
     * get a new copy of ours. Says whether it did: when it didn't, there are newer files, or ours can't be used.
     */
    async sendSame(game: MakerGame, stillOpen: StillOpen, send: () => Promise<unknown>) {
      const from = game.pendingPullId ?? game.livePullId;
      if (
        game.state !== "live" ||
        !from ||
        game.pullProblem ||
        game.toFix.some(part => part === "files") ||
        !hasChanges(game)
      )
        return false;
      const [newest, was] = await Promise.all([this.newest(game), repository.copied(from)]);
      if (!newest || was?.commitSha !== newest.sha) return false;
      if (was.connectHosts.join() !== { ...game, ...mergedAnswers(game) }.connectHosts.join()) {
        // Files from before we scanned them have nothing to hold against the answers. They can only go as they are.
        if (!was.scan) return false;
        mustBeWhole(game);
      }
      if (
        !was.scan ||
        !(await copyFiles({ files: root.files, repository: gameFilesRepository(undefined, stillOpen) }, game, true))
      )
        await send();
      return true;
    },
    /** What is newest on GitHub for this game. Null for a game whose files come in a .zip. */
    async newest(game: MakerGame) {
      const { repoFullName, repoBranch } = { ...game, ...mergedAnswers(game) };
      if (!repoFullName) return null;
      const installation = await repository.installation(game.makerUserId, repoFullName);
      if (!installation) throw new GameError(pickMakerWords(asked()).gameFiles.notVisible, 403, "files");
      return (await githubOf(root)).commitOf(repoFullName, repoBranch, installation);
    },
    /** Fetches a game's files, and sends the game too with `send`. When they go to a person, `stillOpen` is asked again first. */
    async pull(game: MakerGame, stillOpen: StillOpen, send = false) {
      return pullGame(
        { github: await githubOf(root), files: root.files, repository: gameFilesRepository(undefined, stillOpen) },
        game,
        send,
      );
    },
  };
}
