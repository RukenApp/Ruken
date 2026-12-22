/** Giving a member's payment back (staff spec, section 8). `coinflow` is Slice 9's: nobody has paid yet. */
export interface Refunds {
  readonly name: "off" | "fake" | "coinflow";
  payments(userId: string): Promise<{ id: string; paidAt: Date; cents: number }[]>;
  /** `key` is an idempotency key: a press sent twice refunds once. */
  refund(paymentId: string, key: string): Promise<"refunded" | "already" | "refused">;
}
