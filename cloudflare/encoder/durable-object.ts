// One Durable Object per maker clip, and one for all fan clips. Each owns
// the Container that runs ffmpeg (server.ts). The site asks it to stream a clip; it sets an alarm and answers at
// once, and the alarm, which may run for minutes, does the work: an alarm is the one way a Durable Object keeps
// working with nobody waiting on it.
import { DurableObject } from "cloudflare:workers";
import {
  clipsToEncode,
  encoderOver,
  factsKeyOf,
  FAN_LIMIT_MS,
  isFanClipKey,
  makeFanLadder,
  makeLadder,
  NoContainer,
} from "../../src/features/games/ladders.ts";
import { waitsToGo } from "../../src/lib/files/removals.ts";
import { r2FileStore, type R2Bucket } from "../../src/lib/files/r2-store.ts";

export interface EncoderEnv {
  GAME_FILES: R2Bucket;
}

/** The port server.ts listens on in the Container. */
const PORT = 8080;
/** How long the Container is given to start answering, a half second at a time. */
const START_TRIES = 120;
const MINUTE = 60_000;
/** How often a maker's clip asks for a free container, once a minute, before it is left to the hourly job. */
const MOST_WAITS = 60;
/** The longest one of a maker's clips may take. An alarm is stopped after 15 minutes. */
const MAKER_LIMIT_MS = 12 * MINUTE;

export class ClipEncoder extends DurableObject<EncoderEnv> {
  readonly #look?: (post: string, round: number) => Promise<void>;

  constructor(ctx: DurableObjectState, env: EncoderEnv, look?: (post: string, round: number) => Promise<void>) {
    super(ctx, env);
    this.#look = look;
  }

  #serving = false;

