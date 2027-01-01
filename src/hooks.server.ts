// After Kit resolves the route, the composition root builds the request's Root from the Worker's bindings, and the
// request gets its own database connection, closed after its answer has gone (src/lib/server/db.ts). Sentry watches
// requests that reach this hook (spec slice 1, criterion 10: the server's own errors, nothing from the device),
// when the Worker has Sentry's address; each report names its environment and the commit (src/features/shell/error-options.ts).
import { captureException, handleErrorWithSentry, initCloudflareSentryHandle, sentryHandle } from "@sentry/sveltekit";
import type { Handle, HandleServerError } from "@sveltejs/kit/hooks";
import { sequence } from "@sveltejs/kit/hooks";
import { redirect, type RequestEvent } from "@sveltejs/kit";
import { version } from "$app/env";
import { accountsOf, cookiePolicy, copyAuthCookies, safeNext } from "./features/accounts/accounts.ts";
import { gate, hideSignIn, isGoodAddress, signInPath } from "./features/creators/creators.hook.ts";
import { isStaffAccount, STAFF_HEADERS, STAFF_SIGN_IN, staffOf, staffRoute } from "./features/staff/staff.hook.ts";
import {
  actingAt,
  actsAsUsed,
  asStudio,
  historyOpen,
  NOT_AS_STUDIO,
  usingOf,
  usingOpen,
  wrongAccount,
} from "./features/studios/studios.ts";
import { AS_HEADER } from "./lib/machines/account.ts";
import { playsAll } from "./features/membership/membership.ts";
import { machineRoute } from "./features/shell/machine-routes.ts";
import { CONSENT_COOKIE, readConsent } from "./features/shell/consent.ts";
import { sentryOptions } from "./features/shell/error-options.ts";
import { environmentOf, cacheHandles } from "./features/shell/errors.ts";
import { hiddenAt, offLine } from "./features/shell/hidden-addresses.ts";
import { withinLimit } from "./features/shell/body-limit.ts";
import { atBackDoor, httpsAddress, isPublicHost, publicAddress, unlisted } from "./features/shell/host.ts";
import { copyLanguage, LANGUAGE_COOKIE, languageHere, languageOfRequest } from "./features/shell/languages.ts";
import { pagePolicy, SAFE_HEADERS } from "./features/shell/page-policy.ts";
import { alarm } from "./lib/server/alarm.ts";
import { pickWords } from "./lib/words/index.ts";
import { speak, spoken } from "./lib/words/every.ts";
import { oldAddress } from "./features/shell/old-addresses.ts";
import { telemetryOf } from "./features/shell/telemetry.ts";
import { troubleAnswer, troublePage, withoutAccount } from "./features/shell/trouble.ts";
import { answering } from "./lib/server/answering.ts";
import { databasePerRequest } from "./lib/server/db.ts";
import { AS_LIVE_COOKIE, isOff } from "./lib/hidden.ts";
import { rootOf } from "./lib/server/root.ts";

const startSentry = cacheHandles(errors => initCloudflareSentryHandle(sentryOptions(errors)));
const watchRequest = sentryHandle();

/** What a suspended person can still open: why they are out, Help, writing to Ruken, the legal pages and the way out. So can someone too
 *  young. A route's id starts with its group, such as (public), which the address leaves out. */
const HELD_PAGES =
  /^(?:\/\([^/]+\))?\/(?:held|locked(?:\/details)?|sign-out|terms|privacy|cookies|copyright|accessibility|licenses|stop-emails\/[^/]+|contact(?:\/.*)?|help(?:\/.*)?|legal\/.*)$/;

/** Where Ruken opens: the pages that first ask someone to agree to the Terms. Settings, signing out, help and the Terms themselves never do. */
const OPENS = /^\/(?:feed|g|search|inbox|me|make(?!\/github)|\[handle=at\])(?:\/|$)/;

const SIGN_INS = /^\/(?:sign-in|sign-up|forgot-password)$/;

