import { test as base } from "@playwright/test";

// Give each layout a separate synthetic client so parallel guest journeys don't share one minute's budget.
export const test = base.extend({
  extraHTTPHeaders: async ({ extraHTTPHeaders }, use, info) => {
    const client = info.config.projects.findIndex(project => project.name === info.project.name) + 1;
    await use({ ...extraHTTPHeaders, "cf-connecting-ip": "192.0.2." + client });
  },
});
