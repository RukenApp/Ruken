// The shape every language file takes: en.ts's keys with each word widened to any string, each list kept at its
// length, and each word that takes a value kept with the same inputs. A language file ends `satisfies WordsShape`,
// so the type check fails the moment it misses a key en.ts has (or adds one en.ts lacks).
import type { words } from "./en.ts";

export type Widen<T> = T extends string
  ? string
  : T extends (...args: infer Inputs) => unknown
    ? (...args: Inputs) => string
    : { readonly [K in keyof T]: Widen<T[K]> };

export type WordsShape = Widen<typeof words>;
