import type { Widen } from "../shape.ts";
import type { words } from "./en.ts";

export type TalkWords = Widen<typeof words>;
