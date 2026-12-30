import { storePaymentsOf } from "../../../../../../features/store/store.ts";
import { list, owned } from "../../../../../../features/you/you.ts";
import { reads } from "../../player.server.ts";

export const GET = reads(async ({ params, locals: { viewer, root } }) => {
  const tab = params.collection;
  if (tab === "bought") {
    const mine = await owned(viewer, storePaymentsOf(root).name !== "off");
    return {
      games:
        mine?.rows.map(({ name, boughtAt, game }) => ({ slug: game.slug, name: game.name, extra: name, boughtAt })) ??
        [],
      older: !!mine?.older,
    };
  }
  if (tab !== "saved" && tab !== "liked" && tab !== "reposts" && tab !== "sent") return null;
  return { games: (await list(viewer, tab)).map(({ slug, name }) => ({ slug, name })) };
});
