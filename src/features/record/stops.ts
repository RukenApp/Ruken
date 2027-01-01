// When a call that costs money has to wait (AI moderation spec, section 7).
import type { AiLane, AiStop } from "./ports.ts";

/**
 * How much of the month's limit each lane may use, in hundredths. The last fifth is kept from words, for pictures and clips, and from
 * languages, since a page can be read as it was written. Help chats stop at half, because a person can answer those, and the checks that keep people
 * safe go on.
 */
const SHARE: Readonly<Record<AiLane, number>> = { words: 80, pictures: 100, staff: 100, help: 50, languages: 80 };
/** How much of it one day may use, so a flood can't use up a month. */
const A_DAY: Readonly<Record<AiLane, number>> = { words: 10, pictures: 10, staff: 10, help: 5, languages: 10 };

/** Whether this much more stays within a share of the limit. Once a share is used up nothing goes on, not even a free call. */
function fits(used: number, micros: number, limit: number, share: number) {
  const most = Math.floor((limit * share) / 100);
  return used < most && used + micros <= most;
}

/** What stops a call that can cost `micros`, or null. `month` and `day` are what is spent and set aside so far. The longest stop is named. */
export function stopFor(
  { limit, month, day }: { limit: number; month: number; day: number },
  lane: AiLane,
  micros: number,
): AiStop | null {
  if (!fits(month, micros, limit, 100)) return "month";
  if (!fits(month, micros, limit, SHARE[lane])) return "words";
  return fits(day, micros, limit, A_DAY[lane]) ? null : "day";
}