const identify: Handle = async ({ event, resolve }) => {
  const { locals, cookies, url, request } = event;
  // Publicly cached search files must never refresh a session or set a cookie.
  if (["/robots.txt", "/sitemap.xml", "/.well-known/security.txt"].includes(event.route.id ?? ""))
    return resolve(event);
  const studio = /^\/(api\/)?make(?:\/|$)/.test(url.pathname);
  if (studio && !["GET", "HEAD", "OPTIONS"].includes(request.method) && request.headers.get("origin") !== url.origin)
    return new Response(null, { status: 403, headers: { "cache-control": "no-store" } });
  const page = !url.pathname.startsWith("/api/") && !machineRoute(event.route.id ?? "");
  takeConsent(event, page);
  locals.viewer = null;
  locals.person = null;
  locals.studio = null;
  locals.using = null;
  locals.hides = locals.root.hides;
  locals.staff = null;
  locals.pendingDeletion = null;
  locals.held = null;
  locals.waiting = null;
  locals.needsEmail = false;
  locals.needsTerms = false;
  locals.young = null;
  locals.choiceOf = null;
  const cookie = cookies.get(cookiePolicy(locals.root.auth.baseURL).sessionCookieName);
  // A fan clip plays in many pieces. At an address that is still good for this reader, none of them asks the database anything, not even who they are.
  if (event.route.id === "/media/fan/[post=id]/[round]/[file]") {
    if (!gate(locals.root, "/media/fan/[post=id]/[round]/[file]")) return resolve(event);
    locals.fanAddressUntil = isGoodAddress(locals.root, url, cookie || null)
      ? Number(url.searchParams.get("until"))
      : null;
    if (locals.fanAddressUntil !== null) return resolve(event);
  }
  let refreshed: string[] = [];
  if (!url.pathname.startsWith("/api/v1/") && cookie)
    try {
      refreshed = await whoAsks(event);
    } catch (cause) {
      captureException(new Error("Nobody could say who is signed in", { cause }));
      locals.choiceOf = null;
      const instead = withoutAccount({
        route: event.route.id,
        path: url.pathname,
        page,
        data: event.isDataRequest || request.headers.get("x-sveltekit-action") === "true",
      });
      if (instead === "page") return troublePage(locals.root.language);
      if (instead === "refuse") return troubleAnswer();
    }
  const sent = page && sentTo(event);
  if (sent) return leadTo(sent, request, refreshed);
  const used = opensAsStudio(event);
  const off = switchedOff(event, page);
  if (off) return off;
  const staffAddress = staffRoute(event.route.id);
  locals.staff = await staffOf(locals.viewer, cookies, staffAddress !== null);
  openTheirs(locals);
  locals.person = locals.viewer;
  if (locals.viewer && wrongAccount(event.route.id, request.method, request.headers.get(AS_HEADER), locals.using))
    return otherAccount();
  if (used) {
    locals.studio = locals.using;
    locals.viewer = asStudio(locals.viewer!, locals.using!);
  } else {
    const refused = await actAsTeam(event, page);
    if (refused) return refused;
  }
  if (staffAddress) return behindTheDoor(event, resolve, staffAddress, refreshed);
  const response = await resolve(event);
  if (studio) response.headers.set("cache-control", "no-store");
  // A shut gate answers before the page can set headers. Its 404 must stay private too.
  if (/^\/(?:api|studio)\/money\/creators(?:\/|$)/.test(url.pathname))
    response.headers.set("cache-control", "private, no-store");
  return response;
};

/** Finds the studio they use Ruken as, and whether this address is opened as it. One that is hides what a studio can't do. */
function opensAsStudio({ locals, route, request }: RequestEvent) {
  if (locals.viewer && usingOpen(locals.root)) locals.using = usingOf(locals.viewer);
  if (!locals.using || !actsAsUsed(route.id, request.method)) return false;
  locals.root = { ...locals.root, hides: new Set([...locals.hides, ...NOT_AS_STUDIO]) };
  return true;
}

/**
 * What a feature that is off answers at its own addresses. A page leads to one that is there, and the command line gets a reason in words.
 * With memberships off, joining is making an account.
 */
function switchedOff({ locals, params, route, url }: RequestEvent, page: boolean) {
  const { hides } = locals.root;
  if (hides.has("store") && /^\/join(?:\/|$)/.test(route.id ?? "")) {
    const next = safeNext(url.searchParams.get("next"));
    redirect(303, locals.viewer ? next : "/sign-up?next=" + encodeURIComponent(next));
  }
  const found = hiddenAt(hides, route.id, params);
  if (!found) return null;
  if (page) redirect(303, found.to ?? "/");
  const headers = { "cache-control": "private, no-store" };
  return url.pathname.startsWith("/api/v1/")
    ? Response.json({ problem: offLine(found.what) }, { status: 404, headers })
    : new Response(null, { status: 404, headers });
}

