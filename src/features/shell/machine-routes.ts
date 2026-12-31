import { consentRoute } from "./consent-routes.ts";

// What only the server has to know of an address. Frame is in the feed's first load, and none of these pages has it.

/** What a provider's form comes back to, and the pretend form: pages inside a page. */
const inside = new Set(["/studio/money/pay/done", "/studio/money/pay/test-form"]);

/** No page of its own that a person opens, so nothing is asked, moved or remembered there. */
export const machineRoute = (routeId: string) =>
  routeId === "/studio/creator/streams/back/[place=place]" ||
  routeId === "/studio/creator/streams/fake/[page]" ||
  routeId === "/[x+2e]well-known/change-password" ||
  inside.has(routeId) ||
  consentRoute(routeId) === "machine";
