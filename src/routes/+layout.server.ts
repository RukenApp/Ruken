// Every page knows which languages the person's browser asks for; the root layout picks the words from them.
import { wantedLanguages } from "../features/shell/languages.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = ({ request }) => ({
  languages: wantedLanguages(request.headers.get("accept-language")),
});
