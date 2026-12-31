import { beforeEach, describe, expect, it } from "bun:test";
import { handleGameRequest } from "../../../src/features/play/gate.ts";
import { makePass, type PassClaims } from "../../../src/features/play/pass.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";

const SECRET = "test-play-pass-secret";
const SITE = "https://ruken.test";
const EXPIRES_AT = 1_800_000_000_000;
/** One hour before the pass runs out, unless a test says otherwise. */
const NOW = EXPIRES_AT - 3_600_000;

const claims: PassClaims = {
  id: "AAAAAAAAAAAAAAAAAAAAAA",
  game: "aaaaaaaaaa",
  pull: "p1",
  connect: ["api.example.com"],
  expiresAtMs: EXPIRES_AT,
};
const pass = makePass(claims, SECRET);

const RAN_OUT = "This game's link has run out. Go back and press Play again.";
const KIT = "https://ruken.io/kit.js";
/** What a page of a game may do, with the servers its maker listed. */
const policy = (servers = "") =>
  `default-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data: ${KIT} ${SITE}/kit.js${servers}; ` +
  `connect-src 'self' blob: data:${servers}; frame-src 'self' blob: data:; object-src 'none'; base-uri 'self'; ` +
  `form-action 'none'; sandbox allow-scripts allow-same-origin allow-pointer-lock; frame-ancestors ${SITE}`;
const PAGE = "<html>page</html>";
const MAIN = "console.log(1);";
const CLIP_KEY = "clips/aaaaaaaaaa/upright-0123456789abcdef.mp4";
const MOV_CLIP_KEY = "clips/aaaaaaaaaa/wide-0123456789abcdef.mov";
const PHOTO_KEY = "photos/0123456789abcdef.png";
// The first bytes of a PNG: the gate takes the type from the key's name and never looks inside.
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

let files: MemoryFileStore;

beforeEach(async () => {
  files = new MemoryFileStore();
  const put = (key: string, content: string | Uint8Array) =>
    files.put(key, typeof content === "string" ? new TextEncoder().encode(content) : content);
  await put("files/aaaaaaaaaa/p1/index.html", PAGE);
  await put("files/aaaaaaaaaa/p1/main.js", MAIN);
  await put("files/aaaaaaaaaa/p1/img/dot.png", new Uint8Array([1, 2, 3]));
  await put("files/aaaaaaaaaa/p1/data/level.bin", new Uint8Array([9, 9]));
  await put("files/aaaaaaaaaa/p1/LICENSE", "no extension");
  await put("files/aaaaaaaaaa/p1/big.js.br", new Uint8Array([1, 2, 3, 4]));
  await put(CLIP_KEY, new Uint8Array([0, 0, 0, 32, 0x66, 0x74, 0x79, 0x70]));
  await put(MOV_CLIP_KEY, new Uint8Array([0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74, 0x20, 0x20]));
  await put(PHOTO_KEY, PNG_BYTES);
  files.reads.length = 0;
});

/** One request to the gate. The host is a game's own name unless a test says otherwise. */
function get(
  path: string,
  options: {
    host?: string;
    scheme?: string;
    nowMs?: number;
    method?: string;
    headers?: Record<string, string>;
    pathHost?: string;
  } = {},
): Promise<Response> {
  const request = new Request(`${options.scheme ?? "https"}://${options.host ?? "g-aaaaaaaaaa.games.test"}${path}`, {
    method: options.method ?? "GET",
    headers: options.headers ?? {},
  });
  return handleGameRequest(request, {
    files,
    passSecret: SECRET,
    siteOrigin: SITE,
    nowMs: options.nowMs ?? NOW,
    ...(options.pathHost === undefined ? {} : { pathHost: options.pathHost }),
  });
}

