import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { empty } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { paymentCase } from "../../money/money.ts";
import { namesOf } from "../../record/record.ts";
import { may } from "../jobs.ts";
import { nameUnder, takeWhose } from "../repository.ts";
import { accountAddress, WHYS } from "./find.browser.ts";
import { lawful } from "./find.ts";
import type { PaymentView } from "./payments.browser.ts";
import type { Whose } from "./plays.browser.ts";
import { refusal } from "./record.ts";
import { only } from "./safety.ts";
import type { Access, PressRun } from "./shell.ts";

const { shell, details } = pickStaffWords("en");

/** One payment. Who paid shows only when there is a dispute about it, because that has to be answered with a name. For any other it stays behind a why. */
export async function paymentRoom(access: Access, id: string): Promise<PaymentView> {
  const found = await paymentCase(id);
  if (!found) throw new GameError(shell.changed, 404);
  const { staff } = access,
    opens = may(staff.job, staff.ticks, "look_up"),
    { buyerId, makerUserId, fan, back, dispute, thing, month, makersCents } = found;
  const studio = makerUserId
      ? { id: makerUserId, cents: makersCents, month }
      : fan && { id: fan.makerUserId, cents: fan.cents, month: fan.month },
    name = await namesOf([buyerId, studio?.id ?? null]),
    buyer = buyerId && name(buyerId);
  return {
    id,
    number: found.number,
    at: found.at.toISOString(),
    thing,
    game: found.game,
    cents: found.cents,
    tax: found.taxCents,
    fee: found.feeCents,
    ruken: found.rukenCents,
    studio: studio && { ...studio, name: name(studio.id) },
    pool: found.kind === "membership" ? makersCents - (fan?.cents ?? 0) : null,
    aside: found.aside,
    back: back && {
      kind: back.kind,
      at: back.at.toISOString(),
      month: back.month,
      studio: makerUserId ? back.makersCents : back.fanCents,
    },
    dispute: dispute && { id: dispute.id, state: dispute.state, by: dispute.by.toISOString() },
    buyer: buyer ? { id: dispute && opens ? buyerId : null, name: dispute ? buyer : null } : null,
    opens,
    law: lawful(access),
  };
}

/** Says who paid, once it is written down why: `{ why }`. It answers the name and where the account opens, and nothing else about them. */
export const whosePayment: PressRun = async (access, fields, { params: { payment: id = "" } }) => {
  const { staff, userId } = access,
    why = WHYS.find(one => one === fields.why);
  if (!may(staff.job, staff.ticks, "look_up")) return empty(404);
  if (!why || !only(fields, "why")) return empty(400);
  if (why === "law" && !lawful(access)) return empty(404);
  const no = refusal(await takeWhose(userId));
  if (no) return no;
  const buyer = (await paymentCase(id))?.buyerId,
    name = buyer
      ? await nameUnder(buyer, staff, { why: details.why[why], detail: { why }, room: "money", doneAlone: false })
      : null;
  return !buyer || name === null
    ? empty(404)
    : Response.json({ name, href: accountAddress(buyer) ?? null } satisfies Whose);
};
