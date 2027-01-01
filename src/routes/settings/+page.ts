import { settingsScreen } from "../../features/accounts/accounts.browser.ts";
import type { PageLoad } from "./$types";

/** The screen comes with the page, so its card is there from the start. Without it the page asks again, and says so when it can't. */
export const load: PageLoad = async ({ data }) => ({
  ...data,
  screen: await settingsScreen().then(
    file => file.default,
    () => undefined,
  ),
});
