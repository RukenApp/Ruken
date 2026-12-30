import { chicagoDayOf, systemClock } from "../../lib/clock.ts";
import { addMonths, monthOf, paydayOf, waysFixedAt } from "./calendar.ts";
import { wayFor, wayState, type Payee, type PayPage, type PlaceToPay, type TaxForm } from "./pay-state.ts";
import { checksOf, isYoung, walletOf, waysOf, type ShownWay } from "./store/ways.ts";
import { nextPay } from "./store/statements.ts";

const place = (way: ShownWay | undefined): PlaceToPay | null =>
  way ? { way: way.id, kind: way.kind, last4: way.last4, refused: !!way.refusedAt } : null;

/** How one person is paid, worked out from the ways they saved, what was last said of their checks and their next pay. It asks no provider. */
export function paidHow(
  ways: readonly ShownWay[],
  { under18, check, tax }: Pick<Payee, "under18" | "check" | "tax">,
  now: Date,
  pay: Awaited<ReturnType<typeof nextPay>>,
): Omit<PayPage, "ask"> {
  const month = monthOf(now.getTime()),
    due = addMonths(month, -1),
    today = chicagoDayOf(now.getTime()),
    latest = ways[0],
    one = { ways, under18, check, tax };
  const fixed =
    now >= waysFixedAt(due) && today <= paydayOf(due) && wayState(one, due, "list") === "ready"
      ? wayFor(ways, due)
      : null;
  // Only for whoever that payday pays. Someone who isn't on its list is paid on the next one, and with no day that is sure nothing is set.
  const set =
    fixed && pay?.on === paydayOf(due)
      ? { day: paydayOf(due), kind: fixed.kind, last4: fixed.last4, from: paydayOf(month) }
      : null;
  return {
    state: wayState(one, month),
    check,
    tax,
    bank: place(ways.find(way => way.kind === "bank")),
    wallet: place(ways.find(way => way.kind === "usdc")),
    now: latest?.kind ?? null,
    set,
    next: pay && { day: pay.on, cents: pay.cents, ...pay.way },
  };
}

/** How someone's tax form stands. It asks no tax company. */
export async function taxForm(userId: string, clock = systemClock): Promise<TaxForm> {
  const [{ tax, taxWhere }, young] = await Promise.all([checksOf(userId), isYoung(userId, clock)]);
  return { state: tax, where: taxWhere, young };
}

/** Everything How you're paid says to its owner. Only they may be given it: a wallet that staff ask about is whole here. */
export async function payPage(userId: string, clock = systemClock): Promise<PayPage> {
  const [ways, checks, under18, pay] = await Promise.all([
    waysOf(userId),
    checksOf(userId),
    isYoung(userId, clock),
    nextPay(userId, clock),
  ]);
  const page = paidHow(ways, { ...checks, under18 }, new Date(clock.epochMs()), pay),
    asked = ways[0];
  const address = page.state === "confirm" && asked ? await walletOf(userId, asked.id) : null;
  return { ...page, ask: asked && address ? { way: asked.id, address, first: ways.length === 1 } : null };
}
