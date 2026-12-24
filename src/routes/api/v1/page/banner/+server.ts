import { PHOTO_MAX_BYTES } from "../../../../../features/profiles/profiles.ts";
import { uploadBytes } from "../../../../../features/games/games.ts";
import { upload } from "../../api.server.ts";
import { looked, onPage, words } from "../page-call.server.ts";

export const PUT = onPage(async ({ event, caller, edit }) => {
  const request = await upload(event, caller, PHOTO_MAX_BYTES);
  const bytes = await uploadBytes(request, PHOTO_MAX_BYTES, size => words.photoLarge((size / 1_000_000).toFixed(1)));
  return looked({ event, caller }, edit.banner({ bytes, contentType: request.headers.get("content-type") ?? "" }));
});

export const DELETE = onPage(async ({ edit }) => edit.banner(null));
