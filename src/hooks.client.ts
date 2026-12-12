// The browser's hooks: an error SvelteKit catches while a page loads goes to Sentry, only once "Finds what breaks"
// is on (src/features/shell/telemetry.ts starts it from the consent record).
import type { HandleClientError } from "@sveltejs/kit/hooks";
import { reportError } from "./features/shell/telemetry.ts";

export const handleError: HandleClientError = ({ error }) => {
  reportError(error);
};
