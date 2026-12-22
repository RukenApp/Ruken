// After Kit resolves the route, the composition root builds the request's Root from the Worker's bindings, and the
// request gets its own database connection, closed after its answer has gone (src/lib/server/db.ts). Sentry watches
// requests that reach this hook (spec slice 1, criterion 10: the server's own errors, nothing from the device),
// when the Worker has Sentry's address; each report names its environment and the commit (src/features/shell/errors.ts).
import { handleErrorWithSentry, initCloudflareSentryHandle, sentryHandle } from "@sentry/sveltekit";
import type { Handle } from "@sveltejs/kit/hooks";
import { sequence } from "@sveltejs/kit/hooks";
import { version } from "$app/env";
import { accountsOf, cookiePolicy, copyAuthCookies } from "./features/accounts/accounts.ts";
import { staffOf, staffRoute } from "./features/staff/staff.ts";
import { premiumAccess } from "./features/membership/membership.ts";
import { systemClock } from "./lib/clock.ts";
import { consentRoute } from "./features/shell/consent-routes.ts";
import { CONSENT_COOKIE, readConsent } from "./features/shell/consent.ts";
import { environmentOf, cacheHandles, sentryOptions } from "./features/shell/errors.ts";
import { httpsAddress, isPublicHost, publicAddress } from "./features/shell/host.ts";
import { oldAddress } from "./features/shell/old-addresses.ts";
import { telemetryOf } from "./features/shell/telemetry.ts";
import { databasePerRequest } from "./lib/server/db.ts";
import { rootOf } from "./lib/server/root.ts";

const startSentry = cacheHandles((errors) => initCloudflareSentryHandle(sentryOptions(errors)));
const watchRequest = sentryHandle();

const identify: Handle = async ({ event, resolve }) => {
  const { locals, cookies, url, request } = event;
  // Publicly cached search files must never refresh a session or set a cookie.
  if (event.route.id === "/robots.txt" || event.route.id === "/sitemap.xml") return resolve(event);
  const studio = /^\/(api\/)?make(?:\/|$)/.test(url.pathname);
  if (studio && !["GET", "HEAD", "OPTIONS"].includes(request.method) && request.headers.get("origin") !== url.origin)
    return new Response(null, { status: 403, headers: { "cache-control": "no-store" } });
  const rawConsent = cookies.get(CONSENT_COOKIE);
  locals.consent = readConsent(rawConsent);
  // V1 set rk_consent with HttpOnly, so browser document.cookie writes are silently rejected
  // until the server expires the stale cookie on a page response.
  if (
    rawConsent !== undefined &&
    locals.consent.day === null &&
    !url.pathname.startsWith("/api/") &&
    consentRoute(event.route.id ?? "") !== "machine"
  ) {
    cookies.delete(CONSENT_COOKIE, {
      path: "/",
      httpOnly: false,
      sameSite: "lax",
      secure: url.protocol === "https:",
    });
  }
  locals.viewer = null;
  locals.staff = null;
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
  locals.staff = await staffOf(locals.viewer, cookies, staffRoute(event.route.id) !== null);
  const response = await resolve(event);
  if (studio) response.headers.set("cache-control", "no-store");
  return response;
};

export const handle: Handle = async ({ event, resolve }) => {
  const encrypted = httpsAddress(event.url);
  if (encrypted) return moved(encrypted);
  const location = oldAddress(event.url, event.request.method);
  const response = location ? moved(location) : await serve({ event, resolve });
  if (!isPublicHost(event.url.hostname)) response.headers.set("x-robots-tag", "noindex");
  else if (event.url.protocol === "https:") response.headers.set("strict-transport-security", "max-age=31536000");
  return response;
};

function moved(location: string) {
  return new Response(null, { status: 308, headers: { location } });
}

const serve: Handle = ({ event, resolve }) => {
  const { root, client, afterAnswer } = rootOf(event.url.origin, environmentOf(event.url.hostname) === "production");
  const location = publicAddress(event.url, event.request.method, event.route.id, root.play.siteOrigin);
  if (location) return moved(location);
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
