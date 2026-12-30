import { GameError, uploadBytes } from "../../../../../features/games/games.ts";
import { lookSoon } from "../../../../../features/looks/looks.ts";
import { isPhotoContentType, pageEditor, PHOTO_MAX_BYTES } from "../../../../../features/profiles/profiles.ts";
import { languageOfRequest } from "../../../../../features/shell/languages.ts";
import { pickProfileWords } from "../../../../../lib/words/profiles/index.ts";
import type { RequestHandler } from "./$types";
import { fromHerePrivately, privately } from "../../../../../lib/server/from-here.ts";

export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals, cookies }) => {
  if (!locals.viewer?.handle) return new Response(null, { status: 401, headers: privately });
  const contentType = request.headers.get("content-type") ?? "";
  if (!isPhotoContentType(contentType)) return new Response(null, { status: 415, headers: privately });
  const languages = [languageOfRequest(request, cookies)];
  const words = pickProfileWords(languages).makerPage;
  try {
    const bytes = await uploadBytes(request, PHOTO_MAX_BYTES, size => words.photoLarge((size / 1_000_000).toFixed(1)));
    const result = await pageEditor(locals.viewer.userId, locals.root.files, locals.root, undefined, languages).banner({
      bytes,
      contentType,
    });
    if (!result) lookSoon(locals.root, locals.viewer.userId);
    return new Response(result?.problem ?? null, { status: result ? 400 : 204, headers: privately });
  } catch (error) {
    if (error instanceof GameError) return new Response(error.message, { status: error.status, headers: privately });
    throw error;
  }
});

export const DELETE: RequestHandler = fromHerePrivately(async ({ locals }) => {
  if (!locals.viewer?.handle) return new Response(null, { status: 401, headers: privately });
  await pageEditor(locals.viewer.userId, locals.root.files, locals.root).banner(null);
  return new Response(null, { status: 204, headers: privately });
});
