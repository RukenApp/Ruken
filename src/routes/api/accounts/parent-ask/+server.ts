import type { RequestHandler } from "@sveltejs/kit";
import { accountsOf } from "../../../../features/accounts/accounts.ts";

export const POST: RequestHandler = async ({ request, locals, url }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const { root } = locals,
    viewer = locals.viewer ?? locals.waiting;
  if (!viewer || viewer.ageBand === "adult") return new Response(null, { status: 403 });
  const data = await request.json().catch(() => null);
  const name = data?.name ?? viewer.name;
  const country = data?.country ?? data?.countryCode;
  const phone = data?.phone ?? data?.phoneNumber;
  const email = typeof data?.email === "string" ? data.email : "";
  if (typeof name !== "string" || typeof country !== "string" || (!email && typeof phone !== "string"))
    return Response.json({ outcome: "bad-phone" });
  const answer = await accountsOf(root).parents().ask(viewer.userId, { name, country, phone, email }, url.origin);
  const outcome =
    answer === "bad-number"
      ? "bad-phone"
      : ["bad-name", "refused-number", "adult"].includes(answer)
        ? "not-sent"
        : answer;
  return Response.json({ outcome });
};

export const DELETE: RequestHandler = async ({ request, locals, url }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const viewer = locals.viewer ?? locals.waiting;
  if (!viewer) return new Response(null, { status: 403 });
  await accountsOf(locals.root).parents().cancel(viewer.userId);
  return new Response(null, { status: 204 });
};
