import { systemClock } from "../../../lib/clock.ts";
import { askAboutWallet, inLedger, type Month } from "../../money/money.ts";
import { appendRecord, type Press } from "../../record/record.ts";
import { atWork } from "./alone.ts";
import { stillOnStaff, type Presser } from "./access.ts";

/**
 * Asks someone whether the wallet that a month's payday goes to is theirs, with the line about it. Says why when they can't be asked, and `missing` too for someone who left staff meanwhile.
 * `own`: it is the presser's own wallet, and somebody else at work can ask.
 */
export const keepWalletAsk = ({ staff, press }: { staff: Presser; press: Press }, userId: string, month: Month) =>
  inLedger(async tx => {
    if (!(await stillOnStaff(tx, staff))) return "missing" as const;
    const own = userId === staff.userId;
    if (own && (await atWork(tx))("money_move").some(one => one !== staff.userId)) return "own" as const;
    const at = new Date(systemClock.epochMs()),
      not = await askAboutWallet(tx, userId, month, at);
    if (!not)
      await appendRecord(tx, {
        actor: "person",
        ...press,
        actorId: staff.userId,
        doneAlone: own,
        at,
        action: "money.confirm",
        room: "money",
        subjectKind: "account",
        subjectId: userId,
      });
    return not;
  });
