import type { RequestHandler } from "@sveltejs/kit";
import { giveApp } from "../../../../../features/pages/apps/give.ts";

export const GET: RequestHandler = ({ locals, params, request }) =>
  giveApp(locals.root.files, params.file ?? "", request);

export const HEAD = GET;
