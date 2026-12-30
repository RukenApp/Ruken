import { captureException } from "@sentry/sveltekit";
import {
  moneyHome,
  moneyNews,
  moneyOn,
  sharesOpen,
  StatementChanged,
  tellChanged,
} from "../../../features/money/money.ts";
import { moneyFormat, moneyNotice, type MoneyNotice } from "../../../features/studio/studio.ts";
import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";

/** What the database says can hold amounts, so only the kind of it is told. A statement that isn't as it was written is named, because a person has to look at it. */
const notRead = (cause: unknown) => {
  if (cause instanceof StatementChanged) tellChanged([cause.statement ?? "unknown"]);
  else
    captureException(
      new Error("Money in the Studio inbox didn't load: " + (cause instanceof Error ? cause.name : "unknown")),
    );
};

/** What the Studio inbox tells someone about money, already written. None while there is no money and nobody can share any. `failed` when some of it can't be read: that and the rest of the inbox still show. `canPass` when some of that may load the next time, so it is still new then. A statement that changed never does. */
export async function moneyNotices(
  { root }: App.Locals,
  userId: string,
  languages: string[],
  pool: boolean,
): Promise<{ notices: MoneyNotice[]; failed: boolean; canPass: boolean }> {
  const on = moneyOn(root);
  if (!pool && !on && !sharesOpen(root)) return { notices: [], failed: false, canPass: false };
  const w = pickMoneyPageWords(languages),
    f = moneyFormat(w.locale),
    { news, missed } = await moneyNews(userId, on, undefined, pool).catch((cause: unknown) => ({
      news: [],
      missed: [cause],
    }));
  missed.forEach(notRead);
  return {
    notices: news.map(one => moneyNotice(one, w, f)),
    failed: missed.length > 0,
    canPass: missed.some(cause => !(cause instanceof StatementChanged)),
  };
}

/** The way to Money on the Studio's home, written here so the page loads none of Money's words, and how many of those notices there are to look at. A count that can't be read is none. */
export async function moneyAtHome({ root }: App.Locals, userId: string, languages: string[], pool: boolean) {
  const on = moneyOn(root),
    { row, toLookAt } = moneyHome(userId, on, undefined, pool),
    w = pickMoneyPageWords(languages),
    f = moneyFormat(w.locale);
  const [told, n] = await Promise.all([
    row,
    toLookAt.catch((cause: unknown) => {
      notRead(cause);
      return 0;
    }),
  ]);
  return {
    way: told && {
      title: w.home.title,
      line: told.asked
        ? w.home.asked
        : told.soFar
          ? w.home.soFar(f.month(told.soFar.month), f.price(told.soFar.cents))
          : w.home.none,
    },
    toLookAt: pool || on || sharesOpen(root) ? n : 0,
  };
}