function takeConsent({ cookies, locals, url }: RequestEvent, page: boolean) {
  const raw = cookies.get(CONSENT_COOKIE);
  locals.consent = readConsent(raw);
  // V1 set rk_consent with HttpOnly, so browser document.cookie writes are silently rejected
  // until the server expires the stale cookie on a page response.
  if (raw !== undefined && locals.consent.day === null && page)
    cookies.delete(CONSENT_COOKIE, {
      path: "/",
      httpOnly: false,
      sameSite: "lax",
      secure: url.protocol === "https:",
    });
}

/** Puts whoever is signed in where they belong: in, or as someone who leaves, is held, is too young, or waits. Answers the cookies that keep them signed in. */
async function whoAsks(event: RequestEvent): Promise<string[]> {
  const { locals, cookies, url, request } = event,
    session = await accountsOf(locals.root).session(request.headers);
  if (!session?.identity) return [];
  locals.choiceOf = session.identity.userId;
  const { language, ...identity } = session.identity;
  await followLanguage(event, identity.userId, language);
  if (identity.purgeAfter) locals.pendingDeletion = identity;
  else if (identity.held) locals.held = identity;
  else if (locals.root.adultsOnly && identity.ageBand !== "adult")
    locals.young = { userId: identity.userId, sessionId: identity.sessionId };
  else {
    const { membership, waiting, hasEmail, agreed, ...viewer } = identity;
    const person = { ...viewer, isMember: playsAll(locals.root, membership) };
    if (waiting && locals.root.inviteOnly) locals.waiting = person;
    else {
      locals.viewer = person;
      locals.needsEmail = !hasEmail && isOff(locals.root, "phone");
      // Asked where Ruken is as people have it. The accounts of a preview or a test were never made by the sign-up form.
      locals.needsTerms = !agreed && locals.root.hides.size > 0;
      // One that fails is tried again with their next page.
      if (waiting)
        await accountsOf(locals.root)
          .comeIn(person.userId)
          .catch((error: unknown) => console.warn("come in", error instanceof Error ? error.name : typeof error));
    }
  }
  if (["/api/auth/sign-out", "/sign-out", "/api/accounts/getting-in"].includes(url.pathname)) return [];
  copyAuthCookies(cookies, session.setCookies);
  return session.setCookies;
}

/**
 * The one page that someone held, too young or waiting is sent to, or null. Someone who joined with a phone number is asked for an email
 * when they open Ruken, while no code can reach that number. They can go on without one. Before that, whoever hasn't agreed to the Terms is
 * asked to.
 */
function sentTo({ isDataRequest, locals, request, route, url }: RequestEvent) {
  if (locals.held && !HELD_PAGES.test(route.id ?? "")) return "/held";
  if (locals.young && !HELD_PAGES.test(route.id ?? "")) return "/locked";
  // Only a page that opens asks. A form sent from one that was open already would lose what is in it.
  const opens = !isDataRequest && /^(?:GET|HEAD)$/.test(request.method);
  if (locals.needsTerms && opens && OPENS.test(route.id ?? "")) {
    const next = url.pathname + url.search;
    return "/agree" + (next === "/feed" ? "" : "?next=" + encodeURIComponent(next));
  }
  if (locals.needsEmail && route.id === "/feed" && !url.search && !isDataRequest) return "/settings/email";
  // Signing in or up again would only bring someone who waits back here. A step says they are still filling in their account.
  return locals.waiting && SIGN_INS.test(route.id ?? "") && !url.searchParams.has("step") ? "/waiting" : null;
}

/** The Studio of whoever uses a studio opens at it, on this phone or computer. */
function openTheirs(locals: App.Locals) {
  const { viewer, using } = locals;
  if (viewer && using)
    locals.viewer = { ...viewer, teams: viewer.teams?.map(team => ({ ...team, working: team.id === using.id })) };
}

/** Nothing was done: the page was opened as another account than the one in use now. The header tells it from any other 409. */
const otherAccount = () =>
  new Response(null, { status: 409, headers: { "cache-control": "private, no-store", [AS_HEADER]: "changed" } });

