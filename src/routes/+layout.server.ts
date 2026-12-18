// Every page knows which languages the person's browser asks for; the root layout picks the words from them. It is
// also told the two outside services' public settings, which the frame starts only after the person's yes (the
// consent record), and the record itself, so a page draws the person's choices as they are.
import { version } from "$app/env";
import { CONSENT_COOKIE, readConsent } from "../features/shell/consent.ts";
import { wantedLanguages } from "../features/shell/languages.ts";
import { telemetryOf } from "../features/shell/telemetry.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = ({ request, locals, cookies, url }) => ({
  languages: [cookies.get("rk_lang") ?? "", ...wantedLanguages(request.headers.get("accept-language"))],
  telemetry: telemetryOf(locals.root.services, url.hostname, version),
  consent: readConsent(cookies.get(CONSENT_COOKIE)),
});
