import { submission } from "./editor.server.ts";
import type { Actions } from "./$types";

export const actions: Actions = {
  default: async event => {
    const { edit } = await submission(event);
    await edit.putBack();
    return { saved: true };
  },
};
