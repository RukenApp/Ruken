import type { RequestHandler } from "@sveltejs/kit";
import { accountsOf, outcomes } from "../../../../../features/accounts/accounts.ts";

/** The only addresses it goes back to: a game, an extra somebody was buying, and a game to play, also from a post. */
const BACK =
  /^\/(?:g\/[a-z0-9-]+(?:\/store\?buy=[a-z0-9-]+&|\?)|play\/[a-z0-9-]+\?(?:from=[a-z][a-z0-9]{23}&)?)checked=1$/;

export const GET: RequestHandler = ({ locals }) => {
  if (locals.root.auth.production || locals.viewer?.ageBand !== "adult") return new Response(null, { status: 404 });
  const buttons = [...outcomes, "id"].map(value => `<button name="result" value="${value}">${value}</button>`);
  return new Response(`<!doctype html><form method="post">${buttons.join("")}</form>`, {
    headers: { "content-type": "text/html", "cache-control": "no-store" },
  });
};

export const POST: RequestHandler = async ({ locals, request, url }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403 });
  const { root, viewer } = locals;
  if (root.auth.production || viewer?.ageBand !== "adult") return new Response(null, { status: 404 });
  const value = (await request.formData()).get("result");
  const outcome = value === "id" ? "passed" : outcomes.find(item => item === value);
  const sessionId = url.searchParams.get("session");
  if (
    !outcome ||
    !sessionId ||
    !(await accountsOf(root).fakeResult(
      {
        outcome,
        sessionId,
        tier: value === "id" ? "id" : "face",
      },
      viewer.userId,
    ))
  )
    return new Response(null, { status: 404 });
  if (outcome === "borderline")
    return new Response(null, { status: 303, headers: { location: url.pathname + url.search } });
  const next = url.searchParams.get("next");
  if (next && BACK.test(next)) return new Response(null, { status: 303, headers: { location: next } });
  return Response.json({ passed: outcome === "passed" });
};
