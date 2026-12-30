import type { PressRow } from "./row.ts";

/** The money rooms of the maker money slice. The yes to one of their asks is a line of the asks' own row, in f.ts. */
export const presses: PressRow[] = [
  { press: "POST /api/staff/money/months/[month=month]/check", lines: { "month.check": "money_move" } },
  { press: "POST /api/staff/money/months/[month=month]/file", lines: { "month.file": "money_see" } },
  {
    press: "POST /api/staff/money/months/[month=month]/final",
    lines: { "month.check": "money_move", "ask.make": "money_move" },
  },
  {
    press: "PUT /api/staff/money/disputes/[dispute=id]",
    lines: { "dispute.fight": "money_move", "ask.make": "money_move" },
  },
  { press: "POST /api/staff/money/fixes", lines: { "ask.make": "money_move" } },
  { press: "POST /api/staff/money/payday", lines: { "ask.make": "money_move" } },
  { press: "PUT /api/staff/money/payday/[run=id]", lines: { "payday.stop": "money_move" } },
  {
    press: "PUT /api/staff/money/payouts/[payout=id]",
    lines: { "payout.look": "money_move", "ask.make": "money_move" },
  },
  { press: "POST /api/staff/money/holds", lines: { "hold.make": "money_hold" } },
  { press: "POST /api/staff/money/plays", lines: { "account.whose": "money_hold" } },
  { press: "POST /api/staff/money/payments/[payment=id]", lines: { "account.whose": "money_see" } },
  { press: "PUT /api/staff/money/holds/[hold=id]", lines: { "ask.make": "money_move" } },
  { press: "PUT /api/staff/money/questions/[question=id]", lines: { "question.answer": "money_move" } },
  { press: "POST /api/staff/money/people/[id=id]/confirm", lines: { "money.confirm": "money_move" } },
  { press: "POST /api/staff/money/cash-out", lines: { "ask.make": "money_move" } },
  { press: "PUT /api/staff/money/cash-out/[run=id]", lines: { "cash_out.stop": "money_move" } },
  { press: "PUT /api/staff/money/way", lines: { "ask.make": "owner" } },
  { press: "PUT /api/staff/money/reserve", lines: { "cash_out.keep": "owner" } },
];
