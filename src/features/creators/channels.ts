import { createHash, randomBytes } from "node:crypto";
import { systemClock } from "../../lib/clock.ts";
import type { Viewer } from "../accounts/accounts.ts";
import { streamsOf } from "./adapters.ts";
import type { Place, Streams } from "./ports.ts";
import { consume, keepChannel, linked, remember, unlink } from "./store/channels.ts";

export { letChannelOn } from "./store/reports.ts";

// A creator's own channel on Twitch or Kick: section 4.1 of the Slice 10a spec. Unit A11.

type Person = Pick<Viewer, "userId" | "sessionId" | "ageBand">;
type Root = Parameters<typeof streamsOf>[0];
const random = () => randomBytes(32).toString("base64url");
const hash = (value: string) => createHash("sha256").update(value);

/** Starts the trip to the place's own sign-in, which is good once, for ten minutes and for this session. */
export async function linkChannel(
  root: Root,
  viewer: Person,
  place: Place,
  clock = systemClock,
  service: Streams = streamsOf(root, place, clock),
): Promise<{ go: URL } | { problem: "age" | "linked" | "down" }> {
  if (viewer.ageBand !== "adult") return { problem: "age" };
  const { userId, sessionId } = viewer;
  try {
    if (await linked(userId, place)) return { problem: "linked" };
    const state = random(),
      verifier = random();
    const go = service.signIn(state, hash(verifier).digest("base64url"));
    await remember({
      userId,
      sessionId,
      place,
      stateHash: hash(state).digest("hex"),
      verifier,
      until: new Date(clock.epochMs() + 600_000),
    });
    return { go };
  } catch {
    // A provider's error or a database diagnostic can contain the whole request.
    return { problem: "down" };
  }
}

/**
 * What the way back came to. It deletes the trip's row first, so an address works once. `taken`: another member linked that channel. `kept`: another
 * member unlinked it, and it is still here. The same member links theirs again at once. The code in that address never reaches a log or an error.
 */
export async function finishLink(
  root: Root,
  viewer: Person | null,
  place: Place,
  back: { state: string; code: string | null },
  clock = systemClock,
  service?: Streams,
): Promise<"linked" | "said-no" | "stale" | "taken" | "kept" | "down"> {
  try {
    const ask = await consume(hash(back.state).digest("hex"));
    if (
      !ask ||
      viewer?.ageBand !== "adult" ||
      ask.place !== place ||
      ask.userId !== viewer.userId ||
      ask.sessionId !== viewer.sessionId ||
      ask.until.getTime() <= clock.epochMs()
    )
      return "stale";
    if (!back.code) return "said-no";
    const who = await (service ?? streamsOf(root, place, clock)).who(back.code, ask.verifier);
    if (typeof who === "string") return who;
    return await keepChannel(viewer.userId, place, who, clock);
  } catch {
    return "down";
  }
}
/** Ends any stream of it and hides the channel. The sweep deletes it once `CHANNEL_KEPT_MS` have passed and nothing about a stream of it is open. False when there was none. It asks no gate, so it works also once that is shut again. */
export const unlinkChannel = (userId: string, place: Place, clock = systemClock) => unlink(userId, place, clock);
