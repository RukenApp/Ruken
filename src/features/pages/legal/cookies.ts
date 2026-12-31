import type { LegalWordsShape } from "../../../lib/words/legal/shape.ts";
import { CONSENT_COOKIE } from "../../shell/consent.ts";

// The session name has a __Host- prefix on HTTPS. Optional tools manage their own storage.
export function cookieList({ storage }: LegalWordsShape) {
  return [
    { name: CONSENT_COOKIE, ...storage.consent },
    { name: "rk_lang", ...storage.language },
    { name: "rk_video_quality", ...storage.video },
    { name: "rk_motion", ...storage.motion },
    { name: "rk_session", ...storage.session },
    { name: "rk_signup_browser", ...storage.signup },
    { name: "rk_staff", ...storage.staff },
    { name: "rk_welcome_back", ...storage.welcome },
    { name: "ph_…_posthog", ...storage.posthog },
  ];
}
