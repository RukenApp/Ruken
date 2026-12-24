import { systemClock } from "../../../lib/clock.ts";
import { askAboutWallet, inLedger } from "../../money/money.ts";
import { appendRecord, type Press } from "../../record/record.ts";
import { stillOnStaff, type Presser } from "../repository.ts";

/** Asks someone whether their newest wallet is theirs, with the line about it. Says why when they can't be asked, and `missing` too for someone who left staff meanwhile. */
export const keepWalletAsk = ({ staff, press }: { staff: Presser; press: Press }, userId: string) => inLedger(async tx => {
  if (!await stillOnStaff(tx, staff)) return "missing" as const;
  const at = new Date(systemClock.epochMs()), not = await askAboutWallet(tx, userId, at);
  if (!not) await appendRecord(tx, { actor: "person", ...press, actorId: staff.userId, at, action: "money.confirm", room: "money", subjectKind: "account", subjectId: userId });
  return not;
});
