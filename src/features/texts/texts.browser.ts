import type { Component } from "svelte";
import type { TextChoices, TextKind } from "./kinds.ts";

export type { TextChoices, TextKind };

export interface TextsProps {
  choices: TextChoices;
  onback: () => void;
  onclose: () => void;
  onlanguage: () => void;
  initial?: "rest" | "saving" | "failed";
}
export const TextsWeSend = import.meta.glob<Component<TextsProps>>("./TextsWeSend.svelte", { import: "default" })[
  "./TextsWeSend.svelte"
]!;
