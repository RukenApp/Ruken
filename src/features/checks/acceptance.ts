import { asked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";

export const ACCEPTANCE_FLOOR = 20;
export const ACCEPTANCE_DAYS = 90;
export interface AcceptanceCounts {
  decided: number;
  accepted: number;
}

export function acceptancePercent({ decided, accepted }: AcceptanceCounts) {
  if (decided < ACCEPTANCE_FLOOR) return null;
  return accepted ? Math.max(1, Math.round((accepted * 100) / decided)) : 0;
}

export function acceptanceWords(counts: AcceptanceCounts) {
  const words = pickMakerWords(asked()).checks;
  const percent = acceptancePercent(counts);
  return percent === null ? words.personal : words.rate(percent);
}
