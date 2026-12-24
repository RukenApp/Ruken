import { chicagoDayOf, systemClock } from "../../lib/clock.ts";
import { addMonths, monthOf, paydayOf, waysFixedAt } from "./calendar.ts";
import { wayFor, wayState, type Payee, type PayPage, type PlaceToPay, type TaxForm } from "./pay-state.ts";
import { checksOf, isYoung, walletOf, waysOf, type ShownWay } from "./store/ways.ts";
import { paidFrom } from "./ways.ts";

const place = (way: ShownWay | undefined): PlaceToPay | null => way ? { way: way.id, kind: way.kind, last4: way.last4, refused: !!way.refusedAt } : null;

/** How one person is paid, worked out from the ways they saved and what was last said of their checks. It asks no provider. */
export function paidHow(ways: readonly ShownWay[], { under18, check, tax }: Pick<Payee, "under18" | "check" | "tax">, now: Date): Omit<PayPage, "ask"> {
  const month = monthOf(now.getTime()), due = addMonths(month, -1), today = chicagoDayOf(now.getTime()), latest = ways[0], one = { ways, under18, check, tax };
  const fixed = now >= waysFixedAt(due) && today <= paydayOf(due) && wayState(one, due, "list") === "ready" ? wayFor(ways, due) : null;
  const set = fixed && { day: paydayOf(due), kind: fixed.kind, last4: fixed.last4, from: paydayOf(month) };
  return {
    state: wayState(one, month), check, tax,
    bank: place(ways.find(way => way.kind === "bank")), wallet: place(ways.find(way => way.kind === "usdc")), now: latest?.kind ?? null,
    set, next: set ?? (latest && !under18 ? { day: paidFrom(latest.addedAt, now), kind: latest.kind, last4: latest.last4 } : null),
  };
}

/** How someone's tax form stands. It asks no tax company. */
export async function taxForm(userId: string, clock = systemClock): Promise<TaxForm> {
  const [{ tax, taxWhere }, young] = await Promise.all([checksOf(userId), isYoung(userId, clock)]);
  return { state: tax, where: taxWhere, young };
}

/** Everything How you're paid says to its owner. Only they may be given it: a wallet that staff ask about is whole here. */
export async function payPage(userId: string, clock = systemClock): Promise<PayPage> {
  const [ways, checks, under18] = await Promise.all([waysOf(userId), checksOf(userId), isYoung(userId, clock)]);
  const page = paidHow(ways, { ...checks, under18 }, new Date(clock.epochMs())), asked = ways[0];
  const address = page.state === "confirm" && asked ? await walletOf(userId, asked.id) : null;
  return { ...page, ask: asked && address ? { way: asked.id, address, first: ways.length === 1 } : null };
}
