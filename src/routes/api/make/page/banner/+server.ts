import { GameError, uploadBytes } from "../../../../../features/games/games.ts";
import { lookSoon } from "../../../../../features/looks/looks.ts";
import { isPhotoContentType, pageEditor, PHOTO_MAX_BYTES } from "../../../../../features/profiles/profiles.ts";
import { languageOfRequest } from "../../../../../features/shell/languages.ts";
import { pickProfileWords } from "../../../../../lib/words/profiles/index.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store" };

export const PUT: RequestHandler = async ({ request, url, locals, cookies }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer?.handle) return new Response(null, { status: 401, headers: noStore });
  const contentType = request.headers.get("content-type") ?? "";
  if (!isPhotoContentType(contentType)) return new Response(null, { status: 415, headers: noStore });
  const languages = [languageOfRequest(request, cookies)];
  const words = pickProfileWords(languages).makerPage;
  try {
    const bytes = await uploadBytes(request, PHOTO_MAX_BYTES, size => words.photoLarge((size / 1_000_000).toFixed(1)));
    const result = await pageEditor(locals.viewer.userId, locals.root.files, locals.root, undefined, languages).banner({
      bytes,
      contentType,
    });
    if (!result) lookSoon(locals.root, locals.viewer.userId);
    return new Response(result?.problem ?? null, { status: result ? 400 : 204, headers: noStore });
  } catch (error) {
    if (error instanceof GameError) return new Response(error.message, { status: error.status, headers: noStore });
    throw error;
  }
};

export const DELETE: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!locals.viewer?.handle) return new Response(null, { status: 401, headers: noStore });
  await pageEditor(locals.viewer.userId, locals.root.files, locals.root).banner(null);
  return new Response(null, { status: 204, headers: noStore });
};
