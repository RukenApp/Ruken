import type { Part } from "../games/games.browser.ts";

type Kind = "game" | "back" | "update";
export interface Queue {
  now: number;
  waiting: { game: string; name: string; maker: string; kind: Kind; since: string; flagged: boolean }[];
  week: { day: string; taken: number; seats: number };
}
export interface Review {
  slug: string; name: string; maker: string; kind: Kind; admitted: number; version: string;
  canPlay: boolean; waiting: boolean; canRemove: boolean; decided: string | null; parts: Part[];
  rows: { title: string; value: string | null; before: string | null }[];
  clips: { label: string; src: string; poster: string; held: boolean }[];
  pictures: { src: string; held: boolean }[];
  updates: { title: string; body: string; picture: string | null }[];
  changes: string[]; findings?: string[]; outside?: string[]; sites: string | null; size: string | null;
  files: { path: string; bytes: number }[];
}
export type Report = { reason: string; note: string | null; changedAt: Date };
export interface Reports {
  games: { game: string; name: string; count: number }[];
  pages: { handle: string; name: string; reports: Report[] }[];
}
export interface Reported {
  slug: string; name: string; state: string; version: string; reports: Report[];
}

export function waited(since: string, now: number, locale: string) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60000));
  const unit = minutes >= 1440 ? "day" : minutes >= 60 ? "hour" : "minute";
  const count = Math.floor(minutes / (unit === "day" ? 1440 : unit === "hour" ? 60 : 1));
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-count, unit);
}

export function visit(path: string) {
  location.assign(path);
}
