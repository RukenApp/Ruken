// Every request starts here: the composition root builds the request's Root from the Worker's bindings, and the
// request gets its own database connection, closed after its answer has gone (src/lib/server/db.ts). Sentry watches
// every request on the Worker, always (spec slice 1, criterion 10: the server's own errors, nothing from the device),
// when the Worker has Sentry's address; each report names its environment and the commit (src/features/shell/errors.ts).
import { handleErrorWithSentry, initCloudflareSentryHandle, sentryHandle } from "@sentry/sveltekit";
import type { Handle } from "@sveltejs/kit/hooks";
import { sequence } from "@sveltejs/kit/hooks";
import { version } from "$app/env";
import { accountsOf, cookiePolicy, copyAuthCookies } from "./features/accounts/accounts.ts";
import { gameSlugOfNext, premiumAccess } from "./features/membership/membership.ts";
import { systemClock } from "./lib/clock.ts";
import { CONSENT_COOKIE, readConsent } from "./features/shell/consent.ts";
import { environmentOf, cacheHandles, sentryOptions } from "./features/shell/errors.ts";
import { telemetryOf } from "./features/shell/telemetry.ts";
import { databasePerRequest } from "./lib/server/db.ts";
import { rootOf } from "./lib/server/root.ts";

const startSentry = cacheHandles((errors) => initCloudflareSentryHandle(sentryOptions(errors)));
const watchRequest = sentryHandle();

const identify: Handle = async ({ event, resolve }) => {
  const { locals, cookies, url, request } = event;
  locals.consent = readConsent(cookies.get(CONSENT_COOKIE));
  locals.viewer = null;
  locals.pendingDeletion = null;
  if (!url.pathname.startsWith("/api/v1/") && cookies.get(cookiePolicy(locals.root.auth.baseURL).sessionCookieName)) {
    const session = await accountsOf(locals.root).session(request.headers);
    if (session?.identity) {
      if (session.identity.purgeAfter) locals.pendingDeletion = session.identity;
      else {
        const { membership, ...viewer } = session.identity;
        locals.viewer = { ...viewer, isMember: premiumAccess(membership, systemClock.epochMs()) };
      }
      if (!["/api/auth/sign-out", "/sign-out", "/api/accounts/getting-in"].includes(url.pathname)) copyAuthCookies(cookies, session.setCookies);
    }
  }
  // Until Unit H registers the Play route, keep the signed-in return from Play working.
  if (!event.route.id && request.method === "GET" && locals.viewer && !locals.viewer.isMember &&
      url.pathname.startsWith("/play/") && gameSlugOfNext(url.pathname)) {
    return Response.redirect(new URL("/join?next=" + encodeURIComponent(url.pathname), url), 303);
  }
  return resolve(event);
};

export const handle: Handle = ({ event, resolve }) => {
  const { root, client, afterAnswer } = rootOf(event.url.origin, environmentOf(event.url.hostname) === "production");
  event.locals.root = root;
  const scope = databasePerRequest(client, afterAnswer);
  // A reset can check money history after the response has closed its database connection.
  // Give deferred auth work its own connection, opened only if it queries the database.
  const schedule = root.runInBackground;
  root.runInBackground = (task) => schedule(async () => {
    await scope({ event, resolve: async () => {
      await task();
      return new Response(null, { status: 204 });
    } });
  });
  const app = sequence(scope, identify);
  const { errors } = telemetryOf(root.services, event.url.hostname, version);
  if (errors.dsn === "") return app({ event, resolve });
  return sequence(startSentry(errors), watchRequest, app)({ event, resolve });
};

export const handleError = handleErrorWithSentry();
