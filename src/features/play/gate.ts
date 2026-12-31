import { matchesEtag, parseRange } from "../../lib/files/byte-range.ts";
import { servedTypeFor } from "../../lib/files/content-types.ts";
import { isOff } from "../../lib/files/off.ts";
import type { FileStore } from "../../lib/files/store.ts";
import { GAME_FRAME_SANDBOX } from "./frame.ts";
import { checkPass } from "./pass.ts";

export interface GateDeps {
  files: FileStore;
  passSecret: string;
  /** Ruken's own address (`https://…`), the only one allowed to put a game in a frame. */
  siteOrigin: string;
  nowMs: number;
  /** Local and preview only. On this URL.host the game is the first part of the path. */
  pathHost?: string;
}

// The words a person may see, inside the game's frame under Ruken's bar. One line each, saying what to do.
const RUN_OUT = "This game's link has run out. Go back and press Play again.";
const NOT_HERE = "This game opens on Ruken. Go to ruken.io and press Play.";
const TAKEN_DOWN = "This game isn't on Ruken any more.";
const NOT_FOUND = "Not found.";
const UNREADABLE = "We could not read that address.";
const NOT_ALLOWED = "Not allowed.";

/** A game's own name: `g-` and its ten-character public id. */
const GAME_HOST = /^g-([a-z2-7]{10})$/;
/** On the one free address a game is the first folder: `/g-<id>/`, and what follows is the game's own path. */
const GAME_FOLDER = /^\/g-([a-z2-7]{10})\/(.*)$/;
const LOCAL = /^(?:.+\.)?localhost$|^127\.0\.0\.1$/;
/** What a game may ask the browser for. It asks for nothing that reaches a person or their machine. */
const PERMISSIONS =
  "gamepad=(self), fullscreen=(self), autoplay=(self), clipboard-write=(self), web-share=(self), " +
  "camera=(), microphone=(), geolocation=(), payment=(), usb=()";

/** The kit's address, as every maker is told to write it. */
const KIT = "https://ruken.io/kit.js";
/** The storage refuses a longer name (1,024 bytes, with the folder in front). No game's file has one. */
const LONGEST_NAME = 900;

/**
 * What a game's page may do, whatever its own code says. It runs its own scripts, the kit, and what it makes itself (`blob:` and `data:`,
 * which engines read their sounds, pictures and workers through), and reaches the servers its maker listed, which staff saw. The browser
 * refuses every other address, so a game can't bring in code that nobody checked, or send away what a person typed. `sandbox` is the
 * frame's own list again: it holds even when someone opens the address outside the frame.
 */
function policy(connect: readonly string[], siteOrigin: string, script: boolean): string {
  const listed = connect.map(host => ` https://${host} wss://${host}`).join("");
  const kit = siteOrigin === "'none'" || KIT.startsWith(siteOrigin + "/") ? KIT : `${KIT} ${siteOrigin}/kit.js`;
  return [
    `default-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data: ${kit}${listed}`,
    `connect-src 'self' blob: data:${listed}`,
    "frame-src 'self' blob: data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    // For pages. A worker is made from a script, and has no frame to hold.
    ...(script ? [] : [`sandbox ${GAME_FRAME_SANDBOX}`]),
    `frame-ancestors ${siteOrigin}`,
  ].join("; ");
}

/** The headers every answer has. `referrer-policy` keeps a pass in an address from being sent on to a third site. */
function commonHeaders(): Headers {
  return new Headers({
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "x-robots-tag": "noindex",
    // A browser goes by this over https alone.
    "strict-transport-security": "max-age=31536000",
  });
}

/** `br;q=0` is a no. */
const takesBrotli = (request: Request) =>
  /(?:^|,)\s*br\s*(?:;\s*q=(?!0(?:\.0*)?\s*(?:,|$))|,|$)/i.test(request.headers.get("accept-encoding") ?? "");

/** An answer that is not a file: a line of plain text, and nothing a browser could run. */
function plain(status: number, body: string, deps: GateDeps, extra: Record<string, string> = {}): Response {
  const headers = commonHeaders();
  headers.set("content-type", "text/plain; charset=utf-8");
  headers.set("content-security-policy", `default-src 'none'; frame-ancestors ${deps.siteOrigin}`);
  headers.set("cache-control", "no-store");
  for (const [name, value] of Object.entries(extra)) headers.set(name, value);
  return new Response(body, { status, headers });
}

