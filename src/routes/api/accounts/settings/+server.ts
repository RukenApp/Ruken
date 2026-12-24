import type { RequestHandler } from "@sveltejs/kit";
import { accountsOf, validHandle } from "../../../../features/accounts/accounts.ts";
import { lookSoon } from "../../../../features/looks/looks.ts";

export const POST: RequestHandler = async ({ request, url, locals, getClientAddress }) => {
  const { viewer, root } = locals;
  if (!viewer || request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const data = await request.json().catch(() => null);
  const field = (key: string): string => typeof data?.[key] === "string" ? data[key] : "";
  const step = field("step");
  const service = accountsOf(root);
  const { userId } = viewer;
  const reply = (outcome: string, extra = {}) => Response.json({ outcome, ...extra }, { headers: { "cache-control": "no-store" } });
  const saved = (ok: boolean) => reply(ok ? "saved" : "failed");
  const id = field("id");
  switch (step) {
    case "available":
    case "name": {
      const handle = field("handle");
      if (!validHandle(handle) || (handle.includes("-") && handle !== viewer.handle)) return reply("badaddr");
      if (step === "available") {
        const suggestions = await service.available(userId, handle);
        return reply(suggestions.length ? "taken" : "free", { suggestions });
      }
      const result = await service.saveName(userId, field("name"), handle);
      if (result.status === "saved") lookSoon(root, userId);
      return reply(result.status, { suggestions: result.suggestions });
    }
    case "rename": return saved(await service.renameComputer(userId, id, field("name")));
    case "remove": return saved(await service.removeComputer(userId, id));
    case "revoke": return saved(!!id && !!(await service.revoke(viewer, id)).count);
    case "others": await service.revoke(viewer); return saved(true);
    case "learning": return saved(viewer.ageBand !== "adult" && !!(await service.setLearning(userId, field("on") === "true")).count);
    case "delete": return reply(await service.requestDeletion(userId, viewer.sessionId) === "staff" ? "staff" : "deleting");
    default: {
      const result = await service.credentials(viewer, getClientAddress(), step, field);
      return reply(result.outcome, result);
    }
  }
};
