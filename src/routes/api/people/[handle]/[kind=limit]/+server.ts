import type { RequestHandler } from "./$types";
import { validHandle } from "../../../../../features/accounts/accounts.ts";
import { actionRepository, command } from "../../../../../features/actions/actions.ts";
import { endBlockedAsks, sharesOpen } from "../../../../../features/money/money.ts";
import { readLimit, type LimitKind } from "../../../../../features/people/people.ts";

const noStore = { "cache-control": "private, no-store" };

export const PUT: RequestHandler = async ({ request, url, locals, params }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return new Response(null, { status: 401, headers: noStore });
  if (!validHandle(params.handle)) return new Response(null, { status: 404, headers: noStore });
  const answer = await command(request, readLimit, async (id, { on }) => {
    const saved = await actionRepository().save(viewer, id, {
      kind: "person-limit",
      handle: params.handle,
      limit: params.kind as LimitKind,
      on,
    });
    // The block stands whatever happens to the ask, which the next yes to it ends too.
    if (params.kind === "block" && on && sharesOpen(locals.root) && typeof saved === "object" && "result" in saved)
      await endBlockedAsks(viewer.userId, params.handle).catch(error =>
        console.error("shares:block", error instanceof Error ? error.name : typeof error),
      );
    return saved;
  });
  answer.headers.set("cache-control", noStore["cache-control"]);
  return answer;
};
