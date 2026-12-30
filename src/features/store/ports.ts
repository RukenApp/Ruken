/** How a person pays. Only the simulated outcome of a card or wallet is in `token`, never a card's details. */
export type Pay = { method: "card" | "apple_pay" | "google_pay" | "crypto"; token?: string };
export type PaidEvent = { deliveryId: string; sessionId: string; paymentId: string; cents: number };

/** Taking money for one extra. Each call is made outside any database transaction, because a provider can answer late or never. */
export interface StorePayments {
  readonly name: "off" | "fake" | "coinflow";
  /** The provider's session for one checkout. The same checkout always gets the same session. */
  open(checkout: { id: string; cents: number }): Promise<{ sessionId: string }>;
  /**
   * The same key charges at most once, for as long as the checkout exists. A key asked again answers its first result or `unsure`,
   * whatever the token, and never `refused` when it may have been paid. The server makes the key. `refused` means nothing was
   * taken and nothing will be. Anything less certain, a thrown error too, is `unsure`.
   */
  pay(
    sessionId: string,
    how: Pay,
    key: string,
  ): Promise<{ paid: PaidEvent } | { refused: "declined" | "wallet_no" } | { unsure: true }>;
}

/** What a press of Pay sends. `version` is the extra as the card showed it, and there is never a price in it. */
export type BuyAsk = Pay & { version: number };
/** What the card shows after it. `changed` and `unsure` bring the version and the price of what would be paid. */
export type Bought =
  | {
      state:
        | "yours"
        | "declined"
        | "wallet-no"
        | "ask-help"
        | "gone"
        | "paused"
        | "store-off"
        | "sign-in"
        | "join"
        | "age-check";
    }
  | { state: "changed" | "unsure"; version: number; priceCents: number };