describe("a game's files", () => {
  it("serves the game's page under a good pass", async () => {
    const response = await get(`/${pass}/`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(PAGE);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors https://ruken.test");
    expect(response.headers.get("permissions-policy")).toContain("web-share=(self)");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(response.headers.get("cross-origin-resource-policy")).toBe("same-origin");
  });

  it("serves a file by its path, and index.html by name", async () => {
    expect(await (await get(`/${pass}/main.js`)).text()).toBe(MAIN);
    expect(await (await get(`/${pass}/index.html`)).text()).toBe(PAGE);
    const dot = await get(`/${pass}/img/dot.png`);
    expect(dot.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await dot.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    // Only the path counts, not a query.
    expect((await get(`/${pass}/main.js?v=2`)).status).toBe(200);
  });

  it("sends /<pass> on to /<pass>/", async () => {
    const response = await get(`/${pass}`);
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(`/${pass}/`);
  });

  // Design 8: someone who has not paid has no pass, so nothing loads.
  it("loads nothing without a pass", async () => {
    for (const path of ["/", "/index.html", "/main.js", "/files/aaaaaaaaaa/p1/index.html", "/v1.x.y/index.html"]) {
      expect((await get(path)).status).toBe(403);
    }
    expect(files.reads).toEqual([]);
  });

  // The pass says which servers the game may reach; the browser enforces it.
  it("lets the game reach its own files and the servers in its pass, and nothing else", async () => {
    expect((await get(`/${pass}/`)).headers.get("content-security-policy")).toBe(
      policy(" https://api.example.com wss://api.example.com"),
    );
    // A script has no frame of its own to hold.
    expect((await get(`/${pass}/main.js`)).headers.get("content-security-policy")).toBe(
      policy(" https://api.example.com wss://api.example.com").replace(/sandbox [^;]*; /, ""),
    );
    const none = makePass({ ...claims, connect: [] }, SECRET);
    expect((await get(`/${none}/`)).headers.get("content-security-policy")).toBe(policy());
  });

  it("opens in its frame on Ruken, and not as a page of its own", async () => {
    for (const path of ["", "index.html", "main.js"]) {
      const response = await get(`/${pass}/${path}`, { headers: { "sec-fetch-dest": "document" } });
      expect(response.status).toBe(403);
      expect(await response.text()).toBe("This game opens on Ruken. Go to ruken.io and press Play.");
    }
    expect(files.reads).toEqual([]);
    expect((await get(`/${pass}/`, { headers: { "sec-fetch-dest": "iframe" } })).status).toBe(200);
  });

  it("stops at once for a game that staff took down, even for a file the browser has, and comes back with it", async () => {
    const etag = (await get(`/${pass}/`)).headers.get("etag")!;
    await files.put("off/aaaaaaaaaa", new Uint8Array([1]));
    for (const [path, options] of [
      ["", {}],
      ["", { headers: { "if-none-match": etag } }],
      ["", { method: "HEAD" }],
      ["main.js", { headers: { range: "bytes=0-1" } }],
    ] as const) {
      const response = await get(`/${pass}/${path}`, options);
      expect(response.status).toBe(410);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.text()).toBe("This game isn't on Ruken any more.");
    }
    await files.delete("off/aaaaaaaaaa");
    expect((await get(`/${pass}/`)).status).toBe(200);
  });

  it("asks again about a page each time, so a kept one can't open a game that was taken down", async () => {
    expect((await get(`/${pass}/`)).headers.get("cache-control")).toBe("private, no-cache");
  });

  it("refuses a name too long for any file", async () => {
    expect((await get(`/${pass}/${"a".repeat(901)}`)).status).toBe(400);
    expect((await get(`/${pass}/${"a".repeat(900)}`)).status).toBe(404);
  });

  it("keeps a file in the browser only as long as its pass works", async () => {
    expect((await get(`/${pass}/main.js`)).headers.get("cache-control")).toBe("private, max-age=3600");
    const early = await get(`/${pass}/main.js`, { nowMs: EXPIRES_AT - 86_400_000 });
    expect(early.headers.get("cache-control")).toBe("private, max-age=86400");
  });

  // A service worker could go on serving the game after its pass ran out.
  it("refuses to hand out a service worker", async () => {
    const response = await get(`/${pass}/main.js`, { headers: { "service-worker": "script" } });
    expect(response.status).toBe(403);
    expect(files.reads).toEqual([]);
  });

  it("refuses a pass made for another game", async () => {
    const other = makePass({ ...claims, game: "bbbbbbbbbb" }, SECRET);
    const response = await get(`/${other}/index.html`);
    expect(response.status).toBe(403);
    expect(files.reads).toEqual([]);
  });

  it("refuses a pass made with another secret, or changed", async () => {
    const forged = makePass(claims, "not-the-secret");
    expect((await get(`/${forged}/index.html`)).status).toBe(403);
    expect((await get(`/${pass}x/index.html`)).status).toBe(403);
    expect(files.reads).toEqual([]);
  });

  it("refuses a pass that has run out, in words a person can act on", async () => {
    const response = await get(`/${pass}/main.js`, { nowMs: EXPIRES_AT });
    expect(response.status).toBe(403);
    expect(await response.text()).toBe(RAN_OUT);
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-security-policy")).toBe(
      "default-src 'none'; frame-ancestors https://ruken.test",
    );
    expect(files.reads).toEqual([]);
  });

  // A browser's address parser folds `..` and `%2e%2e` away before a request is sent, and so does
  // `new Request` here, so those two reach the gate as a different path and fail the pass; the other three still
  // reach it as they are. Whichever way, nothing is served and the bucket is never asked.
  it.each(["../p2/index.html", "..%2fp2/index.html", "a//b", "a%5cb", "%2e%2e/%2e%2e/clips/x"])(
    "refuses the path %j and never asks the bucket",
    async rest => {
      const response = await get(`/${pass}/${rest}`);
      expect([400, 403, 404]).toContain(response.status);
      expect(files.reads).toEqual([]);
    },
  );

  it("says it could not read an address with an encoded slash or backslash", async () => {
    for (const rest of ["a%2fb", "a%5cb", "a//b"]) {
      const response = await get(`/${pass}/${rest}`);
      expect(response.status).toBe(400);
      expect(await response.text()).toBe("We could not read that address.");
    }
  });

  it("says a file is not found when it is not there", async () => {
    const response = await get(`/${pass}/missing.js`);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not found.");
  });

  it("serves a file it does not know as plain bytes", async () => {
    for (const path of ["data/level.bin", "LICENSE"]) {
      const response = await get(`/${pass}/${path}`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("application/octet-stream");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    }
  });

  it("answers a byte range", async () => {
    const response = await get(`/${pass}/main.js`, { headers: { range: "bytes=1-2" } });
    expect(response.status).toBe(206);
    expect(response.headers.get("content-range")).toBe(`bytes 1-2/${String(MAIN.length)}`);
    expect(response.headers.get("accept-ranges")).toBe("bytes");
    expect(await response.text()).toBe("on");
  });

  it("answers 416 to a range past the end", async () => {
    const response = await get(`/${pass}/main.js`, { headers: { range: "bytes=999-" } });
    expect(response.status).toBe(416);
    expect(response.headers.get("content-range")).toBe(`bytes */${String(MAIN.length)}`);
  });

  it("answers 304 to a matching etag", async () => {
    const first = await get(`/${pass}/main.js`);
    const etag = first.headers.get("etag") ?? "";
    expect(etag).not.toBe("");
    const again = await get(`/${pass}/main.js`, { headers: { "if-none-match": etag } });
    expect(again.status).toBe(304);
    expect(await again.text()).toBe("");
  });

  it("sends a precompressed file as it is, and never as a range", async () => {
    const response = await get(`/${pass}/big.js.br`, { headers: { range: "bytes=1-2" } });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-encoding")).toBe("br");
    expect(response.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(response.headers.get("accept-ranges")).toBeNull();
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4]));
  });

  it("lets only the app check the entry status without sharing game contents", async () => {
    const header = "access-control-allow-origin";
    expect((await get(`/${pass}/`, { method: "HEAD" })).headers.get(header)).toBe(SITE);
    expect((await get(`/${pass}/main.js`, { method: "HEAD" })).headers.get(header)).toBeNull();
    expect((await get(`/${pass}/`)).headers.get(header)).toBeNull();
  });

  it("answers HEAD with the headers and no body, without reading the file", async () => {
    const response = await get(`/${pass}/main.js`, { method: "HEAD" });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-length")).toBe(String(MAIN.length));
    expect(await response.text()).toBe("");
    expect(files.reads).toEqual(["off/aaaaaaaaaa", "files/aaaaaaaaaa/p1/main.js"]);
  });
});

