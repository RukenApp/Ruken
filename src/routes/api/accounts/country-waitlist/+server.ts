import type { RequestHandler } from "@sveltejs/kit";
import { accountsOf } from "../../../../features/accounts/accounts.ts";

export const POST: RequestHandler = async ({ request, url, locals, getClientAddress }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const data = await request.json().catch(() => null);
  const country = data?.countryCode ?? data?.country;
  const phone = data?.phoneNumber ?? data?.phone;
  if (typeof country !== "string" || typeof phone !== "string") return new Response(null, { status: 400 });
  const status = await accountsOf(locals.root).waitlist(country, phone, getClientAddress());
  return Response.json({ told: status === 200 }, { status });
};
