import { finish, finishAndLook, submission } from "../../../editor.server.ts";
import type { Actions } from "./$types";

export const actions: Actions = {
  default: async event => {
    const { edit, text, words } = await submission(event);
    const kind = text("kind");
    if (kind !== "link" && kind !== "social" && kind !== "game_elsewhere")
      return finish(event, { problem: words.kind });
    const id = event.params.link === "add" ? undefined : event.params.link;
    return finishAndLook(
      event,
      await edit.link({ kind, title: text("title"), url: text("url") }, id),
      "/make/page/links",
    );
  },
};
