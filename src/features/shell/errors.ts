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

/** Only the Worker's own setting says production; every other copy of the app (a preview, a journey) is a preview. */
export function environmentOf(said: string | undefined): Environment {
  return said === "production" ? "production" : "preview";
}

/** Sentry's options, the same on the Worker and in the browser. */
export function sentryOptions(reports: ErrorReports) {
  return { dsn: reports.dsn, environment: reports.environment, release: reports.release, sendDefaultPii: false } as const;
}
