import { systemClock } from "../../../lib/clock.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { livesIn, shownAs } from "../../accounts/accounts.ts";
import { empty, respond } from "../../actions/actions.ts";
import { answerCare, careCards, careDetails, careFor, heldRows, takeWhy } from "../repository.ts";
import type { CareAction, CareDetails, CareQueue } from "./held.browser.ts";
import { careSteps } from "./how.ts";
import { ownFor, pressOf } from "./record.ts";
import { accountOf } from "./reports.ts";
import type { Access } from "./shell.ts";

const { details } = pickStaffWords("en");

/** Who may need help, and the steps to take, over all that Held holds. */
export async function careQueue(access: Access): Promise<CareQueue> {
  const { cards, more } = await careCards();
  return {
    more,
    steps: cards.length ? await careSteps() : [],
    cards: await Promise.all(
      cards.map(async ({ personId: writer, at, wroteAt, ...card }) => ({
        ...card,
        since: at.toISOString(),
        wroteAt: wroteAt?.toISOString() ?? null,
        account: accountOf(access, { writer }),
        own: await ownFor(access, { writer, reporters: [] }),
      })),
    ),
  };
}

/** Sends the message, leaves it be, or shows what a call to 911 needs, which leaves the card as it is. */
export async function decideCare(access: Access, id: string, action: CareAction): Promise<Response> {
  if (action === "care-details") {
    const limit = await takeWhy(access.userId);
    if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
    const writer = await careFor(id);
    const found =
      writer &&
      !(await ownFor(access, { writer, reporters: [] })) &&
      (await careDetails(writer, access.staff, details.why.danger));
    return found
      ? Response.json({
          phone: found.phone && shownAs(found.phone),
          ...(found.email && { email: found.email }),
          place: livesIn(found.countryCode, found.regionCode),
        } satisfies CareDetails)
      : empty(404);
  }
  const limit = await heldRows().limit(access.userId);
  if (!limit.allowed) return respond({ limited: limit.retryAfterSeconds });
  const result = await answerCare(
    id,
    pressOf(access),
    action === "care-write" ? "wrote" : "left",
    new Date(systemClock.epochMs()),
  );
  return empty({ done: 204, gone: 409, own: 404 }[result]);
}
