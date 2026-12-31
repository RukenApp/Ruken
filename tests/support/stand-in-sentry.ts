// A stand-in for Sentry (spec slice 1, criterion 10: no real Sentry call in CI). The journeys' app is given a Sentry
// address that points here, so the Worker's reports and the browser's land here instead. It keeps every event it is
// sent and answers GET /seen with them, newest last. `node tests/support/stand-in-sentry.ts <port>`.
import { createServer } from "node:http";
import { gunzipSync } from "node:zlib";

const port = Number(process.argv[2]);
if (!Number.isInteger(port)) throw new Error("Give the port to listen on.");

/** One event's payload, as Sentry's envelope carries it. */
type Seen = Record<string, unknown>;
const seen: Seen[] = [];

// The browser sends its reports from the app's own address, so the answers allow any origin.
const ANYONE = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "*",
};

/** The events, and what timed jobs say of themselves, in one envelope: lines of JSON, a header, then each item's header and its payload. */
function eventsIn(body: string): Seen[] {
  const lines = body.split("\n").filter(line => line.trim() !== "");
  const events: Seen[] = [];
  for (let at = 1; at + 1 < lines.length; at += 2) {
    const item = JSON.parse(lines[at] ?? "{}") as { type?: string };
    if (item.type === "event" || item.type === "check_in") events.push(JSON.parse(lines[at + 1] ?? "{}") as Seen);
  }
  return events;
}

createServer((request, response) => {
  if (request.method === "OPTIONS") return void response.writeHead(204, ANYONE).end();
  if (request.method === "GET" && request.url === "/seen") {
    response.writeHead(200, { ...ANYONE, "content-type": "application/json" });
    return void response.end(JSON.stringify(seen));
  }
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    const raw = Buffer.concat(chunks);
    const body =
      request.headers["content-encoding"] === "gzip" ? gunzipSync(raw).toString("utf8") : raw.toString("utf8");
    try {
      seen.push(...eventsIn(body));
    } catch {
      // Not an envelope of events (a session update): nothing to keep.
    }
    response.writeHead(200, { ...ANYONE, "content-type": "application/json" }).end("{}");
  });
}).listen(port, "127.0.0.1");
