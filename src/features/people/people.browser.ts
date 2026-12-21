import type { Component } from "svelte";
import type { Change } from "./change.ts";

export type { FriendsSee, LimitKind } from "./ports.ts";
export { changeLimit, type Change } from "./change.ts";

export interface MenuProps {
  name: string; handle: string; maker: boolean; muted: boolean; restricted: boolean; blocked: boolean;
  languages: readonly string[] | string; immediate?: Change; initial?: "block" | "restrict" | "saving" | "failed";
  onclose: () => void; onreport: () => void; onsaved: (change: Change) => Promise<void>; onlanguage: () => void;
}

// Actions shares this barrel's types with Feed. Fetch the card and its words only on demand.
const cards = import.meta.glob<Component<MenuProps>>("./PersonMenu.svelte", { import: "default" });
export const PersonMenu = cards["./PersonMenu.svelte"]!;
