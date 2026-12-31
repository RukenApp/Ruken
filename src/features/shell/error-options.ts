// What a report to Sentry carries and leaves out. The browser fetches this with Sentry itself, after the person's yes, so the
// first load goes without it.
import type { ErrorReports } from "./errors.ts";
import { OWN_LINK } from "./own-link.ts";

/** An address without what may follow it or name a person's own link. */
export const plainAddress = (address: string): string => address.replace(/[?#].*$/s, "").replace(OWN_LINK, "/$1/-");

interface Report {
  request?: { url?: string; query_string?: unknown };
  transaction?: string;
  breadcrumbs?: { data?: Record<string, unknown> }[];
}

/** The addresses in a report, made plain just before it goes. */
export function withPlainAddresses<Sent extends Report>(report: Sent): Sent {
  if (report.request) {
    delete report.request.query_string;
    if (report.request.url) report.request.url = plainAddress(report.request.url);
  }
  if (report.transaction) report.transaction = plainAddress(report.transaction);
  for (const { data } of report.breadcrumbs ?? [])
    for (const key of ["from", "to", "url"]) if (typeof data?.[key] === "string") data[key] = plainAddress(data[key]);
  return report;
}

/**
 * Sentry's options, the same on the Worker and in the browser. Sentry 11 decides what personal data goes with a report
 * by `dataCollection`, not `sendDefaultPii` (its defaults send the person, cookies and headers): so no person (which
 * also stops Sentry working out the IP address itself), no cookies, no headers (they carry the address) and no bodies.
 * It also notes every address the code asked before the error, and one of Twilio's holds the phone number, so those are left out. So
 * is what the code wrote to the console, since some of those lines name whose payment or post it was.
 * It counts each visit too, which nobody was asked about.
 */
export function sentryOptions(reports: ErrorReports) {
  return {
    dsn: reports.dsn,
    environment: reports.environment,
    release: reports.release,
    sendDefaultPii: false as const,
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [] as never[] },
    beforeBreadcrumb: <Crumb extends { category?: string }>(crumb: Crumb) =>
      ["fetch", "xhr", "console"].includes(crumb.category ?? "") ? null : crumb,
    beforeSend: withPlainAddresses,
    integrations: <One extends { name: string }>(usual: One[]) => usual.filter(({ name }) => name !== "BrowserSession"),
  };
}
