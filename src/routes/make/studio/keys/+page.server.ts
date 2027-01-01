import { error } from "@sveltejs/kit";
import { accountsOf } from "../../../../features/accounts/accounts.ts";
import { githubSendOf } from "../../../../features/gamefiles/gamefiles.ts";
import { gamesRepository, hasAgreed } from "../../../../features/games/games.ts";
import { historyOpen } from "../../../../features/studios/studios.ts";
import { systemClock } from "../../../../lib/clock.ts";
import { keepAs } from "../../page/editor.server.ts";
import { maker } from "../../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { root, person, studio } = event.locals;
  if (!historyOpen(root)) error(404);
  const { userId, name } = maker(event, "private, no-store");
  event.depends("studio:keys");
  const [keys, send, agreed] = await Promise.all([
    accountsOf(root).helperKeysOf(person!.userId, userId),
    githubSendOf(userId),
    hasAgreed(gamesRepository(), userId),
  ]);
  return {
    menu: "computer",
    keep: keepAs(event),
    name,
    own: !studio,
    as: studio?.id ?? "me",
    role: studio?.role ?? ("owner" as const),
    keys,
    github: { on: !!send, agreed, by: studio ? (send?.name ?? null) : null },
    now: systemClock.epochMs(),
  };
};
