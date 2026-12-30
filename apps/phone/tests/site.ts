// A small site for the apps' own tests, standing in for ruken.io, with a second address that stands in for where
// games are. It listens on this computer alone; `adb reverse` lets the phone reach it. Run: node tests/site.ts
import { createServer, type ServerResponse } from "node:http";

// Not just any number: a browser opens no page on a port kept for something else, and an iPhone counts 4190 as one.
const SITE = 4180,
  GAMES = 4181;

const page = (response: ServerResponse, body: string, status = 200) => {
  // A web view asks again by itself when a connection it used before drops, so none is used twice: each drop is one a person sees.
  response.writeHead(status, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    connection: "close",
  });
  response.end(
    `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>test</title><script>if (window.rukenApp?.behindClock) document.querySelector("meta[name=viewport]").content += ", viewport-fit=cover"</script><style>body{margin:0;padding-top:var(--window-top,env(safe-area-inset-top));background:#112f2c;color:#fff}button{width:100vw;height:80vh}</style>${body}`,
  );
};

/** The addresses that answer by now. Until a test asks for that, each drops the connection every time it's asked for: counting
 * the times doesn't work, as a web view that opened a connection ahead of the page asks again by itself. */
const answering = new Set<string>();

createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${SITE}`);
  // The iPhone's tests can't ask the page, so they read here what it asked for.
  console.log(decodeURIComponent(url.pathname + url.search));
  switch (url.pathname) {
    case "/missing":
      return page(response, "<h1>Not found</h1>", 404);
    case "/drops":
      if (!answering.has(url.search)) return request.socket.destroy();
      return page(response, "<h1>Here at last</h1>");
    case "/answer":
      answering.add(url.search);
      return page(response, "It will");
    case "/play":
      return page(
        response,
        `<h1>Play</h1><script>addEventListener("message", e => { document.title = e.data; fetch("/saw?" + e.data) }); addEventListener("pageshow", () => fetch("/saw?play is shown"))</script>
        <iframe src="http://127.0.0.1:${GAMES}/game" sandbox="allow-scripts allow-same-origin allow-pointer-lock"></iframe>`,
      );
    case "/full":
      return page(
        response,
        `<button onclick="document.documentElement.requestFullscreen().then(() => { document.title = 'full' }, e => { document.title = 'refused ' + e })">Full screen</button>
        <script>addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) document.title = "left" })</script>`,
      );
    case "/windows":
      // As the Share panel opens Instagram: a window first, its address a moment later (src/features/feed/ways.ts).
      return page(
        response,
        `<button onclick="const w = open('about:blank', '_blank'); if (w) w.opener = null; setTimeout(() => { w ? w.location.replace('https://example.com/') : document.title = 'no window' }, 200)">Share</button>`,
      );
    case "/beside":
      return page(response, '<a href="/terms" target="_blank" rel="noopener"><button>Terms</button></a>');
    case "/sheet":
      // As Ruken's sheets do: one closes when asked, and the cookie one hears the question and stays.
      return page(
        response,
        `<h1>Sheet</h1><dialog>Hello</dialog><script>const sheet = document.querySelector("dialog"); sheet.showModal();
        if (location.search === "?stays") sheet.oncancel = event => { event.preventDefault(); document.title = "asked"; };
        // As a card with words typed in it does: "Leave without saving?", and asked again, back to the words.
        if (location.search === "?typed") sheet.oncancel = event => { event.preventDefault(); sheet.dataset.state = sheet.dataset.state === "asking" ? "typing" : "asking"; }</script>`,
      );
    case "/back":
      return page(response, "<h1>Back</h1><script>setTimeout(() => history.back(), 500)</script>");
    case "/ready":
      return page(response, "ready");
    default:
      return page(
        response,
        `<h1>${url.pathname}</h1><script>fetch("/saw?app: " + [window.rukenApp?.kind, window.rukenApp?.system]).then(() => fetch("/saw?behind the clock: " + (parseFloat(getComputedStyle(document.body).paddingTop) > 0)))</script>`,
      );
  }
}).listen(SITE, "127.0.0.1");

createServer((_, response) =>
  page(
    response,
    `<script>
  const native = ["Capacitor", "androidBridge", "rukenApp"].filter(name => name in window);
  parent.postMessage("game has: " + (native.join() || "nothing"), "*");
  // A game that tries to leave its frame for another app gets nowhere, where a page of Ruken's own would write an email.
  location.href = "mailto:someone@example.com";
</script>`,
  ),
).listen(GAMES, "127.0.0.1");