function leadTo(location: string, request: Request, refreshed: string[]) {
  const headers = { "cache-control": "private, no-store" };
  // A form the page sends by itself reads its answer as JSON. It would follow a plain redirect and fail on the page.
  const response =
    request.headers.get("x-sveltekit-action") === "true"
      ? Response.json({ type: "redirect", status: 303, location }, { headers })
      : new Response(null, { status: 303, headers: { ...headers, location } });
  for (const line of refreshed) response.headers.append("set-cookie", line);
  return response;
}

/** Has someone on a team act as their studio where the address is about it. Answers only when they may not. */
async function actAsTeam({ locals, params, request, route, url }: RequestEvent, page: boolean) {
  const as = url.searchParams.get("as");
  // Someone just let go from their only team can still have a page of its open, so that is asked about too.
  if (!locals.viewer || !(locals.viewer.teams?.length || as)) return undefined;
  const slug = params.game ?? (route.id === "/make/github" ? url.searchParams.get("game") : null);
  const team = await actingAt(locals.viewer.teams, { route: route.id ?? "", method: request.method, slug, as });
  // A page they may not open leads back to the ones they may.
  if (team === "refused") {
    if (page) redirect(303, params.game ? "/make/" + params.game : "/make");
    return new Response(null, { status: 403, headers: { "cache-control": "no-store" } });
  }
  if (team) {
    locals.studio = team;
    locals.viewer = asStudio(locals.viewer, team);
  }
  return undefined;
}

/**
 * Someone signed in gets the language they picked, on every device. One they picked here before they signed in becomes their account's,
 * if it has none. One copied here from another account never does: whoever comes after them gets what their browser asks for.
 */
async function followLanguage({ cookies, locals, request, url }: RequestEvent, userId: string, picked: string | null) {
  const { language: here, copied } = languageHere(cookies),
    secure = url.protocol === "https:";
  if (picked !== null && spoken.includes(picked)) {
    if (here !== picked || !copied) copyLanguage(cookies, picked, secure);
  } else if (copied) cookies.delete(LANGUAGE_COOKIE, { path: "/" });
  else if (
    picked === null &&
    spoken.includes(here) &&
    (await accountsOf(locals.root)
      .saveLanguage(userId, here, true)
      .catch(() => console.error("language not kept")))
  )
    copyLanguage(cookies, here, secure);
  locals.root.language = languageOfRequest(request, cookies);
  await speak(locals.root.language);
}

/**
 * Every staff address but the door needs a staff session. Without one, a staff account is sent to the door and anyone else
 * gets the site's own 404. The answer is checked too, so an address that forgets to ask still shows a stranger nothing.
 */
async function behindTheDoor(
  event: RequestEvent,
  resolve: (event: RequestEvent) => Response | Promise<Response>,
  address: "door" | "api" | "page",
  refreshed: readonly string[],
) {
  const { locals, request } = event;
  const bare = (status: number, headers = {}) =>
    new Response(null, { status, headers: { ...headers, ...STAFF_HEADERS } });
  if (address !== "door" && !locals.staff) {
    if (locals.viewer && (await isStaffAccount(locals.viewer.userId))) {
      if (address === "api") return bare(401);
      const response = bare(303, { location: STAFF_SIGN_IN });
      for (const line of refreshed) response.headers.append("set-cookie", line);
      return response;
    }
    if (address === "api" || event.isDataRequest || !["GET", "HEAD"].includes(request.method)) return bare(404);
    const missing = await resolve(event);
    if (missing.status !== 404) return bare(404);
    for (const [name, value] of Object.entries(STAFF_HEADERS)) missing.headers.set(name, value);
    return missing;
  }
  const response = await resolve(event);
  for (const [name, value] of Object.entries(STAFF_HEADERS)) response.headers.set(name, value);
  return response;
}

