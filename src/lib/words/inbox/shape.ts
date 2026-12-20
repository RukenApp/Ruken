import type { Widen } from "../shape.ts";
import type { words } from "./en.ts";

export type InboxWordsShape = Widen<typeof words>;
