import type { RequestEvent } from "@sveltejs/kit";
import { keyReadsMoney } from "../../../../features/money/money.ts";
import { moneyFormat } from "../../../../features/studio/studio.ts";
import { pickMoneyPageWords } from "../../../../lib/words/moneypages/index.ts";
import { api, maker, problem } from "../api.server.ts";

export const words = pickMoneyPageWords("en"),
  format = moneyFormat("en");

/**
 * Answers for the caller's own money in the terminal. They can read it and ask about a line. Nothing under this address changes who gets money
 * or where it goes: for that a person signs in, because a key on a computer doesn't prove who is there. While the page is shut so is this, whoever asks. Someone's computer from before money opened reads
 * none of it until they let it in again. Null is for someone it isn't there for.
 */
export const onMoney = (
  open: (root: App.Locals["root"]) => boolean,
  read: (event: RequestEvent, userId: string) => Promise<object | null>,
) =>
  api(async event => {
    if (!open(event.locals.root)) return problem(404, words.missing);
    const { userId, letInAt } = await maker(event);
    if (!keyReadsMoney(event.locals.root, letInAt)) return problem(403, words.computer.again);
    const told = await read(event, userId);
    return told
      ? Response.json(told, { headers: { "cache-control": "private, no-store" } })
      : problem(404, words.missing);
  });
