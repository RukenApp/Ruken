import type { Widen } from "../shape.ts";
import type { words } from "./en.ts";

export type YouWords = Widen<typeof words>;
