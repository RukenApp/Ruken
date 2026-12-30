import { error, type RequestEvent } from "@sveltejs/kit";

/** For an answer that nothing on the way may keep. */
export const noStore = { "cache-control": "no-store" };
/** For an answer about one person, which only their own browser could have kept. */
export const privately = { "cache-control": "private, no-store" };
/** An answer that is only its status. */
export const empty = (status: number) => new Response(null, { status, headers: noStore });
export const emptyPrivately = (status: number) => new Response(null, { status, headers: privately });

type Answer = Response | Promise<Response>;
type Viewer = NonNullable<App.Locals["viewer"]>;
/** The least of a request the checks read, so the event keeps the address's own `params`. */
type Asked = Pick<RequestEvent, "request" | "url">;

/** Whether one of our own pages sent this. A browser puts the Origin on every request that changes something. */
export const isFromHere = ({ request, url }: Asked) => request.headers.get("origin") === url.origin;

/** For a form's action, whose refusal is an error page. */
export function needsFromHere(event: Asked) {
  if (!isFromHere(event)) error(403);
}

/** The checks a handler stands behind, which refuse with `refuse`. */
const doors = (refuse: typeof empty) => {
  /** Only our own pages reach the handler: what another site sends is refused before it runs. */
  const fromHere =
    <E extends Asked>(handler: (event: E) => Answer) =>
    (event: E): Answer =>
      isFromHere(event) ? handler(event) : refuse(403);
  /** Another site may not make this read. A browser leaves the Origin off its own pages' reads, so none at all is let through. */
  const notFromElsewhere =
    <E extends Asked>(handler: (event: E) => Answer) =>
    (event: E): Answer =>
      event.request.headers.has("origin") && !isFromHere(event) ? refuse(403) : handler(event);
  /** Only our own pages reach the handler, and only for someone signed in. It is handed who that is. */
  const signedIn = <E extends Asked & Pick<RequestEvent, "locals">>(handler: (event: E, viewer: Viewer) => Answer) =>
    fromHere((event: E) => (event.locals.viewer ? handler(event, event.locals.viewer) : refuse(401)));
  return { fromHere, notFromElsewhere, signedIn };
};

export const { fromHere, notFromElsewhere, signedIn } = doors(empty);
/** The same doors for an address whose every answer is about one person. */
export const {
  fromHere: fromHerePrivately,
  notFromElsewhere: notFromElsewherePrivately,
  signedIn: signedInPrivately,
} = doors(emptyPrivately);
