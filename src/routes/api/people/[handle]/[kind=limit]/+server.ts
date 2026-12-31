import type { RequestHandler } from "./$types";
import { validHandle } from "../../../../../features/accounts/accounts.ts";
import { actionRepository, command } from "../../../../../features/actions/actions.ts";
import { endBlockedAsks, sharesOpen } from "../../../../../features/money/money.ts";
import { readLimit, type LimitKind } from "../../../../../features/people/people.ts";
import { privately, signedInPrivately } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = signedInPrivately(async ({ request, locals, params }, viewer) => {
  if (!validHandle(params.handle)) return new Response(null, { status: 404, headers: privately });
  // Restricting is gone. Whoever is restricted already can still be let go.
  const read = (body: unknown) => {
    const wants = readLimit(body);
    return wants?.on && params.kind === "restrict" ? null : wants;
  };
  const answer = await command(request, read, async (id, { on }) => {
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
  answer.headers.set("cache-control", privately["cache-control"]);
  return answer;
});
