import { fansOpen } from "../../../../features/money/money.ts";
import { pickProfileWords } from "../../../../lib/words/profiles/index.ts";
import { problem, readJson } from "../api.server.ts";
import { looked, onPage, words } from "./page-call.server.ts";

export const GET = onPage(async () => null);

export const PATCH = onPage(async ({ event, caller, edit }) => {
  const body = await readJson(event.request),
    call = { event, caller };
  if (!body || Object.keys(body).length !== 1) return problem(400, "Change one thing at a time.");
  if ("sections" in body) return edit.sections(body.sections);
  if (typeof body.handle === "string") {
    const refused = await looked(call, edit.handle(body.handle.trim().toLowerCase()));
    if (refused || !fansOpen(event.locals.root) || !(await edit.read()).maker) return refused;
    return { note: pickProfileWords("en").pageEditor.fanLink };
  }
  if (typeof body.name === "string") return looked(call, edit.name(body.name));
  if (typeof body.oneLine === "string") return looked(call, edit.oneLine(body.oneLine));
  if (typeof body.themeId === "number") return edit.theme(body.themeId);
  return problem(400, "That didn't work. Try again.");
});

export const PUT = onPage(async ({ edit }) => {
  const refused = await edit.putBack();
  return refused && problem(409, refused.problem);
});

export const DELETE = onPage(async ({ event, edit }) => {
  const body = await readJson(event.request);
  if (typeof body?.confirm !== "string") return problem(400, words.confirm);
  return edit.takeDown(body.confirm);
});
