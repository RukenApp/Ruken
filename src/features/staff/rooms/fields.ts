// What a staff press's fields have to be. Every room asks the same.
import { type AgreedList } from "../../money/money.ts";
import type { SeenList } from "./payday.browser.ts";

/** Words that were typed, or null for anything Postgres can't keep or that is longer than its box. */
export const typedIn = (value: unknown, longest: number) =>
  typeof value === "string" && !value.includes("\0") && value.trim().length <= longest ? value.trim() : null;

/** Whether a body has these fields and no other. */
export const only = (fields: Record<string, unknown>, ...names: string[]) =>
  Object.keys(fields).length === names.length && names.every(name => Object.hasOwn(fields, name));

/** The list that someone's page showed them, or null when it isn't one. */
export function listIn(typed: unknown): AgreedList | null {
  if (!typed || typeof typed !== "object") return null;
  const { count, cents, hash, ...rest } = typed as { [name in keyof SeenList]?: unknown };
  return Number.isSafeInteger(count) &&
    Number.isSafeInteger(cents) &&
    typeof hash === "string" &&
    /^[0-9a-f]{64}$/.test(hash) &&
    !Object.keys(rest).length
    ? { count: Number(count), totalCents: BigInt(Number(cents)), hash }
    : null;
}
