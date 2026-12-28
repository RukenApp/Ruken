import { error, fail, redirect, type RequestEvent } from "@sveltejs/kit";
import { lookSoon } from "../../../features/looks/looks.ts";
import { pageEditor, type EditorProblem } from "../../../features/profiles/profiles.ts";
import { wantedLanguages } from "../../../features/shell/languages.ts";
import { pickProfileWords } from "../../../lib/words/profiles/index.ts";

export function owner({ locals, url, request, cookies }: RequestEvent) {
  if (!locals.viewer) redirect(303, "/sign-in?next=" + encodeURIComponent(url.pathname));
  if (!locals.viewer.handle) redirect(303, "/settings/name");
  const languages = [cookies.get("rk_lang") ?? "", ...wantedLanguages(request.headers.get("accept-language"))];
  return {
    edit: pageEditor(locals.viewer.userId, locals.root.files, locals.root, undefined, languages),
    words: pickProfileWords(languages).makerPage,
  };
}

export async function submission(event: RequestEvent) {
  if (event.request.headers.get("origin") !== event.url.origin) error(403);
  const editor = owner(event);
  const form = await event.request.formData();
  const text = (field: string) => {
    const value = form.get(field);
    if (typeof value !== "string") error(400);
    return value;
  };
  return { ...editor, form, text };
}

/** What each address in here ends with for someone on a team, so all of it stays with the studio it was opened for. */
export const keepAs = ({ locals: { person, studio } }: Pick<RequestEvent, "locals">) => person?.teams?.length ? "?as=" + (studio?.id ?? "me") : "";

export function finish(event: RequestEvent, problem: EditorProblem | null, path = "/make/page") {
  if (problem) return fail(400, problem);
  redirect(303, path + keepAs(event));
}

/** The same for words or a picture of theirs. Once that is saved, it is looked at. */
export function finishAndLook(event: RequestEvent, problem: EditorProblem | null, path?: string) {
  const { root, viewer } = event.locals;
  if (!problem && viewer) lookSoon(root, viewer.userId);
  return finish(event, problem, path);
}
