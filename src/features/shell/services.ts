// The frame's way for a page below it to say where Sentry and PostHog are after it starts one (the Cookies page's
// switches), so the page root's `data-errors` and `data-analytics` stay true.
import { getContext, hasContext } from "svelte";
import type { ServiceState } from "./telemetry.ts";

export const SERVICES = Symbol("services");

export type TellService = (service: "errors" | "analytics", state: ServiceState) => void;

/** The frame's teller, or one that tells nobody where there is no frame. */
export function getServices(): TellService {
  return hasContext(SERVICES) ? getContext<TellService>(SERVICES) : () => {};
}
