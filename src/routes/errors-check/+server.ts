// A route that fails on purpose, so a journey can prove the Worker's errors reach Sentry with their environment and
// release (spec slice 1, criterion 10). Only on a preview or a journey's app: on production it is not there, so
// nobody can fill Sentry with it.
import { error, type RequestHandler } from "@sveltejs/kit";
import { environmentOf } from "../../features/shell/errors.ts";

export const GET: RequestHandler = ({ locals, url }) => {
  if (environmentOf(locals.root.services.environment) === "production") error(404);
  // Each check names itself, so Sentry never drops one as a repeat of the last (its dedupe step).
  throw new Error(`The errors check failed on purpose (${url.searchParams.get("check") ?? "no name"}).`);
};