/**
 * Serves one stored file with `headers` (the ones that depend on what kind of file it is). The type comes from the
 * file's name and never from its contents, so a game cannot get a browser to run a file as something it is not.
 * With `copies`, an engine that has a Brotli copy beside it (`game.wasm.br`) goes out as that when it is asked for whole. Nothing
 * else does: the check reads a page and its scripts but no `.br`, so what runs must be what was read.
 */
async function serveFile(
  request: Request,
  deps: GateDeps,
  key: string,
  headers: Headers,
  copies = false,
): Promise<Response> {
  let stored = await deps.files.head(key);
  if (stored === null) return plain(404, NOT_FOUND, deps);

  let type = servedTypeFor(key);
  // A HEAD answers with the file's own size, which Unreal reads before it asks for parts of it.
  copies &&= key.endsWith(".wasm");
  if (copies) headers.set("vary", "accept-encoding");
  if (copies && request.method === "GET" && !request.headers.has("range") && takesBrotli(request)) {
    const copy = await deps.files.head(`${key}.br`);
    if (copy !== null) {
      key += ".br";
      stored = copy;
      type = { ...type, encoding: "br" };
    }
  }
  headers.set("content-type", type.contentType);
  headers.set("etag", stored.etag);
  if (type.encoding === undefined) headers.set("accept-ranges", "bytes");
  else headers.set("content-encoding", type.encoding);

  if (matchesEtag(request.headers.get("if-none-match"), stored.etag)) {
    return new Response(null, { status: 304, headers });
  }

  // A precompressed file goes out whole, as it is: a range of compressed bytes is no use to a browser.
  const range = type.encoding === undefined ? parseRange(request.headers.get("range"), stored.size) : "none";
  if (range === "unsatisfiable") {
    headers.set("content-range", `bytes */${String(stored.size)}`);
    return new Response(null, { status: 416, headers });
  }
  if (range === "none") {
    headers.set("content-length", String(stored.size));
  } else {
    headers.set("content-length", String(range.length));
    headers.set(
      "content-range",
      `bytes ${String(range.offset)}-${String(range.offset + range.length - 1)}/${String(stored.size)}`,
    );
  }
  const status = range === "none" ? 200 : 206;
  if (request.method === "HEAD") {
    // An iframe fires load even for a network error. Let only the app check the entry without reading its bytes.
    if (key.endsWith("/index.html") && deps.siteOrigin !== "'none'") {
      headers.set("access-control-allow-origin", deps.siteOrigin);
    }
    return new Response(null, { status, headers });
  }

  const found = await deps.files.get(key, range === "none" ? undefined : range);
  if (found === null) return plain(404, NOT_FOUND, deps);
  // `encodeBody: "manual"` tells Cloudflare the bytes are already encoded: it must not compress them a second time.
  return new Response(found.body, {
    status,
    headers,
    ...(type.encoding === undefined ? {} : { encodeBody: "manual" as const }),
  });
}

/**
 * A game's file, only under a pass that was made for this game and has not run out. `path` is everything after the
 * game (`<pass>/<file>`), and `folder` is what an address that sends the browser on must put back in front of it:
 * nothing on a game's own name, `/g-<id>` on the one free address.
 */
