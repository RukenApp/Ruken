import type { RequestHandler } from "@sveltejs/kit";
import { accountsOf, validHandle } from "../../../../features/accounts/accounts.ts";
import { copyLanguage } from "../../../../features/shell/languages.ts";
import { spoken } from "../../../../lib/words/every.ts";
import { lookSoon } from "../../../../features/looks/looks.ts";
import { fromHere } from "../../../../lib/server/from-here.ts";

export const POST: RequestHandler = fromHere(async ({ request, url, locals, cookies, getClientAddress }) => {
  const { viewer, root } = locals;
  if (!locals.choiceOf) return new Response(null, { status: 403 });
  const data = await request.json().catch(() => null);
  const field = (key: string): string => (typeof data?.[key] === "string" ? data[key] : "");
  const step = field("step");
  const service = accountsOf(root);
  const reply = (outcome: string, extra = {}) =>
    Response.json({ outcome, ...extra }, { headers: { "cache-control": "no-store" } });
  const saved = (ok: boolean) => reply(ok ? "saved" : "failed");
  // Whoever is signed in, also while they work in a studio, are suspended or are leaving. They can do nothing else then.
  if (step === "language") {
    const language = field("language");
    if (!spoken.includes(language) || !(await service.saveLanguage(locals.choiceOf, language))) return saved(false);
    // After what the hook wrote, which was the one they had.
    copyLanguage(cookies, language, url.protocol === "https:");
    return saved(true);
  }
  if (!viewer) return new Response(null, { status: 403 });
  const { userId } = viewer,
    id = field("id");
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
    case "rename":
      return saved(await service.renameComputer(userId, id, field("name")));
    case "remove":
      return saved(await service.removeComputer(userId, id));
    case "revoke":
      return saved(!!id && !!(await service.revoke(viewer, id)).count);
    case "others":
      await service.revoke(viewer);
      return saved(true);
    case "delete": {
      const them = await service.credentials.isThem(viewer, getClientAddress(), field("password"));
      if (them !== "ok") return reply(them);
      return reply((await service.requestDeletion(userId, viewer.sessionId)) === "staff" ? "staff" : "deleting");
    }
    default: {
      const result = await service.credentials(viewer, getClientAddress(), step, field);
      return reply(result.outcome, result);
    }
  }
});
