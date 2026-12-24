// A return may have a code even on a failed trip. Kit and error reporting need only the bare address.
// Keep the query off the event, including its enumerable locals, and give it only to this request's handler.
const queries = new WeakMap<object, URLSearchParams>();
export const signInPath = (id: string | null, path: string) =>
  id === "/studio/creator/streams/back/[place=place]" || /^\/studio\/creator\/streams\/(?:back(?:\/|$)|fake\/sign-in\/?$)/.test(path);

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
