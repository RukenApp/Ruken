import { pickHelpWords } from "../../../lib/words/help/index.ts";

/** Help's words for a page's name, which is picked before the page is waited for. The server has every language already. When they don't come, the name is in English. */
export async function helpWords(languages: string[]) {
  const language = languages[0]!;
  if (globalThis.document && language !== "en")
    await import("../../../lib/words/loading.ts").then(({ loadWords }) => loadWords(language, "/help")).catch(() => {});
  return pickHelpWords(languages);
}
