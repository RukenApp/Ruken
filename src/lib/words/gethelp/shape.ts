import type { Widen } from "../shape.ts";
import type { words } from "./en.ts";

export type GetHelpWordsShape = Widen<typeof words>;
