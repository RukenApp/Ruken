import { onPage, saveLink } from "../page-call.server.ts";

export const GET = onPage(async () => null, true);
export const POST = onPage(saveLink, true);
