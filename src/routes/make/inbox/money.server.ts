import { captureException } from "@sentry/sveltekit";
import { moneyNews, moneyOn, sharesOpen } from "../../../features/money/money.ts";
import { moneyFormat, moneyNotice, type MoneyNotice } from "../../../features/studio/studio.ts";
import { pickMoneyWords } from "../../../lib/words/money/index.ts";

/** What the Studio inbox tells someone about money, already written. None while there is no money and nobody can share any, and null when it can't be read: the rest of the inbox still shows. */
export async function moneyNotices({ root }: App.Locals, userId: string, languages: string[]): Promise<MoneyNotice[] | null> {
  const on = moneyOn(root);
  if (!on && !sharesOpen(root)) return [];
  const w = pickMoneyWords(languages), f = moneyFormat(w.locale);
  try { return (await moneyNews(userId, on)).map(one => moneyNotice(one, w, f)); } catch (cause) {
    // What the database says can hold amounts, so only the kind of it is told.
    captureException(new Error("Money in the Studio inbox didn't load: " + (cause instanceof Error ? cause.name : "unknown")));
    return null;
  }
}
