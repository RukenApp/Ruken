import { friendsSee } from "../../../features/people/people.ts";
import { error, redirect } from "@sveltejs/kit";
import { accountsOf, sections } from "../../../features/accounts/accounts.ts";
import { membershipOf } from "../../../features/membership/membership.ts";
import { gate } from "../../../features/creators/creators.ts";
import { fansOpen, lastPayOf, moneyOn } from "../../../features/money/money.ts";
import { together } from "../../../lib/words/together.ts";
import { pickProfileWords } from "../../../lib/words/profiles/index.ts";
import { playerEmailsOpen, playerNewsOpen, playerNoticesOf } from "../../../features/notices/notices.ts";
import { choicesOf, noticeTextsOpen } from "../../../features/texts/texts.ts";
import { preferences } from "../../../features/you/you.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, parent, request, setHeaders }) => {
  setHeaders({ "cache-control": "private, no-store" });
  const section = sections.find(part => part === params.section);
  if (!section) error(404);
  const { viewer, root, consent } = locals;
  if (!viewer) redirect(303, "/sign-in?next=/settings/" + section);
  if (section === "feed" && viewer.ageBand === "adult") redirect(303, "/settings");
  if (section === "texts") {
    if (!noticeTextsOpen(root)) error(404);
    if (viewer.ageBand !== "adult") redirect(303, "/settings");
  }
  if (section === "emails") {
    if (!playerEmailsOpen(root)) error(404);
    if (viewer.ageBand !== "adult") redirect(303, "/settings");
  }
  const emails = section === "emails" ? await playerNoticesOf(viewer.userId, playerNewsOpen(root)) : null;
  // Someone with no email has nothing to pick.
  if (section === "emails" && !emails) redirect(303, "/settings");
  const service = accountsOf(root);
  const settings = await service.settings(viewer.userId, consent, root.placeOf(request).country);
  if (section === "texts" && !settings.ending) redirect(303, "/settings");
  if (section === "name" && settings.handle) {
    const { oldAddress, fanLink } = pickProfileWords((await parent()).languages).pageEditor;
    settings.addressNote = settings.maker && fansOpen(root) ? together(oldAddress, fanLink) : oldAddress;
  }
  if (section === "friends") settings.friends = await friendsSee(viewer.userId);
  if (section === "devices")
    settings.devices = {
      sessions: await service.sessions(viewer),
      computers: await service.computersOf(viewer.userId),
    };
  const membership = section === "membership" ? await membershipOf(root).mine(viewer.userId) : undefined;
  const lastPay =
    section === "delete"
      ? await lastPayOf(moneyOn(root), viewer.userId, undefined, undefined, gate(locals.root, "pool"))
      : null;
  const chips =
    section === "feed" && settings.parent === "yes" ? await preferences(viewer, (await parent()).languages) : null;
  const texts = section === "texts" ? await choicesOf(viewer.userId) : null;
  return { settings, section, membership, texts, emails, lastPay, chips };
};
