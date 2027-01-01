import { error, fail } from "@sveltejs/kit";
import { fansOpen } from "../../../../features/money/money.ts";
import { offeredThemes, PHOTO_MAX_BYTES, topGameOf } from "../../../../features/profiles/profiles.ts";
import { finish, finishAndLook, submission } from "../editor.server.ts";
import type { Actions, PageServerLoad } from "./$types";

function roomOf(room: string) {
  if (
    room === "sections" ||
    room === "banner" ||
    room === "address" ||
    room === "name" ||
    room === "about" ||
    room === "photo" ||
    room === "colours"
  )
    return room;
  error(404);
}

export const load: PageServerLoad = async ({ locals, params, parent }) => {
  await parent();
  const room = roomOf(params.room);
  return {
    room,
    themes: room === "colours" ? offeredThemes() : [],
    game:
      locals.viewer && (room === "colours" || room === "photo" || room === "banner")
        ? await topGameOf(locals.viewer)
        : null,
    fans: room === "address" && fansOpen(locals.root),
  } as const;
};

export const actions: Actions = {
  default: async event => {
    const { edit, form, text, words } = await submission(event);
    switch (roomOf(event.params.room)) {
      case "sections": {
        const result = await edit.section(text("id"), text("action"));
        return result ? fail(400, result) : { saved: true };
      }
      case "banner":
        return error(405);
      case "address":
        return finishAndLook(event, await edit.handle(text("value").trim().toLowerCase()));
      case "name":
        return finishAndLook(event, await edit.name(text("value")));
      case "about":
        return finishAndLook(event, await edit.oneLine(text("value")));
      case "colours": {
        const choice = text("value");
        return finish(event, await edit.theme(/^(0|[1-9]\d*)$/.test(choice) ? Number(choice) : NaN));
      }
      case "photo": {
        if (form.has("remove")) return finish(event, await edit.photo(null));
        const file = form.get("photo");
        if (!file || typeof file === "string") return finish(event, { problem: words.photoType });
        if (file.size > PHOTO_MAX_BYTES)
          return finish(event, { problem: words.photoLarge((file.size / 1_000_000).toFixed(1)) });
        return finishAndLook(
          event,
          await edit.photo({ contentType: file.type, bytes: new Uint8Array(await file.arrayBuffer()) }),
        );
      }
    }
  },
};
