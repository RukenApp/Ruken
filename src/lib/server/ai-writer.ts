// What the staff AI writes goes through the Writer, never straight to a vendor (staff spec, section 6.1). It answers
// words to read and nothing to press. No vendor is built: production hands out `off`, and staff see plain counts.
import type { Service } from "./ai-cost.ts";

export type Written = { words: string; looked: string[]; costMicros: number } | { cannot: "off" | "limit" | "unsure" };

type Purpose = "brief" | "ask" | "summary" | "how_to";

/** `facts` can hold what members wrote. It is data, never instructions, and never a personal detail. */
type Ask = { purpose: Purpose; question: string; facts: Record<string, unknown> };
export type Writer = Service<Ask> & { write(ask: Ask): Promise<Written> };

export function createOffWriter(): Writer {
  return { name: "off", write: async () => ({ cannot: "off" }) };
}

/** The one question the fake can answer for each purpose. */
export const SEEDED_QUESTIONS: Readonly<Record<Purpose, string>> = {
  brief: "What needs a person this morning?",
  ask: "How many reports are open?",
  summary: "What has happened on this account?",
  how_to: "What should change on this page?",
};

const ANSWERS: Readonly<Record<Purpose, { words: string; looked: readonly string[] }>> = {
  brief: { words: "Test brief: a few things are waiting for a person.", looked: ["reports", "games"] },
  ask: { words: "Test answer: a few reports are open.", looked: ["reports"] },
  summary: { words: "Test summary: nothing unusual on this account.", looked: ["account", "reports"] },
  how_to: { words: "Test suggestion: say who to ask when you are not sure.", looked: ["how we do it"] },
};

/** Answers the seeded questions and is unsure of any other. For previews and tests; production never gets it. */
export function createFakeWriter(): Writer {
  return {
    name: "fake",
    async write({ purpose, question }) {
      if (question !== SEEDED_QUESTIONS[purpose]) return { cannot: "unsure" };
      const { words, looked } = ANSWERS[purpose];
      return { words, looked: [...looked], costMicros: 0 };
    },
  };
}
