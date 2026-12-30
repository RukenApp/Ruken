import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { selvesOf } from "../../accounts/accounts.ts";
import { empty, fingerprint, keyed } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { refundsOf, type Refunds } from "../../membership/membership.ts";
import { may } from "../jobs.ts";
import { REFUND_STEPS } from "../refunds.ts";
import { refundPayment, refundsNow, stillHere, type RefundRefusal } from "../repository.ts";
import { refundAsks } from "./asks.ts";
import { REFUND_REASONS, type RefundView } from "./refunds.browser.ts";
import type { Access, PressRun } from "./shell.ts";

const { shell: words, refund: w } = pickStaffWords("en");
const refusals: Record<Exclude<RefundRefusal, "missing">, string> = {
  asked: w.asked,
  already: w.already,
  changed: words.changed,
  refused: w.failed,
};
const refuse = (no: RefundRefusal): 404 => {
  if (no === "missing") return 404;
  throw new GameError(refusals[no], 409);
};

/** The payments part of an account's page. */
export async function refundRoom(access: Access, about: string, refunds: Refunds): Promise<RefundView> {
  const { staff } = access,
    open = refunds.name !== "off",
    allowed = may(staff.job, staff.ticks, "refund");
  // Someone with `refund_yes` alone still answers.
  const [waits = null] = open ? await refundAsks(access, about) : [];
  if (!open || !allowed) return { open, may: allowed, last: null, step: null, given: null, ask: null, waits };
  const last = (await refunds.payments(about)).sort((a, b) => b.paidAt.getTime() - a.paidAt.getTime())[0];
  const { step, refundedAt, ask } = await refundsNow(staff, about, last);
  return {
    open,
    may: allowed,
    last: last ? { id: last.id, at: last.paidAt.toISOString(), cents: last.cents } : null,
    step: last && ask?.state !== "waiting" ? step : null,
    given: refundedAt?.toISOString() ?? null,
    ask,
    waits,
  };
}

/** Refunds one membership payment, or asks Money to when the rule says so. */
export const decideRefund: PressRun = async (
  access,
  { payment, reason, step, ...rest },
  { request, params, locals },
) => {
  const { staff, userId, needs } = access,
    about = params.id ?? "";
  needs("refund", { own: (await selvesOf(userId)).includes(about), job: null });
  const code = REFUND_REASONS.find(one => one === reason),
    read = REFUND_STEPS.find(one => one === step);
  if (typeof payment !== "string" || !/^[\w-]{1,128}$/.test(payment) || !code || !read || Object.keys(rest).length)
    return empty(400);
  const refunds = refundsOf(locals.root),
    kind = "staff-refund";
  if (refunds.name === "off") throw new GameError(w.off, 409);
  const answer = await keyed(request, async id => {
    const receipt = {
      userId,
      id,
      kind,
      fingerprint: await fingerprint(kind, { about, payment, reason: code, step: read }),
    };
    // Read before the transaction, which holds a connection of its own.
    const paid = (await refunds.payments(about)).find(one => one.id === payment);
    return refundPayment(receipt, staff, { about, step: read, paid, code, why: w.reasons[code] }, refunds, refuse);
  });
  return !answer.ok
    ? answer
    : (await stillHere(staff))
      ? Response.json(await refundRoom(access, about, refunds))
      : empty(404);
};
