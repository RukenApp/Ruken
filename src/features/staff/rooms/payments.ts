import { systemClock, type Clock } from "../../../lib/clock.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { GameError } from "../../games/games.ts";
import { paymentCase } from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import { may } from "../jobs.ts";
import { lawful } from "./find.ts";
import type { PaymentView } from "./payments.browser.ts";
import type { Access } from "./shell.ts";

const { shell } = pickStaffWords("en");

/** One payment. Who paid is a name here, and everything else about them stays behind a why. */
export async function paymentRoom(access: Access, id: string, clock: Clock = systemClock): Promise<PaymentView> {
  const found = await paymentCase(id);
  if (!found) throw new GameError(shell.changed, 404);
  const { staff, userId } = access, { buyerId, makerUserId, fan, back, dispute, thing, month, makersCents } = found;
  const studio = makerUserId ? { id: makerUserId, cents: makersCents, month } : fan && { id: fan.makerUserId, cents: fan.cents, month: fan.month }, name = await namesOf([buyerId, studio?.id ?? null]), buyer = buyerId && name(buyerId);
  return {
    now: clock.epochMs(), id, number: found.number, at: found.at.toISOString(), thing, game: found.game, cents: found.cents, tax: found.taxCents, fee: found.feeCents, ruken: found.rukenCents,
    studio: studio && { ...studio, name: name(studio.id) }, pool: found.kind === "membership" ? makersCents - (fan?.cents ?? 0) : null, aside: found.aside,
    back: back && { kind: back.kind, at: back.at.toISOString(), month: back.month, studio: makerUserId ? back.makersCents : back.fanCents },
    dispute: dispute && { id: dispute.id, state: dispute.state, by: dispute.by.toISOString() },
    buyer: buyerId && buyer ? { id: buyerId, name: buyer, own: buyerId === userId } : null, opens: may(staff.job, staff.ticks, "look_up"), law: lawful(access),
  };
}
