import type { RequestEvent } from "@sveltejs/kit";
import { lookSoon } from "../../../../features/looks/looks.ts";
import { pageEditor, type EditorProblem } from "../../../../features/profiles/profiles.ts";
import { pickProfileWords } from "../../../../lib/words/profiles/index.ts";
import { api, maker, problem, readJson } from "../api.server.ts";

export const words = pickProfileWords("en").makerPage;
type Editor = ReturnType<typeof pageEditor>;
type PageCall = { event: RequestEvent; caller: Awaited<ReturnType<typeof maker>>; edit: Editor };

async function view(edit: Editor) {
  const { banner, sections, handle, name, oneLine, themeId, listed, views, photo, own, links } = await edit.read();
  return {
    banner,
    sections,
    handle,
    name,
    oneLine,
    themeId,
    listed,
    views,
    photo,
    photoCheck: own.checks.photo?.state ?? "none",
    bannerCheck: own.checks.banner?.state ?? "none",
    links: links.map(({ id, title, url, kind, hidden, check }) => ({
      id,
      title,
      url,
      kind,
      hidden,
      check: check?.state ?? "none",
    })),
  };
}

/** Answers with the page as it is now, and with a `note` when the change did something more that its maker has to know. */
export function onPage(
  run: (call: PageCall) => Promise<Response | EditorProblem | { note: string } | null | void>,
  links = false,
) {
  return api(async event => {
    const caller = await maker(event);
    if (!(await caller.service.whoIs(caller.userId)).handle) return problem(404, words.gone);
    const edit = pageEditor(caller.userId, event.locals.root.files, event.locals.root, undefined, ["en"]);
    const result = await run({ event, caller, edit });
    if (result instanceof Response) return result;
    if (result && "problem" in result)
      return Response.json(result, { status: result.problem === words.missing ? 404 : 400 });
    const page = await view(edit);
    return Response.json(links ? { links: page.links } : { ...page, ...(result ? { note: result.note } : {}) }, {
      status: event.request.method === "POST" ? 201 : 200,
    });
  });
}

/** Hands on what saving something of theirs answered. Once it is saved, it is looked at. */
export async function looked(
  { event, caller }: Pick<PageCall, "event" | "caller">,
  saving: Promise<EditorProblem | null>,
) {
  const refused = await saving;
  if (!refused) lookSoon(event.locals.root, caller.userId);
  return refused;
}

/** Adds a link, or changes one. */
export async function saveLink({ event, caller, edit }: PageCall) {
  const { id } = event.params;
  const link = id ? (await edit.read()).links.find(row => row.id === id) : undefined;
  if (id && !link) return problem(404, words.missing);
  const body = await readJson(event.request);
  if (!body) return problem(400, words.kind);
  if (id && Object.keys(body).length === 1) {
    if (typeof body.hidden === "boolean") return edit.hidden(id, body.hidden);
    if (body.move === "up" || body.move === "down") return edit.move(id, body.move);
  }
  const { kind = link?.kind ?? "link", title = link?.title ?? "", url = link?.url } = body;
  if (
    (kind !== "link" && kind !== "social" && kind !== "game_elsewhere") ||
    typeof title !== "string" ||
    typeof url !== "string"
  )
    return problem(400, words.kind);
  return looked({ event, caller }, edit.link({ kind, title, url }, id));
}
