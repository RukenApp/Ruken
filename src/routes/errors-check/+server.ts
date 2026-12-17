// A route that fails on purpose, so a journey can prove the Worker's errors reach Sentry with their environment and
// release (spec slice 1, criterion 10). Only on loopback: on public hosts it is not there, so
// nobody can fill Sentry with it.
import { error, type RequestHandler } from "@sveltejs/kit";

export const GET: RequestHandler = ({ url }) => {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) error(404);
  // Each check names itself, so Sentry never drops one as a repeat of the last (its dedupe step).
  throw new Error(`The errors check failed on purpose (${url.searchParams.get("check") ?? "no name"}).`);
};