describe("a game that runs on threads", () => {
  const threads = makePass({ ...claims, threads: true }, SECRET);
  const ISOLATION = "document-isolation-policy";
  const brotli = { "accept-encoding": "gzip, br" };
  const engine = "Moss/Binaries/Wasm/Moss.wasm";
  beforeEach(async () => {
    await files.put(`files/aaaaaaaaaa/p1/${engine}`, new Uint8Array([1, 2, 3, 4, 5, 6]));
    await files.put(`files/aaaaaaaaaa/p1/${engine}.br`, new Uint8Array([7, 8]));
  });

  it("is set apart from other sites, and no other game is", async () => {
    for (const path of ["", "main.js"]) {
      expect((await get(`/${threads}/${path}`)).headers.get(ISOLATION)).toBe("isolate-and-credentialless");
      const other = (await get(`/${pass}/${path}`)).headers;
      expect(other.get(ISOLATION)).toBeNull();
      expect(other.get("cache-control")).toBe(path ? "private, max-age=3600" : "private, no-cache");
    }
  });

  it("sends the small copy of a file that is asked for whole", async () => {
    const response = await get(`/${threads}/${engine}`, { headers: brotli });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-encoding")).toBe("br");
    expect(response.headers.get("content-type")).toBe("application/wasm");
    expect(response.headers.get("content-length")).toBe("2");
    expect(response.headers.get("vary")).toBe("accept-encoding");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([7, 8]));
  });

  // Unreal reads its files by their place in them, so a part of the small copy would be wrong bytes.
  it("answers a range and a HEAD from the file itself, and lets nothing on the way pack it", async () => {
    const range = await get(`/${threads}/${engine}`, { headers: { ...brotli, range: "bytes=1-2" } });
    expect(range.status).toBe(206);
    expect(range.headers.get("content-encoding")).toBeNull();
    expect(new Uint8Array(await range.arrayBuffer())).toEqual(new Uint8Array([2, 3]));
    expect(range.headers.get("cache-control")).toBe("private, max-age=3600, no-transform");
    const head = await get(`/${threads}/${engine}`, { method: "HEAD", headers: brotli });
    expect(head.headers.get("content-length")).toBe("6");
  });

  it("sends the file itself when there is no small copy, or the browser can't read one", async () => {
    expect(await (await get(`/${threads}/main.js`, { headers: brotli })).text()).toBe(MAIN);
    const plain = await get(`/${threads}/${engine}`);
    expect(plain.headers.get("content-encoding")).toBeNull();
    expect(plain.headers.get("vary")).toBe("accept-encoding");
    for (const [says, sent] of [
      ["br;q=0", null],
      ["gzip, br;q=0.0", null],
      ["br;q=0.5, gzip", "br"],
      ["gzip,br", "br"],
    ] as const)
      expect(
        (await get(`/${threads}/${engine}`, { headers: { "accept-encoding": says } })).headers.get("content-encoding"),
        says,
      ).toBe(sent);
    expect(plain.headers.get("content-length")).toBe("6");
    // Another game's files go out as they always did.
    expect((await get(`/${pass}/${engine}`, { headers: brotli })).headers.get("content-encoding")).toBeNull();
  });
});

