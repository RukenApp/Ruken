import type { Month } from "./calendar.ts";

/** The provider can't be asked now, or its answer can't be read. Nothing is known, so nothing moves. */
export type Down = { down: true };

/** A payment someone asked their card company to take back, as it stands now. */
export interface ProviderDispute {
  id: string;
  /** The payment's id at the provider, which the sale or the charge keeps. */
  paymentId: string;
  cents: number;
  /** What the provider charges for the dispute itself. */
  feeCents: number;
  reason: string;
  openedAt: Date;
  respondBy: Date;
  /** One that was lost and then reversed is `won`. */
  state: "open" | "answered" | "won" | "lost";
}

/** Money that came in, as the provider sees it. */
export interface Takings {
  readonly name: "off" | "fake" | "coinflow";
  /**
   * What was kept from one payment and the tax inside it, and what giving it back cost, once it was given back.
   * `wait`: the provider doesn't know yet.
   */
  costs(payment: {
    id: string;
    cents: number;
  }): Promise<{ feeCents: number; taxCents: number; refundFeeCents?: number } | { wait: true }>;
  /** Every dispute opened, decided or turned round since then. `unread`: there is one here that can't be read, and it has a date too. */
  disputes(since: Date): Promise<(ProviderDispute | { unread: true })[] | Down>;
  /**
   * Fight it with these words, or give the money back. The same answer twice is one answer. A real adapter cancels its own call well inside
   * the 60 seconds that an answer to fight is claimed for (`HOLDS_MS`): after them another one may be sent.
   */
  answer(disputeId: string, how: { fight: string } | { giveBack: true }): Promise<"done" | "too-late" | "unsure">;
  /** All of one month's payments, refunds and disputes, to compare with ours. A refund has the id of the payment it gave back. */
  report(month: Month): Promise<{ id: string; kind: "payment" | "refund" | "dispute"; cents: number }[] | Down>;
}

export type Way = { bank: string } | { usdc: string; network: string };
/** Whose fault it was. For a bank or a wallet, that way is not used again. */
export type Fault = "bank" | "wallet" | "person" | "other";
export type Found =
  /**
   * `sent`: the provider has it and hasn't handed it on yet. `paid`: it handed the money to the bank or the network,
   * which is not proof that it arrived. `failed` and `returned`: the money is back in Ruken's balance.
   * `stuck`: it failed, and nothing says the money is back.
   */
  | { id: string; status: "sent" | "paid" | "failed" | "returned" | "stuck"; reason?: Fault; feeCents?: number }
  | { none: true }
  | Down;

/** Money going out. */
export interface Payouts {
  readonly name: "off" | "fake" | "coinflow";
  /** Where a person gives the provider their bank and proves who they are. */
  bankForm(person: string, back: string): Promise<{ url: string } | Down>;
  /** What the provider knows of them. The token means nothing to anyone else. */
  person(person: string): Promise<
    | {
        check: "none" | "waiting" | "passed" | "failed";
        bank: { token: string; last4: string; country: string } | null;
      }
    | Down
  >;
  /** What the provider holds for Ruken: ready to send, on its way in, and what it will still bill Ruken for. */
  held(): Promise<{ readyCents: number; comingCents: number; owedCents: number } | Down>;
  /**
   * The same key sends money at most once. `refused` means nothing left and nothing will.
   * `short`: the balance is too low, and nothing left. `seen`: this very key was used before, so an earlier call got
   * there. A refusal that could mean something else too is `unsure`, as is anything less certain. Whoever waits stops after 20
   * seconds, and that stops no call: a real adapter cancels its own by then, so nothing is sent once its answer counts as `unsure`.
   */
  send(payout: {
    key: string;
    person: string;
    to: Way;
    cents: number;
  }): Promise<{ sent: string } | { refused: Fault } | { short: true } | { seen: true } | { unsure: true }>;
  /**
   * What became of a key. `none` means that the provider was never asked to send it, and a day of that has the money paid again. So a search
   * that is behind, reads one page of many or can't be sure answers `down`, never `none`.
   */
  find(key: string): Promise<Found>;
}

/** The form the law wants before the first payout. Ruken never holds a tax number. */
export interface TaxForms {
  readonly name: "off" | "fake";
  form(person: string, where: "us" | "other", back: string): Promise<{ url: string } | Down>;
  state(person: string): Promise<{ state: "none" | "done" | "fix" } | Down>;
}
