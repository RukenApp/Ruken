import type { Component } from "svelte";
import type { Change } from "./change.ts";

export type FriendsSee = import("./ports.ts").FriendsSee;
export type { LimitKind } from "./ports.ts";
export { changeLimit, type Change } from "./change.ts";

export interface MenuProps {
  name: string;
  handle: string;
  maker: boolean;
  muted: boolean;
  restricted: boolean;
  blocked: boolean;
  languages: readonly string[] | string;
  immediate?: Change;
  initial?: "block" | "restrict" | "saving" | "failed";
  onclose: () => void;
  onreport: () => void;
  onsaved: (change: Change) => Promise<void>;
  onlanguage: () => void;
}

// Actions shares this barrel's types with Feed. Fetch the card and its words only on demand.
const cards = import.meta.glob<Component<MenuProps>>("./PersonMenu.svelte", { import: "default" });
export const PersonMenu = cards["./PersonMenu.svelte"]!;

export type ListedPerson = { name: string; handle: string; photo: string | null };
export type ListProps = {
  onback: () => void;
  onclose: () => void;
  onlanguage: () => void;
  sample?: {
    kind: import("./ports.ts").LimitKind;
    people: ListedPerson[];
    busy?: string;
    state: "loading" | "ready" | "empty" | "failed" | "more" | "more-failed";
  };
};
export const PeopleList = import.meta.glob<Component<ListProps>>("./PeopleList.svelte", { import: "default" })[
  "./PeopleList.svelte"
]!;

export interface FriendsProps {
  values: FriendsSee;
  onback: () => void;
  onclose: () => void;
  onlanguage: () => void;
  initial?: "rest" | "saving" | "failed";
}
export const FriendsSee = import.meta.glob<Component<FriendsProps>>("./FriendsSee.svelte", { import: "default" })[
  "./FriendsSee.svelte"
]!;
