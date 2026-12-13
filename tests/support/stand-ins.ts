// The stand-ins for the two outside services (spec slice 1, criteria 9 and 10): the journeys' app is given their
// addresses, so no journey ever reaches the real Sentry or PostHog.
import type { BrowserContext, Request } from "@playwright/test";

export const STAND_IN_SENTRY_PORT = 4177;
/** The Sentry address the journeys' app is given (a key, the stand-in's host and a project number). */
export const STAND_IN_SENTRY_DSN = `http://journeys@127.0.0.1:${STAND_IN_SENTRY_PORT}/1`;
export const STAND_IN_SENTRY_HOST = `127.0.0.1:${STAND_IN_SENTRY_PORT}`;
/** A PostHog project key for the journeys; PostHog's hosts are caught in the browser (catchPostHog) before they leave. */
export const STAND_IN_POSTHOG_KEY = "phc_journeys";

/** Every event the stand-in Sentry has been sent so far. */
export async function sentrySeen(): Promise<Record<string, unknown>[]> {
  const answer = await fetch(`http://${STAND_IN_SENTRY_HOST}/seen`);
  return (await answer.json()) as Record<string, unknown>[];
}

/**
 * Catches every request to any PostHog host in this browser and answers it here, so none ever leaves; the list
 * fills with what the page tried to send.
 */
export async function catchPostHog(context: BrowserContext): Promise<string[]> {
  const asked: string[] = [];
  await context.route(/^https?:\/\/([^/]+\.)?posthog\.com\//, async (route) => {
    asked.push(route.request().url());
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  return asked;
}

/** Whether a browser request went to the stand-in Sentry. */
export const toSentry = (request: Request) => new URL(request.url()).host === STAND_IN_SENTRY_HOST;
