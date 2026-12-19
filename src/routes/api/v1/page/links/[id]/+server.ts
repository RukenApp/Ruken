import { onPage, saveLink } from "../../page-call.server.ts";

export const PATCH = onPage(saveLink, true);
export const DELETE = onPage(async ({ edit, event }) => edit.remove(event.params.id!), true);
