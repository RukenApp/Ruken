import { captureException } from "@sentry/sveltekit";
import { redirect, type RequestEvent } from "@sveltejs/kit";

export function viewerOf({ locals, url, setHeaders }: Pick<RequestEvent, "locals" | "url" | "setHeaders">) {
  setHeaders({ "cache-control": "no-store" });
  if (!locals.viewer) redirect(303, "/sign-in?next=" + encodeURIComponent(url.pathname));
  return locals.viewer;
}

export async function readScreen<T>(read: Promise<T>) {
  try {
    return await read;
  } catch (error) {
    captureException(error);
    return null;
  }
}
