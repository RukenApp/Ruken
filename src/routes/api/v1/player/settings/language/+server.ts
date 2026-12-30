import { accountsOf } from "../../../../../../features/accounts/accounts.ts";
import { spoken } from "../../../../../../lib/words/every.ts";
import { saves } from "../../player.server.ts";

/** The language Ruken speaks to them on the site. The terminal stays in English. */
export const PUT = saves(async ({ locals: { viewer, root } }, { language }) =>
  typeof language === "string" && spoken.includes(language)
    ? accountsOf(root).saveLanguage(viewer.userId, language)
    : null,
);
