// Error reports (spec slice 1, criterion 10; owner card 2026-12-04 22:27 UTC): Sentry catches errors on the Worker
// always (the server's own errors, nothing from the device), and in the browser only after "Finds what breaks" is on
// (owner card 2026-12-11 22:55 UTC). Every report names where it came from and which commit; no IP address, cookies
// or replay ever go with it.

export type Environment = "production" | "preview";

/** What a report needs to know: where to go, and where it came from. */
export interface ErrorReports {
  /** Sentry's address for the project; empty when this Worker has none (a preview without the secret). */
  dsn: string;
  environment: Environment;
  /** The commit the app was built from. */
  release: string;
}

/**
 * Which copy of the app answered, from the address it was asked on: a pull request's preview (`ruken-preview`'s
 * addresses) and a copy on this machine (a journey, `wrangler dev`) are previews; every other address is production.
 * Read from the address, not a Worker setting, so no binding is added for it.
 */
export function environmentOf(hostname: string): Environment {
  const local = hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
  return local || /(^|[.-])ruken-preview\./.test(hostname) ? "preview" : "production";
}

/**
 * Sentry's options, the same on the Worker and in the browser. Sentry 11 decides what personal data goes with a report
 * by `dataCollection`, not `sendDefaultPii` (its defaults send the person, cookies and headers): so no person (which
 * also stops Sentry working out the IP address itself), no cookies, no headers (they carry the address) and no bodies.
 * It also notes every address the code asked before the error, and one of Twilio's holds the phone number, so those are left out. So
 * is what the code wrote to the console, since some of those lines name whose payment or post it was.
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
  };
}

/** An isolate can answer several hosts. The release is constant for the life of the Worker. */
export function cacheHandles<T>(create: (errors: ErrorReports) => T) {
  const handles = new Map<string, T>();
  return (errors: ErrorReports): T => {
    const key = errors.dsn + "\0" + errors.environment;
    const cached = handles.get(key);
    if (cached !== undefined) return cached;
    const handle = create(errors);
    if (handles.size >= 8) handles.delete(handles.keys().next().value!);
    handles.set(key, handle);
    return handle;
  };
}
