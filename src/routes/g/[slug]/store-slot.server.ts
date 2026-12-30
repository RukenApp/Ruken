import { captureException } from "@sentry/sveltekit";
import { extraIn } from "../../../features/languages/languages.ts";
import { failedStore, storeOf, type pageOf, type tileOf } from "../../../features/store/store.ts";
import { pickWords } from "../../../lib/words/index.ts";
import { pickStoreWords } from "../../../lib/words/store/index.ts";
import { buyingOf } from "../../api/buying.server.ts";
import { inTheirs } from "../../api/their-language.server.ts";

/**
 * A game's store in this person's words, and in their language where its maker added it, drawn by `tileOf` or `pageOf`, or null when there is none to show. One that can't be read
 * says so itself, and the rest of the page is as it was.
 */
export async function storeSlot(
  draw: typeof pageOf | typeof tileOf,
  slug: string,
  maker: string,
  languages: readonly string[],
  {
    locals: { root, viewer },
    ...asked
  }: { locals: Pick<App.Locals, "root" | "viewer"> } & Parameters<typeof inTheirs>[1],
) {
  const w = pickStoreWords(languages);
  try {
    const store = await storeOf(slug, viewer, buyingOf(root));
    if (!store) return null;
    const language = store.rows.length ? await inTheirs(slug, asked) : null;
    return draw(
      { ...store, rows: store.rows.map(row => extraIn(row, language)) },
      maker,
      w,
      pickWords(languages).locale,
    );
  } catch (cause) {
    captureException(cause);
    return failedStore(w);
  }
}
