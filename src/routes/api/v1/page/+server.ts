import type { EditorProblem } from "../../../../features/profiles/profiles.ts";
import { lookSoon } from "../../../../features/looks/looks.ts";
import { problem, readJson } from "../api.server.ts";
import { onPage, words } from "./page-call.server.ts";

export const GET = onPage(async () => null);

export const PATCH = onPage(async ({ event, caller, edit }) => {
  /** Once words of theirs are saved, they are looked at. */
  const looked = async (saving: Promise<EditorProblem | null>) => {
    const refused = await saving;
    if (!refused) lookSoon(event.locals.root, caller.userId);
    return refused;
  };
  const body = await readJson(event.request);
  if (!body || Object.keys(body).length !== 1) return problem(400, "Change one thing at a time.");
  if ("sections" in body) return edit.sections(body.sections);
  if (typeof body.handle === "string") return looked(edit.handle(body.handle.trim().toLowerCase()));
  if (typeof body.name === "string") return looked(edit.name(body.name));
  if (typeof body.oneLine === "string") return looked(edit.oneLine(body.oneLine));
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
