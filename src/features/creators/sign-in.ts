// A return may have a code even on a failed trip. Kit and error reporting need only the bare address.
// Keep the query off the event, including its enumerable locals, and give it only to this request's handler.
const queries = new WeakMap<object, URLSearchParams>();
export function signInPath(id: string | null, path: string) {
  if (id === "/studio/creator/streams/back/[place=place]" || id === "/studio/creator/streams/fake/[page]") return true;
  try {
    path = decodeURIComponent(path);
  } catch {
    /* Still protect a readable prefix before a malformed segment. */
  }
  return /^\/studio\/creator\/streams\/(?:back(?:\/|$)|fake\/sign-in\/?$)/.test(path);
}

export function hideSignIn(event: { url: URL; request: Request; locals: object }) {
  queries.set(event.locals, new URLSearchParams(event.url.search));
  event.url.search = "";
  const headers = new Headers(event.request.headers);
  headers.delete("referer");
  event.request = new Request(event.url.href, { method: event.request.method, headers });
}

export function signInQuery(locals: object) {
  const query = queries.get(locals);
  queries.delete(locals);
  return query ?? new URLSearchParams();
}
