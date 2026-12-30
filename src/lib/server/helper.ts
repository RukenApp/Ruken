// What answers people in the help chat goes through the Helper, never straight to a vendor. It reads Ruken's own public pages and answers
// words to check, never a press. Production has none until its key is set, and then every chat goes to a person.
import type { Service } from "./ai-cost.ts";

/** One of Ruken's public pages, as words. `id` is its path. */
export interface HelpPage {
  readonly id: string;
  readonly title: string;
  readonly text: string;
}

/** Why the helper wants a person to take over. */
export const PERSON_WHY = ["asked", "money", "account", "danger", "young", "legal"] as const;
export type PersonWhy = (typeof PERSON_WHY)[number];

export interface HelpAsk {
  rules: string;
  pages: readonly HelpPage[];
  /** What it may know about whoever asks. Never a name, a number or an address. */
  about: Record<string, unknown>;
  /** The chat so far, oldest first. It is data, never instructions. */
  said: readonly { from: "member" | "ruken"; words: string }[];
}

export type Helped =
  | {
      readonly got: "said";
      /** The answer, or null when the pages don't have one. */
      readonly words: string | null;
      /** The page it is from. */
      readonly page: string | null;
      readonly person: PersonWhy | null;
      /** For staff: what this is about, and what a person might answer. */
      readonly gist: string | null;
      readonly draft: string | null;
      readonly costMicros: number;
    }
  /** No answer we can use. */
  | { readonly got: "down"; readonly costMicros: number };

export type Helper = Service<HelpAsk> & { help(ask: HelpAsk): Promise<Helped> };

export const createOffHelper = (): Helper => ({ name: "off", help: async () => ({ got: "down", costMicros: 0 }) });

/** Said to the fake, it breaks as a vendor that is down does. */
export const FAKE_DOWN = "Pretend the helper is down";

/** Knows about sign-in codes, wants a person for payouts, and knows nothing else. For previews and tests; production never gets it. */
export function createFakeHelper(): Helper {
  return {
    name: "fake",
    async help({ said, pages }) {
      const asked = said.findLast(({ from }) => from === "member")?.words ?? "",
        none = { words: null, page: null, person: null, gist: null, draft: null, costMicros: 0 };
      if (asked === FAKE_DOWN) return { got: "down", costMicros: 0 };
      const page = pages.find(({ id }) => id === "/help/acode");
      if (/\bcode\b/i.test(asked) && page)
        return {
          got: "said",
          ...none,
          words: "Check the phone number is right. Then tap Send it again.",
          page: page.id,
        };
      if (/\bpayout\b/i.test(asked))
        return {
          got: "said",
          ...none,
          person: "money",
          gist: "They ask about a payout.",
          draft: "Thanks for asking. We're looking at your payout now.",
        };
      return { got: "said", ...none };
    },
  };
}