export const handle: Handle = async ({ event, resolve }) => {
  const id = event.route?.id ?? null,
    trip = signInPath(id, event.url.pathname);
  if (trip) hideSignIn(event);
  const location = httpsAddress(event.url) ?? oldAddress(event.url, event.request.method);
  const response = location
    ? moved(location)
    : await serve({
        event,
        resolve: (at, options) =>
          resolve(at, {
            ...options,
            // The page says its own language: a screen reader speaks it, and the browser fetches that language's words (hooks.client.ts).
            transformPageChunk: async input => {
              const html = (await options?.transformPageChunk?.(input)) ?? input.html;
              return html.replace("%ruken.language%", () => languageOfRequest(event.request, event.cookies));
            },
          }),
      });
  if (unlisted(event.url) || event.url.pathname.startsWith("/media/fan/"))
    response.headers.set("x-robots-tag", "noindex");
  if ((trip || /^\/studio\/creator(?:\/|$)/.test(id ?? event.url.pathname)) && !response.headers.has("cache-control"))
    response.headers.set("cache-control", "private, no-store");
  // Kit's half of the rules is on every page it draws. An answer with rules of its own keeps those.
  const rules = response.headers.get("content-security-policy");
  if (rules?.includes("'nonce-")) {
    const { play, services } = event.locals.root;
    const more = pagePolicy({ games: play.gameAddressPattern, sentryDsn: services.sentryDsn });
    response.headers.set("content-security-policy", `${rules}; ${more}`);
  }
  for (const [name, value] of Object.entries(SAFE_HEADERS))
    if (!response.headers.has(name)) response.headers.set(name, value);
  if (isPublicHost(event.url.hostname) && event.url.protocol === "https:")
    response.headers.set("strict-transport-security", "max-age=31536000");
  return response;
};

function moved(location: string) {
  return new Response(null, { status: 308, headers: { location } });
}

const serve: Handle = async ({ event, resolve }) => {
  const { root, client, afterAnswer } = rootOf(
    event.url.origin,
    environmentOf(event.url.hostname) === "production",
    event.cookies.get(AS_LIVE_COOKIE) === "1",
  );
  const location = publicAddress(event.url, event.request.method, event.route.id, root.play.siteOrigin);
  if (location) return moved(location);
  if (atBackDoor(event.url, event.route.id, root.play.siteOrigin)) return new Response(null, { status: 404 });
  const request = withinLimit(event.request, event.route.id);
  if (request instanceof Response) return request;
  Object.assign(event, { request });
  // Whatever answers this request can say it in the person's language from here on.
  root.language = languageOfRequest(event.request, event.cookies);
  await speak(root.language);
  event.locals.root = root;
  const history = historyOpen(root),
    job = event.url.pathname.startsWith("/jobs/");
  const scope = databasePerRequest(client, afterAnswer, history, job ? null : undefined);
  const patient = databasePerRequest(client, afterAnswer, history, null);
  // A reset can check money history after the response has closed its database connection.
  // Give deferred auth work its own connection, opened only if it queries the database.
  const schedule = root.runInBackground;
  root.runInBackground = task =>
    schedule(async () => {
      await patient({
        event,
        resolve: async () => {
          await task();
          return new Response(null, { status: 204 });
        },
      });
    });
  // Before anything asks the database, and once Sentry listens.
  const crowd: Handle = async ({ event, resolve }) => {
    if (!(await root.floods(event.url.pathname, event.getClientAddress))) return resolve(event);
    alarm("flood: one place asked for too much and was told to wait");
    return new Response(pickWords(root.language).gettingIn.many, {
      status: 429,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "retry-after": "60" },
    });
  };
  const app = sequence(crowd, scope, identify);
  // Staff rooms, jobs, the command line and what other programs ask are in English.
  const english = staffRoute(event.route.id) !== null || /^\/(?:api\/v1|jobs)\//.test(event.url.pathname);
  return answering(
    {
      get language() {
        return english ? "en" : root.language;
      },
      hides: root.hides,
    },
    () => {
      // Don't instrument a provider call, its arguments or the return, even when a provider throws.
      if (privateTrip(event)) return app({ event, resolve });
      const { errors } = telemetryOf(root.services, event.url.hostname, version);
      if (errors.dsn === "") return app({ event, resolve });
      return sequence(startSentry(errors), watchRequest, app)({ event, resolve });
    },
  );
};

const report = handleErrorWithSentry<HandleServerError>();
const privateTrip = (event: RequestEvent) =>
  event.route?.id === "/api/creators/streams" || signInPath(event.route?.id ?? null, event.url.pathname);
export const handleError: typeof report = async input => {
  if (privateTrip(input.event)) return;
  return report(input);
};
