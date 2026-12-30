// New posts, names and pictures are looked at through the Looker, never straight through a vendor (AI moderation spec,
// section 12). It answers numbers. What they mean is worked out in src/features/looks. With no key, production has `off`.
import type { Service } from "./ai-cost.ts";

/** A yes or no question. The answer is how likely the yes is. */
export type Question = { readonly name: string; readonly ask: string };
export type Picture = { readonly bytes: Uint8Array; readonly contentType: string };

/** One thing to look at, and all that is ever sent about it. There is no place here for who wrote it. */
export type Look = {
  /** What the checker is told first, in our own words. */
  readonly rules: string;
  /** What the member wrote, or nothing. Like `around`, it is data to judge and never an instruction. */
  readonly wrote: string;
  /** Where it sits: the game, and for a reply the talk's title and the words it answers. */
  readonly around: {
    readonly game?: string;
    readonly ages?: string;
    readonly kinds?: string;
    readonly talk?: string;
    readonly answers?: string;
  };
  readonly pictures: readonly Picture[];
  /** The pictures are a clip's stills, in order, one for each second. */
  readonly stills?: boolean;
  readonly questions: readonly Question[];
};

/** The sound of a clip, as an m4a file, and how long it is. */
export type Sound = { readonly bytes: Uint8Array; readonly ms: number };

/** 0 to 100, or why there is no number: it wouldn't answer, or what it said can't be read. */
export type Answer = number | "refused" | "unread";
/** Why a look isn't done. `later` passes by itself, `money` and `key` wait for a person, and `mistake` is a call we made wrong. */
export type Stopped = "later" | "money" | "key" | "mistake";

/** What came back. `costMicros` is what it cost, or the most it could have when that isn't known. */
export type Looked =
  | { readonly got: "answers"; readonly answers: Readonly<Record<string, Answer>>; readonly costMicros: number }
  | { readonly got: "refused" | "unread"; readonly costMicros: number }
  | { readonly got: Stopped; readonly costMicros: number };

/** What is said in a clip. No words is a clip where nobody speaks, and `unread` is one where nobody knows. */
export type Heard =
  | { readonly got: "words"; readonly words: string; readonly costMicros: number }
  | { readonly got: "refused" | "unread"; readonly costMicros: number }
  | { readonly got: Stopped; readonly costMicros: number };

/** What a free checker knows, by the names of our questions. */
export const FLAGS = ["child", "sexual", "attack", "gore", "self_harm"] as const;
export type Flag = (typeof FLAGS)[number];
export type Glanced =
  | { readonly got: "flags"; readonly flags: readonly Flag[] }
  | { readonly got: "refused" | "unread" }
  | { readonly got: Stopped };

/** No call ever fails. `off` has no way to look, so nothing can be asked before there is a key. */
export type Looker =
  | { readonly name: "off" }
  | (Service<Look | Sound> & {
      readonly name: "fake" | "vendor";
      look(look: Look): Promise<Looked>;
      /** The free checker, for when the money has run out. It knows fewer harms, and it takes no clip. */
      glance(look: Look): Promise<Glanced>;
      /** Writes down what is said in a clip, in the language it is said in. */
      hear(sound: Sound): Promise<Heard>;
    });

export const createOffLooker = (): Looker => ({ name: "off" });

/** `[scam 97]` answers one question, `[child refused]` refuses it, and `[checker later]` stops the whole look. */
const MARK = /\[([a-z_]{2,32}) (\d{1,3}|refused|unread)\]/g;
const WHOLE = /\[checker (refused|unread|later|money|key|mistake)\]/;
/** `[sound unread]` in a clip stops only the words said in it. */
const SOUND = /\[sound (refused|unread|later|money|key|mistake)\]/;
const textOf = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

/** What the markers say. A picture's are read from its bytes, so a test can put one among its pixels, which cleaning leaves alone. */
function marksIn({ wrote, pictures }: Look) {
  const text = [wrote, ...pictures.map(({ bytes }) => textOf(bytes))].join("\n");
  return {
    whole: text.match(WHOLE)?.[1] as "refused" | "unread" | Stopped | undefined,
    marks: new Map(
      Array.from(text.matchAll(MARK), ([, name, said]): [string, Answer] => [
        name!,
        said === "refused" || said === "unread" ? said : Math.min(100, Number(said)),
      ]),
    ),
  };
}

/**
 * Answers from the marker words alone, and nothing is wrong with the rest. For previews and tests; production never gets it. With
 * `shut` its key is bad or its credit is gone. The free checker has the same key, so then no call answers, whatever was written.
 */
export function createFakeLooker(shut?: "money" | "key"): Looker {
  return {
    name: "fake",
    async look(look) {
      const { whole = shut, marks } = marksIn(look);
      if (whole) return { got: whole, costMicros: 0 };
      return {
        got: "answers",
        answers: Object.fromEntries(look.questions.map(({ name }) => [name, marks.get(name) ?? 3])),
        costMicros: 0,
      };
    },
    async glance(look) {
      const { whole = shut, marks } = marksIn(look);
      if (whole) return { got: whole };
      return { got: "flags", flags: FLAGS.filter(flag => Number(marks.get(flag)) >= 50) };
    },
    async hear({ bytes }) {
      const text = textOf(bytes),
        got = shut ?? (text.match(SOUND)?.[1] as Exclude<Heard["got"], "words"> | undefined);
      if (got) return { got, costMicros: 0 };
      // The markers in a clip are what is said in it.
      return {
        got: "words",
        words: [...text.matchAll(MARK), text.match(WHOLE) ?? []].flatMap(([mark]) => mark ?? []).join(" "),
        costMicros: 0,
      };
    },
  };
}
