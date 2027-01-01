import { settingsScreen } from "../../../features/accounts/accounts.browser.ts";
import { loadMembershipSettings } from "../../../features/membership/membership.browser.ts";
import { PlayerEmails } from "../../../features/notices/notices.browser.ts";
import { FriendsSee, PeopleList } from "../../../features/people/people.browser.ts";
import { TextsWeSend } from "../../../features/texts/texts.browser.ts";
import type { PageLoad } from "./$types";

const own: Partial<Record<string, () => Promise<unknown>>> = {
  people: PeopleList,
  friends: FriendsSee,
  texts: TextsWeSend,
  emails: PlayerEmails,
  membership: loadMembershipSettings,
};

/** The section's screen comes with the page, so its card is there from the start. Without it the page asks again. */
export const load: PageLoad = async ({ data }) => {
  const mine = own[data.section];
  if (mine) {
    if (typeof document !== "undefined")
      await mine().then(
        () => {},
        () => {},
      );
    return { ...data, screen: undefined };
  }
  const screen =
    data.section === "video"
      ? undefined
      : await settingsScreen().then(
          file => file.default,
          () => undefined,
        );
  return { ...data, screen };
};
