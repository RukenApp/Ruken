import { finish, submission } from "./editor.server.ts";
import type { Actions } from "./$types";

export const actions: Actions = {
  default: async event => {
    const { edit } = await submission(event);
    return finish(event, await edit.putBack());
  },
};
