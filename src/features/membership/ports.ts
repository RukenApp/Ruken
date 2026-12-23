/** Giving a member's payment back (staff spec, section 8). `coinflow` is Slice 9's: nobody has paid yet. */
export interface Refunds {
  readonly name: "off" | "fake" | "coinflow";
  payments(userId: string): Promise<{ id: string; paidAt: Date; cents: number }[]>;
  /**
   * `key` is an idempotency key the server made, so asking twice refunds once. Unit I2 saves a `MembershipRefundIntent` first,
   * uses its id as the key, and calls this outside any database transaction. `refused` means nothing went back. A thrown error
   * is not a no: ask again with the same key.
   */
  refund(paymentId: string, key: string): Promise<"refunded" | "already" | "refused">;
}
