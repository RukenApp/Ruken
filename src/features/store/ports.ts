/** How a person pays. Only the simulated outcome of a card or wallet is in `token`, never a card's details. */
export type Pay = { method: "card" | "apple_pay" | "google_pay" | "crypto"; token?: string };
export type PaidEvent = { deliveryId: string; sessionId: string; paymentId: string; cents: number };

/** Taking money for one extra. Each call is made outside any database transaction, because a provider can answer late or never. */
export interface StorePayments {
  readonly name: "off" | "fake" | "coinflow";
  /** The provider's session for one checkout. The same checkout always gets the same session. */
  open(checkout: { id: string; cents: number }): Promise<{ sessionId: string }>;
  /**
   * The same key charges at most once and returns the first result, for as long as the checkout exists. The server makes the
   * key. `refused` means nothing was taken and nothing will be. Anything less certain, a thrown error too, is `unsure`.
   */
  pay(sessionId: string, how: Pay, key: string): Promise<{ paid: PaidEvent } | { refused: "declined" | "wallet_no" } | { unsure: true }>;
}
