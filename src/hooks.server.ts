// Every request starts here: the composition root builds the request's Root from the Worker's bindings, and the
// request gets its own database connection, closed after its answer has gone (src/lib/server/db.ts). Sentry watches
// every request on the Worker, always (spec slice 1, criterion 10: the server's own errors, nothing from the device),
// when the Worker has Sentry's address; each report names its environment and the commit (src/features/shell/errors.ts).
import { handleErrorWithSentry, initCloudflareSentryHandle, sentryHandle } from "@sentry/sveltekit";
import type { Handle } from "@sveltejs/kit/hooks";
import { sequence } from "@sveltejs/kit/hooks";
import { version } from "$app/env";
import { sentryOptions } from "./features/shell/errors.ts";
import { telemetryOf } from "./features/shell/telemetry.ts";
import { databasePerRequest } from "./lib/server/db.ts";
import { rootOf } from "./lib/server/root.ts";

// Sentry's settings come from the Worker's bindings, which only exist inside a request: its start is made by the
// first request that has an address, and kept for the Worker's life.
let startSentry: Handle | undefined;
const watchRequest = sentryHandle();

export const handle: Handle = ({ event, resolve }) => {
  const { root, client, afterAnswer } = rootOf();
  event.locals.root = root;
  const app = databasePerRequest(client, afterAnswer);
  const { errors } = telemetryOf(root.services, event.url.hostname, version);
  if (errors.dsn === "") return app({ event, resolve });
  startSentry ??= initCloudflareSentryHandle(sentryOptions(errors));
  return sequence(startSentry, watchRequest, app)({ event, resolve });
};

export const handleError = handleErrorWithSentry();
