import { accountsOf } from "../../features/accounts/accounts.ts";
import { askingOf, readFeedPublic } from "../../features/feed/feed.ts";

// Identity for marks and age limits is independent of permission to personalize.
export async function feedViewer({ root, viewer, consent }: App.Locals) {
  const userId = viewer?.userId ?? null;
  const asking = await askingOf(
    readFeedPublic(root.feedPublic, (line) => console.warn(line)),
    { userId, consented: consent.analytics },
    (id) => accountsOf(root).learnerOf(id),
  );
  return [asking, userId, viewer?.ageBand ?? null] as const;
}
