// The backup's own small Worker (`ruken-backup`). It alone can write to the backups' bucket, so nothing that goes wrong in the
// site can reach them. It has no address: a cron runs it, and the site's hourly report asks it how old the copies are.
import { WorkerEntrypoint } from "cloudflare:workers";
import { copyFiles, MOST_A_RUN, newestCopies, RUN_MS, type Bucket } from "./copy.ts";

interface Env {
  GAME_FILES: Bucket;
  BACKUPS: Bucket;
}

export default class Backup extends WorkerEntrypoint<Env> {
  async scheduled() {
    const now = new Date(),
      end = now.getTime() + RUN_MS;
    await copyFiles(this.env.GAME_FILES, this.env.BACKUPS, now, MOST_A_RUN, () => Date.now() < end);
  }
  newestCopies() {
    return newestCopies(this.env.BACKUPS);
  }
  fetch() {
    return new Response(null, { status: 404 });
  }
}