async function serveGameFile(
  request: Request,
  path: string,
  game: string,
  folder: string,
  deps: GateDeps,
): Promise<Response> {
  // `/<pass>/<path>`: the pass is the first folder, so every file a game asks for by a relative address carries it.
  const slash = path.indexOf("/");
  const given = slash === -1 ? path : path.slice(0, slash);
  const claims = checkPass(given, deps.passSecret, deps.nowMs);
  if (claims === null || claims.game !== game) return plain(403, RUN_OUT, deps);

  if (slash === -1) return plain(308, "", deps, { location: `${folder}/${given}/` });
  const rest = path.slice(slash + 1);
  const name = rest === "" ? "index.html" : normalizePath(rest);
  if (name === null) return plain(400, UNREADABLE, deps);

  const headers = commonHeaders();
  const { contentType } = servedTypeFor(name);
  headers.set(
    "content-security-policy",
    policy(claims.connect, deps.siteOrigin, contentType.startsWith("text/javascript")),
  );
  headers.set("cross-origin-resource-policy", "same-origin");
  headers.set("permissions-policy", PERMISSIONS);
  // The browser keeps a file for exactly as long as its address works, and never past it. It asks again about a page each time, so a
  // game that was taken down doesn't open from what the browser kept.
  const secondsLeft = Math.max(0, Math.floor((claims.expiresAtMs - deps.nowMs) / 1000));
  const isPage = contentType.startsWith("text/html");
  headers.set("cache-control", isPage ? "private, no-cache" : `private, max-age=${String(secondsLeft)}`);
  if (claims.threads) {
    // A browser gives threads only to a page set apart from every other site. This header does that for the game alone, so
    // Ruken's own page, its sign-in and its payments stay as they are. `credentialless` still lets in what the game loads
    // from elsewhere, like Ruken's kit, without cookies. Chrome and Edge know the header (docs: play.md).
    headers.set("document-isolation-policy", "isolate-and-credentialless");
    // Unreal reads parts of its files by their place in them, so nothing on the way may pack them.
    headers.append("cache-control", "no-transform");
  }
  // Both are asked at once, so a game opens as fast as before.
  const [off, answer] = await Promise.all([
    isOff(deps.files, claims.game),
    serveFile(request, deps, `files/${claims.game}/${claims.pull}/${name}`, headers, claims.threads),
  ]);
  if (!off) return answer;
  await answer.body?.cancel();
  return plain(410, TAKEN_DOWN, deps);
}

/** Local and preview URLs put the game in the first folder. */
function handlePathRequest(request: Request, url: URL, deps: GateDeps): Promise<Response> | Response {
  const match = GAME_FOLDER.exec(url.pathname);
  const game = match?.[1];
  if (game === undefined) return plain(404, NOT_FOUND, deps);
  return serveGameFile(request, match?.[2] ?? "", game, `/g-${game}`, deps);
}

export async function handleGameRequest(request: Request, deps: GateDeps): Promise<Response> {
  const url = new URL(request.url);
  if (request.headers.get("service-worker")?.toLowerCase() === "script") return plain(403, RUN_OUT, deps);
  if (request.method !== "GET" && request.method !== "HEAD") {
    return plain(405, NOT_ALLOWED, deps, { allow: "GET, HEAD" });
  }
  // A pass in an address must not travel in the open. Only this computer itself is asked without https.
  if (url.protocol === "http:" && !LOCAL.test(url.hostname)) {
    url.protocol = "https:";
    return plain(308, "", deps, { location: url.href });
  }
  if (url.pathname === "/__ruken/health") return plain(200, "ok", deps);
  if (url.pathname === "/robots.txt") return plain(200, "User-agent: *\nDisallow: /\n", deps);

  // A game opens in its frame on Ruken and nowhere else. Browsers say when a person opens an address as a page of its own.
  if (request.headers.get("sec-fetch-dest") === "document") return plain(403, NOT_HERE, deps);
  if (!deps.passSecret.trim() || deps.siteOrigin === url.origin) return plain(403, RUN_OUT, deps);
  if (deps.pathHost !== undefined && url.host === deps.pathHost) return handlePathRequest(request, url, deps);

  const label = url.hostname.split(".")[0] ?? "";
  const game = GAME_HOST.exec(label)?.[1];
  if (game === undefined) return plain(404, NOT_FOUND, deps);
  return serveGameFile(request, url.pathname.slice(1), game, "", deps);
}

/**
 * Decodes the path inside a game once and refuses anything that could name a file outside it or a different
 * file than it seems to: `..` and `.` segments, empty segments (`//`), backslashes, NUL, and an encoded `/` or
 * `\` (which would otherwise become a separator after decoding). Returns null for a refused path, "" for the
 * game's own folder. A name too long for any file is refused too.
 */
function normalizePath(raw: string): string | null {
  if (/%2f|%5c/i.test(raw)) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (decoded === "") return "";
  if (decoded.includes("\\") || decoded.includes("\0")) return null;
  const segments = decoded.split("/");
  if (segments.some(segment => segment === "" || segment === "." || segment === "..")) return null;
  // A game's files are stored under their composed (NFC) Unicode name, so a name typed with a combining accent
  // still finds its file.
  const name = decoded.normalize("NFC");
  return new TextEncoder().encode(name).length > LONGEST_NAME ? null : name;
}
