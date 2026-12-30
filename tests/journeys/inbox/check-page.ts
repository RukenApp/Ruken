import { expect, type Page } from "@playwright/test";
import { layoutProblems } from "../../support/layout.ts";

export async function checkPage(page: Page) {
  expect(await layoutProblems(page)).toEqual([]);
  await checkAxe(page);
}

export async function checkAxe(page: Page) {
  // Run the local axe bundle when supplied, without loading third-party scripts from the network.
  if (process.env.AXE_PATH) {
    await page.addScriptTag({ path: process.env.AXE_PATH });
    const violations = await page.evaluate(async () => {
      const { axe } = window as unknown as {
        axe: { run(options: { runOnly: string[] }): Promise<{ violations: unknown[] }> };
      };
      return (await axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })).violations;
    });
    expect(violations).toEqual([]);
  }
}

/** The same where a page scrolls: at the end where the menu isn't over it, which is its foot, or its top on a phone held sideways. */
export async function checkClear(page: Page) {
  await page.evaluate(() =>
    scrollTo({
      top: innerWidth > innerHeight && innerHeight < 500 ? 0 : document.documentElement.scrollHeight,
      behavior: "instant",
    }),
  );
  await checkPage(page);
}
