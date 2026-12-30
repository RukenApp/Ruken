import { moneyOn } from "../../../../../features/money/money.ts";
import { asked } from "../../../../../lib/words/asked.ts";
import { pickMoneyPageWords } from "../../../../../lib/words/moneypages/index.ts";
import type { RequestHandler } from "./$types";

const headers = {
  "cache-control": "private, no-store",
  "content-type": "text/html; charset=utf-8",
  "content-security-policy": "default-src 'none'; frame-ancestors 'self'",
};

/** What a provider's form comes back to, in the frame it was in. The page around that frame sees it and goes on, so nobody reads this for long. */
export const GET: RequestHandler = ({ locals: { root } }) => {
  const { locale, add } = pickMoneyPageWords(asked());
  return moneyOn(root)
    ? new Response(`<!doctype html><html lang="${locale}"><title>${add.checking}</title></html>`, { headers })
    : new Response(null, { status: 404, headers });
};