// The check reads no `.br`, so one beside a page or a script must never go out in its place.
it("sends a page and its scripts as they were checked, whatever lies beside them", async () => {
  const threads = makePass({ ...claims, threads: true }, SECRET);
  for (const name of ["index.html", "main.js"]) {
    await files.put(`files/aaaaaaaaaa/p1/${name}.br`, new Uint8Array([9]));
    const response = await get(`/${threads}/${name}`, { headers: { "accept-encoding": "br" } });
    expect(response.headers.get("content-encoding")).toBeNull();
    expect(files.reads.every(key => !key.endsWith(".br"))).toBe(true);
    files.reads.length = 0;
  }
});

describe("the gate as a whole", () => {
  it("answers its health check on any name, and says nothing is indexed", async () => {
    const health = await get("/__ruken/health", { host: "media.games.test" });
    expect(health.status).toBe(200);
    expect(await health.text()).toBe("ok");
    expect(health.headers.get("cache-control")).toBe("no-store");
    const robots = await get("/robots.txt");
    expect(await robots.text()).toBe("User-agent: *\nDisallow: /\n");
  });

  it("never sets a cookie and never reads one", async () => {
    const paths = [`/${pass}/`, `/${pass}/main.js`, `/${pass}/missing.js`, `/${pass}/a%2fb`, "/", "/robots.txt"];
    for (const path of paths) {
      const plain = await get(path);
      const withCookie = await get(path, { headers: { cookie: `session=abc; ${pass}=1` } });
      expect(plain.headers.get("set-cookie")).toBeNull();
      expect(withCookie.headers.get("set-cookie")).toBeNull();
      expect(withCookie.status).toBe(plain.status);
      expect(await withCookie.text()).toBe(await plain.text());
    }
  });

  it("sends an address without https on to the one with it, and tells browsers to go there", async () => {
    const response = await get(`/${pass}/main.js?v=2`, { scheme: "http" });
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(`https://g-aaaaaaaaaa.games.test/${pass}/main.js?v=2`);
    expect(files.reads).toEqual([]);
    expect((await get(`/${pass}/`)).headers.get("strict-transport-security")).toBe("max-age=31536000");
    // This computer itself has no https.
    const local = { scheme: "http", host: "localhost:4178", pathHost: "localhost:4178" };
    expect((await get(`/g-aaaaaaaaaa/${pass}/`, local)).status).toBe(200);
  });

  it("refuses a POST", async () => {
    const response = await get(`/${pass}/main.js`, { method: "POST" });
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, HEAD");
    expect(files.reads).toEqual([]);
  });

  it("is not found on any other name", async () => {
    for (const host of ["www.games.test", "games.test", "g-short.games.test"]) {
      expect((await get(`/${pass}/index.html`, { host })).status).toBe(404);
    }
    expect(files.reads).toEqual([]);
  });
});

