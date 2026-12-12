// Opening one story of the built catalogue the way the catalogue test needs it: the story alone in its frame, its
// fonts in, and its root's `data-state` written. Tests wait on that, never on a clock (spec sections 8 and 11).
import type { Page } from "@playwright/test";
import { tabKey } from "../../support/phone.ts";
import { pageHasSettled } from "../../support/wait.ts";

export interface StoryEntry {
  id: string;
  title: string;
  name: string;
  type: string;
  tags?: string[];
}

/** The address of one story on its own, without Storybook's frame round it. */
export function storyPath(id: string): string {
  return `/iframe.html?id=${encodeURIComponent(id)}&viewMode=story`;
}

/** Waits until the story has drawn its state, its fonts are in and anything that moves once (a card rising) has stopped. */
export async function storyHasSettled(page: Page): Promise<void> {
  await pageHasSettled(page, "#storybook-root [data-state]");
}

export { tabKey };
