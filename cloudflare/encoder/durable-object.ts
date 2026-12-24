// The encoder's Durable Object: one per clip (named by its key), so a clip is never encoded twice at once. It owns
// the Container that runs ffmpeg (server.ts). The site asks it to stream a clip; it sets an alarm and answers at
// once, and the alarm, which may run for minutes, does the work: an alarm is the one way a Durable Object keeps
// working with nobody waiting on it.
import { DurableObject } from "cloudflare:workers";
import { encoderOver, makeLadder } from "../../src/features/games/ladders.ts";
import { r2FileStore, type R2Bucket } from "../../src/lib/files/r2-store.ts";

interface Env {
  GAME_FILES: R2Bucket;
}

/** The port server.ts listens on in the Container. */
const PORT = 8080;
/** How long the Container is given to start answering, a half second at a time. */
const START_TRIES = 120;

export class ClipEncoder extends DurableObject<Env> {
  /** Streams the clip with this key, soon, and with `look` keeps what our AI looks at. Asking again while it is waiting or running changes nothing. */
  async stream(clipKey: string, look = false): Promise<void> {
    if ((await this.ctx.storage.get("clip")) !== undefined) return;
    await this.ctx.storage.put("look", look);
    await this.ctx.storage.put("clip", clipKey);
    await this.ctx.storage.setAlarm(Date.now());
  }

  override async alarm(): Promise<void> {
    const clipKey = await this.ctx.storage.get<string>("clip");
    if (clipKey === undefined) return;
    const container = this.ctx.container;
    if (container === undefined) throw new Error("ClipEncoder has no Container.");
    try {
      if (!container.running) container.start({ enableInternet: false });
      const port = container.getTcpPort(PORT);
      await ready(port);
      const outcome = await makeLadder(
        {
          files: r2FileStore(this.env.GAME_FILES), encode: encoderOver(port), now: () => Date.now(),
          look: await this.ctx.storage.get<boolean>("look"),
        },
        clipKey,
      );
      console.log(`${clipKey}: ${outcome}`);
    } finally {
      // The job is done either way: a failure is marked beside the clip, and the hourly job tries it again.
      await this.ctx.storage.delete("clip");
      await this.ctx.storage.delete("look");
      if (container.running) await container.destroy();
    }
  }
}

/** Waits until the encoder answers its health check. */
async function ready(port: Fetcher): Promise<void> {
  for (let tries = 0; tries < START_TRIES; tries++) {
    try {
      if ((await port.fetch("http://encoder/health")).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("The encoder did not start.");
}
