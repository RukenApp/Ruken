// The one fixture that opens the app the way a person does (spec slice 1, criterion 12): at each of the four layouts
// (360 by 640 is the phone held upright), with touch where the device has it, and waits for the page to say it is ready.
import type { Page } from "@playwright/test";
import { waitForState } from "./wait.ts";

/** The four layouts every screen is checked at (REVIEW.md; spec section 8), named as the journeys' projects are. */
export const LAYOUTS = {
  phone: { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true },
  tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true },
  sideways: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
  computer: { viewport: { width: 1440, height: 900 }, hasTouch: false, isMobile: false },
} as const;

export type Layout = keyof typeof LAYOUTS;

/** The page's root, which carries the whole page's state. */
export const pageRoot = (page: Page) => page.locator("[data-page]");

/** Keep a journey's own saved choices across subsequent visits. */
export async function presetConsent(page: Page, consent: "saved" | "unset" | "v1" = "saved") {
  const context = page.context();
  const name = "rk_consent";
  if (consent === "unset") return context.clearCookies({ name });
  const url = "http://localhost:4173";
  if (consent === "saved" && (await context.cookies(url)).some(cookie => cookie.name === name)) return;
  const value = consent === "v1" ? "v1.2026-11-30" : "v2.2026-12-12.00";
  await context.addCookies([{ name, value, url, httpOnly: consent === "v1", sameSite: "Lax" }]);
}

/** Opens an address of the app and waits until the page says it is ready. */
export async function openApp(
  page: Page,
  path = "/feed",
  consent: "saved" | "unset" | "v1" | "preserve" = "saved",
): Promise<void> {
  if (consent !== "preserve") await presetConsent(page, consent);
  // The page a test just left can still be on its way, and WebKit then lets it win over this one. Somebody would open the address again.
  await page.goto(path).catch((fault: unknown) => {
    if (!String(fault).includes("interrupted by another navigation")) throw fault;
    // Said in the log, so that one that comes often is seen and not only got past.
    console.warn(`opened ${path} twice: ${String(fault).split("\n")[0]}`);
    return page.goto(path);
  });
  await waitForState(pageRoot(page), "ready");
}

/**
 * The key that moves the focus to the next control. WebKit on a Mac follows Safari: Tab alone stops only at fields
 * unless the person has turned on keyboard navigation, and Option-Tab reaches every control.
 */
export function tabKey(page: Page): string {
  return page.context().browser()?.browserType().name() === "webkit" && process.platform === "darwin"
    ? "Alt+Tab"
    : "Tab";
}