// Until the games' domain exists every game shares one free address, and the game is the first part of the path:
// `/g-<id>/<pass>/<path>`. Everything below runs on that one host, "games.test".
describe("on the one free address", () => {
  const FREE = "games.test";
  const here = (path: string, options: Parameters<typeof get>[1] = {}) =>
    get(path, { host: FREE, pathHost: FREE, ...options });
  // A pass made for another game, whose files are in the bucket too: a climb that got through would find one.
  const other = makePass({ ...claims, game: "bbbbbbbbbb" }, SECRET);
  const otherPass = makePass({ ...claims, pull: "p9" }, SECRET);

  beforeEach(async () => {
    await files.put("files/bbbbbbbbbb/p1/index.html", new TextEncoder().encode("<html>other</html>"));
    files.reads.length = 0;
  });

  it("serves a game's page and its files from the game's folder", async () => {
    const page = await here(`/g-aaaaaaaaaa/${pass}/`);
    expect(page.status).toBe(200);
    expect(await page.text()).toBe(PAGE);
    expect(await (await here(`/g-aaaaaaaaaa/${pass}/main.js`)).text()).toBe(MAIN);
  });

  it("sends /g-<id>/<pass> on to /g-<id>/<pass>/", async () => {
    const response = await here(`/g-aaaaaaaaaa/${pass}`);
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(`/g-aaaaaaaaaa/${pass}/`);
  });

  // A pass made for one game, used under another game's folder.
  it("refuses a pass made for another game", async () => {
    expect((await here(`/g-bbbbbbbbbb/${pass}/`)).status).toBe(403);
    expect((await here(`/g-aaaaaaaaaa/${other}/`)).status).toBe(403);
    expect(await (await here(`/g-bbbbbbbbbb/${pass}/`)).text()).toBe(RAN_OUT);
    expect(files.reads).not.toContain("files/bbbbbbbbbb/p1/index.html");
    // A pass for the same game but a pull that holds no such file is only a missing file, never another game's.
    expect((await here(`/g-aaaaaaaaaa/${otherPass}/index.html`)).status).toBe(404);
  });

  // A path that climbs out of the game's folder into another's.
  it("refuses a path that climbs into another game's folder", async () => {
    const encoded = await here(`/g-aaaaaaaaaa/${pass}/..%2f..%2fbbbbbbbbbb/p1/index.html`);
    expect(encoded.status).toBe(400);
    expect(files.reads).toEqual([]);
    // The address folds the dots before the gate sees it, so it arrives as a request for the other game, with no pass.
    expect((await here(`/g-aaaaaaaaaa/${pass}/../../g-bbbbbbbbbb/p1/index.html`)).status).toBe(403);
    expect(files.reads).toEqual([]);
  });

  it("loads nothing without a pass", async () => {
    expect((await here("/g-aaaaaaaaaa/")).status).toBe(403);
    expect((await here("/g-aaaaaaaaaa/index.html")).status).toBe(403);
    expect(files.reads).toEqual([]);
  });

  it("leaves public media with the app Worker", async () => {
    for (const key of [CLIP_KEY, MOV_CLIP_KEY, PHOTO_KEY]) {
      expect((await here(`/media/${key}`)).status).toBe(404);
      expect((await get(`/${key}`, { host: "media.games.test" })).status).toBe(404);
    }
    expect(files.reads).toEqual([]);
    expect((await here("/media/files/aaaaaaaaaa/p1/index.html")).status).toBe(404);
  });

  it("refuses to hand out a service worker", async () => {
    const response = await here(`/g-aaaaaaaaaa/${pass}/main.js`, { headers: { "service-worker": "script" } });
    expect(response.status).toBe(403);
  });

  it("is not found at the top or on a folder that is not a game", async () => {
    expect((await here("/")).status).toBe(404);
    expect((await here("/x/y")).status).toBe(404);
  });

  it("answers the health check and robots.txt as on any name", async () => {
    expect((await here("/__ruken/health")).status).toBe(200);
    expect((await here("/robots.txt")).status).toBe(200);
  });

  it("keeps the name's first label for every other host", async () => {
    const response = await get(`/${pass}/`, { host: "g-aaaaaaaaaa.games.example", pathHost: FREE });
    expect(response.status).toBe(200);
  });

  // A request that looks like the free address's, on any other name.
  it("answers no path as a game on any other host", async () => {
    expect((await get(`/g-aaaaaaaaaa/${pass}/`, { host: "other.test", pathHost: FREE })).status).toBe(404);
    expect((await get(`/g-aaaaaaaaaa/${pass}/`, { host: FREE })).status).toBe(404);
  });

  it("gives the same headers as on a game's own name", async () => {
    const own = await get(`/${pass}/`);
    const shared = await here(`/g-aaaaaaaaaa/${pass}/`);
    for (const name of ["content-security-policy", "cross-origin-resource-policy", "cache-control"]) {
      expect(shared.headers.get(name)).toBe(own.headers.get(name));
    }
  });
});
