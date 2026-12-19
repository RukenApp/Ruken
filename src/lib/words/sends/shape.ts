import type { Widen } from "../shape.ts";
import type { words } from "./en.ts";

export type SendWords = Widen<typeof words>;
