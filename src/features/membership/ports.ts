/** Giving a member's payment back (staff spec, section 8). `coinflow` is Slice 9's: nobody has paid yet. */
export interface Refunds {
  readonly name: "off" | "fake" | "coinflow";
  /** The payments that have not gone back. `id` is our own, `MembershipCharge.id`. */
  payments(userId: string): Promise<{ id: string; paidAt: Date; cents: number }[]>;
  /**
   * `paymentId` is the provider's own. `key` is an idempotency key the server made, the id of a kept `MembershipRefundIntent`, so
   * asking twice refunds once. Only `finishRefund` calls this, outside any database transaction. `refused` means nothing went
   * back. A thrown error is not a no: ask again with the same key.
   */
  refund(paymentId: string, key: string): Promise<"refunded" | "already" | "refused">;
}
