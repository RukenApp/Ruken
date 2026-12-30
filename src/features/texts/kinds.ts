/** The notices a person can ask to be texted, in the order Settings lists them. */
export const TEXT_KINDS = ["playtest", "answer", "extra", "wishlist"] as const;
export type TextKind = (typeof TEXT_KINDS)[number];

/** `stopped`: the number of ours they said STOP to, which lets nothing through until they text START. The account number also carries texts about their account. */
export interface TextChoices {
  on: Record<TextKind, boolean>;
  stopped: "account" | "news" | null;
}
