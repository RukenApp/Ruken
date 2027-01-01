// Every page knows which languages the person's browser asks for; the root layout picks the words from them. It is
// also told the two outside services' public settings, which the frame starts only after the person's yes (the
// consent record), and the record itself, so a page draws the person's choices as they are.
import { inboxNew, inboxOptions } from "../features/inbox/inbox.ts";
import { accountsOf, WELCOME_BACK_COOKIE } from "../features/accounts/accounts.ts";
import { eventsMark, reportsOpen } from "../features/kit/kit.ts";
import { version } from "$app/env";
import { CONSENT_COOKIE, readConsent } from "../features/shell/consent.ts";
import { languageOfRequest } from "../features/shell/languages.ts";
import { asStudio, mayUse, shownAs, usingOpen } from "../features/studios/studios.ts";
import { telemetryOf } from "../features/shell/telemetry.ts";
import { betaWords } from "../lib/words/invites/front.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ depends, request, locals, cookies, url }) => {
  const welcome = cookies.get(WELCOME_BACK_COOKIE) === "1";
  if (welcome) cookies.delete(WELCOME_BACK_COOKIE, { path: "/" });
  const { country, regionCode } = locals.root.placeOf(request);
  depends("inbox:new");
  const invite = url.searchParams.get("invite");
  let count = 0;
  // Whoever is signed in, also while they work in a studio. While they use Ruken as one, the inbox is the studio's.
  const { person, using } = locals;
  if (person) {
    try {
      count = await inboxNew(using ? asStudio(person, using) : person, inboxOptions(locals.root));
    } catch (error) {
      console.error("inbox:new", error instanceof Error ? error.name : typeof error);
    }
  }
  return {
    inboxNew: count,
    using: shownAs(using),
    /** Whether there is a studio they may use Ruken as. */
    switches: usingOpen(locals.root) && !!person?.teams?.some(mayUse),
    country,
    regionCode,
    welcome,
    signedIn: !!locals.viewer,
    inviteOnly: locals.root.inviteOnly,
    // The features that are off, so nothing on a page leads to one.
    hides: [...locals.hides],
    adultsOnly: locals.root.adultsOnly,
    // Asked again with the page, as a link can stop working after it was opened.
    invite:
      locals.root.inviteOnly && invite ? ((await accountsOf(locals.root).inviteWorks(invite)) ? invite : "old") : null,
    // Said here, so that no page waits for a file with these words before it opens.
    beta: locals.root.inviteOnly ? betaWords(locals.root.language, !!locals.waiting) : null,
    // Their account keeps the language they pick, also while they are suspended or leaving.
    hasAccount: !!locals.choiceOf,
    // Whose events a no to "Shows what people like" deletes. While Ruken keeps none, no page asks.
    eventsOf: locals.choiceOf && reportsOpen(locals.root) ? eventsMark(locals.choiceOf) : null,
    waiting: !!locals.waiting,
    adult: (locals.viewer ?? locals.waiting)?.ageBand === "adult",
    languages: [languageOfRequest(request, cookies)],
    telemetry: telemetryOf(locals.root.services, url.hostname, version),
    consent: readConsent(cookies.get(CONSENT_COOKIE)),
  };
};
