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

/** Opens an address of the app and waits until the page says it is ready. */
export async function openApp(page: Page, path = "/"): Promise<void> {
  await page.goto(path);
  await waitForState(pageRoot(page), "ready");
}

/**
 * The key that moves the focus to the next control. WebKit on a Mac follows Safari: Tab alone stops only at fields
 * unless the person has turned on keyboard navigation, and Option-Tab reaches every control.
 */
export function tabKey(page: Page): string {
  return page.context().browser()?.browserType().name() === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
}