  /** Streams the clip with this key, soon, and with `look` keeps what our AI looks at. Asking again while it waits only
   *  adds the look, as those can be turned on meanwhile. */
  async stream(clipKey: string, look = false): Promise<void> {
    if (isFanClipKey(clipKey)) throw new Error("Use the fan line");
    if ((await this.ctx.storage.get("clip")) !== undefined) {
      if (look) await this.ctx.storage.put("look", true);
      // An alarm that was stopped too often is never rung again, and its clip would hold this place for good.
      if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now());
      return;
    }
    await this.ctx.storage.put("look", look);
    await this.ctx.storage.put("clip", clipKey);
    await this.ctx.storage.setAlarm(Date.now());
  }

  /** Only the object named fan-clips receives these. Keep the head in storage until its container is gone.
   * Enqueues can arrive during an alarm, so both ends change the line in short transactions. */
  async line(key: string): Promise<void> {
    if (!isFanClipKey(key)) throw new Error("Invalid fan clip");
    await this.ctx.storage.transaction(async tx => {
      const line = (await tx.get<string[]>("line")) ?? [];
      if (!line.includes(key)) await tx.put("line", [...line, key]);
      if ((await tx.getAlarm()) === null) await tx.setAlarm(Date.now());
    });
  }

  async #next(key: string): Promise<void> {
    const files = r2FileStore(this.env.GAME_FILES),
      container = this.ctx.container;
    if (!container) throw new Error("ClipEncoder has no Container.");
    // An alarm that died may have left its process running. Never reuse that container.
    if (container.running) await container.destroy();
    if ((await clipsToEncode(files, Date.now(), 1, await waitsToGo(files))).length) {
      await this.ctx.storage.setAlarm(Date.now() + MINUTE);
      return;
    }
    let outcome: Awaited<ReturnType<typeof makeFanLadder>>;
    try {
      outcome = await makeFanLadder(
        {
          files,
          now: Date.now,
          encode: async original => {
            try {
              container.start({ enableInternet: false });
            } catch {
              throw new NoContainer();
            }
            const port = container.getTcpPort(PORT);
            await within(AbortSignal.timeout(MINUTE), signal => ready(port, signal));
            // Give the server a further minute to answer after it kills a slow process.
            return within(AbortSignal.timeout(FAN_LIMIT_MS + MINUTE), async signal => {
              const body = await encoderOver(port, "http://encoder", signal)(original, true);
              return body.pipeThrough(new TransformStream(), { signal });
            });
          },
        },
        key,
      );
    } finally {
      if (container.running) await container.destroy();
    }
    // The app records the sizes and takes the look in its own request. A lost request is recovered by the hourly job.
    if (outcome === "done" && this.#look) {
      try {
        if (await files.head(factsKeyOf(key))) {
          const [, post, round] = key.split("/");
          await within(AbortSignal.timeout(MINUTE), () => this.#look!(post!, Number(round)));
        }
      } catch {
        console.error("A fan clip was left for the hourly look");
      }
    }
    await this.ctx.storage.transaction(async tx => {
      const line = await tx.get<string[]>("line");
      if (line?.[0] !== key) return;
      if (outcome !== "busy") line.shift();
      if (outcome === "retry") line.push(key);
      if (line.length) {
        await tx.put("line", line);
        await tx.setAlarm(Date.now() + (outcome === "busy" ? 5 * MINUTE : 0));
      } else await tx.delete("line");
    });
  }

  override async alarm(): Promise<void> {
    const clipKey = await this.ctx.storage.get<string>("clip");
    if (clipKey === undefined) {
      if (this.#serving) return;
      this.#serving = true;
      try {
        const first = (await this.ctx.storage.get<string[]>("line"))?.[0];
        if (first) await this.#next(first);
      } finally {
        this.#serving = false;
      }
      return;
    }
    const container = this.ctx.container;
    if (container === undefined) throw new Error("ClipEncoder has no Container.");
    let waits = false;
    try {
      const port = container.getTcpPort(PORT);
      try {
        if (!container.running) container.start({ enableInternet: false });
        await ready(port);
      } catch (problem) {
        // All containers are at work on other clips, so this one waits its turn.
        const asked = ((await this.ctx.storage.get<number>("waits")) ?? 0) + 1;
        if (asked > MOST_WAITS) throw problem;
        waits = true;
        await this.ctx.storage.put("waits", asked);
        await this.ctx.storage.setAlarm(Date.now() + MINUTE);
        return;
      }
      const outcome = await makeLadder(
        {
          files: r2FileStore(this.env.GAME_FILES),
          // A clip made to keep ffmpeg busy would outlive the alarm, leave no mark of its failure and be tried again for ever.
          encode: (original, look) =>
            within(AbortSignal.timeout(MAKER_LIMIT_MS), () => encoderOver(port)(original, look)),
          now: () => Date.now(),
          look: await this.ctx.storage.get<boolean>("look"),
        },
        clipKey,
      );
      console.log(`${clipKey}: ${outcome}`);
    } finally {
      // The job is done either way: a failure is marked beside the clip, and the hourly job tries it again.
      if (!waits) {
        await this.ctx.storage.delete("clip");
        await this.ctx.storage.delete("look");
        await this.ctx.storage.delete("waits");
      }
      if (container.running) await container.destroy();
    }
  }
}

/** Waits until the encoder answers its health check. */
async function ready(port: Fetcher, signal?: AbortSignal): Promise<void> {
  for (let tries = 0; tries < START_TRIES; tries++) {
    signal?.throwIfAborted();
    try {
      const response = await port.fetch("http://encoder/health", signal ? { signal } : {});
      void response.body?.cancel().catch(() => {});
      if (response.ok) return;
      if (signal && response.status === 503) throw new NoContainer();
    } catch (problem) {
      if (problem instanceof NoContainer) throw problem;
      // Not listening yet.
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error("The encoder did not start.");
}

/** A port may never answer, even when its fetch is aborted. */
async function within<T>(signal: AbortSignal, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const late = new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
  return Promise.race([run(signal), late]);
}
