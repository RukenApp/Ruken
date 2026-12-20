import type { Clock } from "../../lib/clock.ts";

export const topics = ["wont_start", "save", "other"] as const;
export type OfferedTopic = typeof topics[number];
export const offered = (value: unknown) => topics.find(topic => topic === value);

export function readWords(value: unknown) {
  const words = typeof value === "string" ? value.trim() : "";
  return words && !words.includes("\0") && [...words].length <= 1000 ? words : null;
}

type Message = { fromMaker: boolean; madeAt: Date };
export function threadState(state: "open" | "fixed", last: Message | undefined, clock: Clock) {
  if (state === "fixed") return "fixed";
  if (last?.fromMaker) return "answered";
  return last && clock.epochMs() - last.madeAt.getTime() >= 48 * 3600_000 ? "waiting" : "sent";
}

export function fiveInRow(messages: readonly Pick<Message, "fromMaker">[]) {
  return messages.length >= 5 && messages.slice(-5).every(row => !row.fromMaker);
}

export interface Thread {
  id: string;
  game: { slug: string; name: string; picture?: string };
  maker: string;
  photo?: string;
  topic: OfferedTopic;
  state: ReturnType<typeof threadState>;
  waiting: boolean;
  messages: (Message & { id: string; hidden: boolean; words: string | null })[];
}
