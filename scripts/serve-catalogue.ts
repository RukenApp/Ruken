// Serves the built catalogue (storybook-static/) for the catalogue test, with nothing else in the way.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const root = join(process.cwd(), "storybook-static");
const port = Number(process.env.PORT ?? 6007);
const types: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".mp4": "video/mp4",
};

createServer(async (request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname)).replace(
    /^(\.\.[/\\])+/,
    "",
  );
  const file = join(root, path.endsWith("/") ? `${path}index.html` : path);
  try {
    const body = await readFile(file);
    const type = types[extname(file)] ?? "application/octet-stream";
    // WebKit plays a video only from a server that answers byte ranges (206), as R2 and the Worker do in the product.
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? "");
    if (range) {
      const start = range[1] === "" ? Math.max(0, body.length - Number(range[2])) : Number(range[1]);
      const end = range[1] !== "" && range[2] !== "" ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
      if (start > end || start >= body.length) {
        response.writeHead(416, { "content-range": `bytes */${body.length}` }).end();
        return;
      }
      response.writeHead(206, {
        "content-type": type,
        "accept-ranges": "bytes",
        "content-range": `bytes ${start}-${end}/${body.length}`,
        "content-length": end - start + 1,
      });
      response.end(body.subarray(start, end + 1));
      return;
    }
    // The names in assets/ carry a hash of what is in them, so a page opened again may keep them, as in the product.
    const keep = path.startsWith("/assets/") ? { "cache-control": "public, max-age=31536000, immutable" } : {};
    response.writeHead(200, { "content-type": type, "accept-ranges": "bytes", "content-length": body.length, ...keep });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, () => console.log(`catalogue on http://localhost:${port}`));
