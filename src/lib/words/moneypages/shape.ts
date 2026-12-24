import type { Widen } from "../shape.ts";
import type { words } from "./en.ts";

export type MoneyPageWords = Widen<typeof words>;
