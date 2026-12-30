// What a yes to ending a hold checks and says.
import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
import { GameError } from "../../games/games.ts";
import { heldMoney, HoldGone, HoldOver, StudioHeld } from "../../money/money.ts";
import { namesOf, whysOf } from "../../record/record.ts";
import { forOthers } from "../jobs.ts";
import { atWork } from "../repository.ts";

const { hold: w, two } = pickMoneyDeskWords("en");

type Held = Awaited<ReturnType<typeof heldMoney>>[number];

/** What someone reads of who is behind held money: whoever held it wrote the note for staff, and it is the why of that line in the record and kept nowhere else. */
export async function behindHolds(userId: string, holds: readonly Held[]) {
  const notes = await whysOf(
      "hold.make",
      "hold",
      holds.map(({ heldAs }) => heldAs),
    ),
    can = await atWork();
  const name = await namesOf(holds.flatMap(h => (h.pay ? [h.pay.source] : [])));
  return ({ heldAs, people, accounts, pay }: Held) => {
    const own = forOthers(can, userId, people);
    return {
      own,
      note: own ? null : (notes.get(heldAs) ?? null),
      accounts: own ? [] : accounts.map(({ made, seconds, cents }) => ({ made: made.toISOString(), seconds, cents })),
      ...(pay && {
        pay: {
          source: name(pay.source),
          studioFirst: pay.studioFirst,
          conflict: pay.conflict,
          players: own
            ? []
            : pay.players.map(({ made, came, cents }) => ({
                made: made.toISOString(),
                came: came?.toISOString() ?? null,
                cents,
              })),
        },
      }),
    };
  };
}

/** Says that a hold isn't as it was asked about any more, or that nobody is there to pay it to. */
export function holdOver(cause: unknown): never {
  throw cause instanceof StudioHeld
    ? new GameError(w.studioFirst, 409)
    : cause instanceof HoldOver
      ? new GameError(two.moved, 409)
      : cause instanceof HoldGone
        ? new GameError(w.gone, 409)
        : cause;
}
