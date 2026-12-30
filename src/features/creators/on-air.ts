import { systemClock, type Clock } from "../../lib/clock.ts";
import { provenSession } from "../play/play.ts";
import { streamsOf } from "./adapters.ts";
import { gate } from "./gates.ts";
import type { Live, Place, PostCard, Streams } from "./ports.ts";
import type { ChannelAnswer } from "./states.ts";
import { askNow, applyAnswer } from "./store/on-air.ts";

// Whether a creator who plays is live at that moment: section 4.2 of the Slice 10a spec. Unit A12.

/** The play page of somebody with a channel says that they play. The session's token proves it. `no`: the token isn't good. */
export async function onAir(
  root: Parameters<typeof streamsOf>[0],
  userId: string,
  play: { session: string; token: string },
  clock: Clock = systemClock,
  service: (place: Place) => Pick<Streams, "live"> = place => streamsOf(root, place, clock),
): Promise<"live" | "not-live" | "no"> {
  if (!gate(root, "streams")) return "no";
  const proof = await provenSession({ sessionId: play.session, token: play.token }, clock);
  if (typeof proof === "string" || proof.userId !== userId) return "no";
  if (proof.basis === "playtest") return "not-live";
  const playing = { userId, gameId: proof.gameId, session: play.session };
  const { asks, live } = await askNow(playing, clock);
  // Both places can answer at once. There is no database lock or transaction across either call.
  const answers = await Promise.all(
    asks.map(async ask => {
      const found = (await service(ask.place).live([ask.placeUserId])).get(ask.placeUserId) ?? "down";
      const answer: ChannelAnswer =
        typeof found === "string"
          ? found === "not-live"
            ? "not_live"
            : found
          : found.grownUps === "no"
            ? "live"
            : found.grownUps === "yes"
              ? "grown_ups"
              : "unsure";
      const stream: Live | null = typeof found === "string" ? null : found;
      return { ask, answer, stream };
    }),
  );
  let showing = live;
  for (const result of answers) if (await applyAnswer(playing, result, clock)) showing = true;
  return showing ? "live" : "not-live";
}
/** Use the same visibility decision and clock as the card, without a second read or a call to the place. */
export function isLive({ seen, about }: PostCard) {
  if (seen.hidden || !("place" in about) || (seen.state !== "live" && seen.state !== "ended")) return null;
  return { live: seen.state === "live", watching: seen.state === "live" ? about.watching : null };
}
