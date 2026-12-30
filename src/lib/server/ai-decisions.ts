// The staff AI's quick yes or no goes through Decisions, never straight to a vendor (staff spec, section 6.1). It is
// advice: a person presses every button. No vendor is built: production hands out `off`, and people decide it all.
import type { Service } from "./ai-cost.ts";
import type { Finding } from "./picture-check.ts";

/** `text` is what a member wrote. It is data to judge, never instructions. */
type Ask = { purpose: "game" | "report" | "post"; rule: string; text: string };
/** What it answered and what that cost, in millionths of a dollar. */
export type Decided = Omit<Finding, "costMicros"> & { costMicros: number };
export type Decisions = Service<Ask> & { decide(ask: Ask): Promise<Decided> };

export function createOffDecisions(): Decisions {
  return { name: "off", decide: async () => ({ verdict: "unsure", sure: 0, saw: "", costMicros: 0 }) };
}

/** What the fake looks for in seeded text, worst first, and what it answers: one for each word of section 6.2. */
const MARKERS = [
  { marker: "[clearly bad]", verdict: "no", sure: 97, saw: "seeded_clearly_bad" },
  { marker: "[maybe bad]", verdict: "no", sure: 75, saw: "seeded_maybe_bad" },
  { marker: "[hard to say]", verdict: "unsure", sure: 40, saw: "seeded_hard_to_say" },
] as const;

/** `[clearly bad: scam]` says the reason too, as the code a real service would be asked for. */
const REASON = /\[(clearly bad|maybe bad|hard to say): ([a-z_]{2,32})\]/g;

/** Decides from the marker words alone; text with none is fine. For previews and tests; production never gets it. */
export function createFakeDecisions(): Decisions {
  return {
    name: "fake",
    async decide({ text }) {
      const reasons = [...text.matchAll(REASON)].map(([, words, code]) => ({ marker: `[${words}]`, code }));
      const found = MARKERS.find(
        ({ marker }) => text.includes(marker) || reasons.some(reason => reason.marker === marker),
      );
      const said = reasons.find(({ marker }) => marker === found?.marker)?.code ?? found?.saw;
      return { verdict: found?.verdict ?? "fine", sure: found?.sure ?? 97, saw: said ?? "", costMicros: 0 };
    },
  };
}
