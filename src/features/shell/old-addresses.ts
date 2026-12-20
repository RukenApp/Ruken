const moved = new Map([
  ["/followed", "/feed/followed"],
  ["/your-turn", "/feed/your-turn"],
  ["/me/computers", "/settings/devices"],
  ["/me/name", "/settings/name"],
  ["/me/password", "/settings/password"],
  ["/me/delete", "/settings/delete"],
  ["/settings/feed/parent", "/settings/feed"],
  ["/settings/video", "/settings"],
  ["/goodbye", "/"],
  ["/healthz", "/health"],
]);

export function oldAddress(url: URL, method: string) {
  if (method !== "GET" && method !== "HEAD") return;
  const target = moved.get(url.pathname);
  if (target) return target + url.search;
  // V1 had separate confirmation pages. Today both actions live in the editor.
  const play = /^\/g\/([^/]+)\/play$/.exec(url.pathname);
  const editor = /^\/make\/([^/]+)\/(?:take-off|throw-away)$/.exec(url.pathname);
  const game = play?.[1] ?? editor?.[1];
  if (!game || game.length < 3 || game.length > 40 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(game)) return;
  return (play ? "/play/" : "/make/") + game + url.search;
}
