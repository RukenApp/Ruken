// The backup's own small Worker (`ruken-backup`). It alone can write to the backups' bucket, so nothing that goes wrong in the
// site can reach them. It has no address: a cron runs it, and the site's hourly report asks it how old the copies are.
import { WorkerEntrypoint } from "cloudflare:workers";
import { copyFiles, newestCopies, type Bucket } from "./copy.ts";

interface Env {
  GAME_FILES: Bucket;
  BACKUPS: Bucket;
}

export default class Backup extends WorkerEntrypoint<Env> {
  async scheduled() {
    await copyFiles(this.env.GAME_FILES, this.env.BACKUPS, new Date());
  }
  newestCopies() {
    return newestCopies(this.env.BACKUPS);
  }
  fetch() {
    return new Response(null, { status: 404 });
  }
}
