import type { PressRow } from "./row.ts";

/**
 * Unit F. Strikes, suspensions, bans and look again. An ask and its answers take the powers of its kind, and a yes writes its
 * kind's own line. An ask to look again
 * takes the power of what it is about: `lift` for a suspension, `ban_yes` for a ban, and `reports` for the rest, as here. One about
 * harm to a child is the Owner's, and so is its line.
 */
export const presses: PressRow[] = [
  {
    press: "POST /api/staff/accounts/[id=id]/standing",
    lines: {
      "account.strike": "reports",
      "account.hold": "reports",
      "account.lift": "lift",
    },
  },
  { press: "POST /api/staff/asks", lines: { "ask.make": "ban_ask" } },
  {
    press: "PUT /api/staff/asks/[id=id]",
    byKind: true,
    lines: {
      "account.ban": "ban_yes",
      "refund.done": "refund_yes",
      "refund.refused": "refund_yes",
      "ai.limit": "owner",
      "switch.on": "set_up",
      "month.final": "money_move",
      "dispute.give_back": "money_move",
      "money.fix": "money_move",
      "payday.approve": "money_move",
      "payout.said": "money_move",
      "hold.pay": "money_move",
      "hold.fake": "money_move",
      "cash_out.approve": "money_move",
      "cash_out.way": "money_move",
      "ask.refuse": "ban_yes",
      "ask.take_back": "ban_ask",
    },
  },
  {
    press: "PUT /api/staff/appeals/[id=id]",
    byKind: true,
    lines: {
      "appeal.change": "reports",
      "appeal.keep": "reports",
      "child_safety.look_change": "owner",
      "child_safety.look_keep": "owner",
    },
  },
];
