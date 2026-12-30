import { error, fail } from "@sveltejs/kit";
import { submission } from "../editor.server.ts";
import type { Actions } from "./$types";

export const actions: Actions = {
  default: async event => {
    const { edit, text } = await submission(event);
    const id = text("id");
    const action = text("action");
    const result =
      action === "remove"
        ? await edit.remove(id)
        : action === "hide" || action === "show"
          ? await edit.hidden(id, action === "hide")
          : action === "up" || action === "down"
            ? await edit.move(id, action)
            : error(400);
    if (result) return fail(400, result);
    return { saved: true };
  },
};
