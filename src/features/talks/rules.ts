import { match } from "../../params/id.ts";
import type { Sort } from "./ports.ts";

type Fields = Record<string, unknown>;
export function clean(value: unknown, max: number) {
  if (typeof value !== "string" || value.includes("\0") || /[\ud800-\udfff]/u.test(value)) return null;
  const text = value.trim();
  return text && [...text].length <= max ? text : null;
}

export function readTopic(fields: Fields) {
  const title = clean(fields.title, 80),
    body = clean(fields.body, 2000);
  return Object.keys(fields).length === 2 && title && (fields.body === null || body) ? { title, body } : null;
}

export function mayPost(maker: boolean, seconds: number) {
  return maker || seconds > 0;
}

export function readSort(query: URLSearchParams): Sort | null {
  const sort = query.get("sort") ?? "busy";
  return sort === "busy" || sort === "maker" || sort === "newest" ? sort : null;
}

export const pageSize = 20;
export function offsetOf(query: URLSearchParams) {
  const cursor = query.get("cursor");
  if (cursor === null) return 0;
  try {
    const offset = Number(atob(cursor));
    if (offset > 0 && offset <= 2147483647 && offset % pageSize === 0 && btoa(String(offset)) === cursor) return offset;
  } catch {
    return null;
  }
  return null;
}

export function readUnder(query: URLSearchParams) {
  const under = query.get("under");
  return under === null || match(under) ? under : false;
}
