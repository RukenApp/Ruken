import { payoutsOf, payWays } from "../../../../../features/money/money.ts";
import { readTestForm, testFormPage } from "../../../../../features/studio/studio.ts";
import { asked } from "../../../../../lib/words/asked.ts";
import { pickMoneyPageWords } from "../../../../../lib/words/moneypages/index.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };
const page = {
  ...noStore,
  "content-type": "text/html; charset=utf-8",
  "content-security-policy":
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'self'",
};
const none = (status: number) => new Response(null, { status, headers: noStore });

/** Why this page isn't there: only the fakes have it, and only for someone signed in. */
const shut = ({ root, viewer }: App.Locals) =>
  payoutsOf(root).name !== "fake" ? none(404) : viewer ? null : none(401);
/** Where the form goes when it is done, which is only ever a page of ours. */
function backOf(url: URL) {
  const back = URL.parse(url.searchParams.get("back") ?? "", url);
  return back?.origin === url.origin ? back.href : null;
}

function kindOf(url: URL) {
  const kind = url.searchParams.get("form");
  return kind === "bank" || kind === "tax" ? kind : null;
}

export const GET: RequestHandler = ({ locals, url }) => {
  const kind = kindOf(url);
  return (
    shut(locals) ??
    (backOf(url) && kind ? new Response(testFormPage(pickMoneyPageWords(asked()), kind), { headers: page }) : none(404))
  );
};

export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const no = shut(locals),
    back = backOf(url),
    kind = kindOf(url),
    { root, viewer } = locals;
  if (no || !viewer || !back || !kind) return no ?? none(404);
  const form = await request.formData().catch(() => null),
    said = form && readTestForm(form, kind);
  if (!said) return new Response(testFormPage(pickMoneyPageWords(asked()), kind, true), { status: 400, headers: page });
  if (said !== "leave") await payWays(root).fillTestForm({ userId: viewer.userId, sessionId: viewer.sessionId }, said);
  return new Response(null, { status: 303, headers: { ...noStore, location: back } });
};
