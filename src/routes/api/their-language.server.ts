import { captureException } from "@sentry/sveltekit";
import { spokenFor } from "../../features/languages/languages.ts";
import { askedLanguages } from "../../features/shell/languages.ts";

/** A game's own words in the first language this person asks for that its maker added, also one Ruken itself doesn't have, or null for English. A translation that can't be read leaves English, never a broken page. */
export async function inTheirs(
  slug: string,
  { request, cookies }: { request: Request; cookies: { get(name: string): string | undefined } },
) {
  try {
    return await spokenFor(slug, askedLanguages(request, cookies));
  } catch (cause) {
    captureException(cause);
    return null;
  }
}
