// The preview bucket, reached with a key that opens this one bucket and nothing else.
//
// Cloudflare takes a key for chosen buckets only at R2's S3 address, never at its own API (which wrangler uses). The S3
// name and password both come from the key itself: its id, and the SHA-256 of its value. So there is one secret to keep.
// https://developers.cloudflare.com/r2/api/tokens/#get-s3-api-credentials-from-an-api-token
import { createHash, createHmac } from "node:crypto";
import { systemClock, type Clock } from "../src/lib/clock.ts";

const API = "https://api.cloudflare.com/client/v4";

const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");
const hmac = (key: string | Uint8Array, data: string) => createHmac("sha256", key).update(data).digest();

/** Percent-encoding as S3 signs it, which is stricter than encodeURIComponent. */
const encoded = (text: string) =>
  encodeURIComponent(text).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());

/** A file's own name: never the bucket itself, and nothing an address would fold into another file's. */
function fileKey(key: string) {
  if (!key || key.split("/").some(part => part === "." || part === "..")) throw new Error("That is no file's name.");
  return key;
}

interface S3Keys {
  id: string;
  secret: string;
}

/** AWS Signature Version 4 for one S3 request. The address must already be percent-encoded. */
export function signS3(
  keys: S3Keys,
  request: { method: string; url: URL; headers?: Record<string, string>; body?: Uint8Array },
  at: Date,
  region = "auto",
): Record<string, string> {
  const time = at.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = time.slice(0, 8);
  const hash = sha256(request.body ?? "");
  const headers = { ...request.headers, "x-amz-content-sha256": hash, "x-amz-date": time };
  const signing = Object.entries({ ...headers, host: request.url.host })
    .map(([name, value]) => [name.toLowerCase(), value.trim()] as const)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  const names = signing.map(([name]) => name).join(";");
  const query = [...request.url.searchParams]
    .map(([name, value]) => `${encoded(name)}=${encoded(value)}`)
    .sort()
    .join("&");
  const lines = signing.map(([name, value]) => `${name}:${value}\n`).join("");
  const canonical = [request.method, request.url.pathname, query, lines, names, hash].join("\n");
  const scope = `${day}/${region}/s3/aws4_request`;
  const key = hmac(hmac(hmac(hmac("AWS4" + keys.secret, day), region), "s3"), "aws4_request");
  const signature = hmac(key, ["AWS4-HMAC-SHA256", time, scope, sha256(canonical)].join("\n")).toString("hex");
  return {
    ...headers,
    Authorization: `AWS4-HMAC-SHA256 Credential=${keys.id}/${scope}, SignedHeaders=${names}, Signature=${signature}`,
  };
}

/** What a page of S3's ListObjectsV2 says. It is asked for with URL encoding, so a key never holds XML. */
function readPage(xml: string) {
  const one = (name: string) => new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml)?.[1];
  if (!xml.includes("<ListBucketResult")) throw new Error("The preview bucket's list could not be read.");
  const more = one("IsTruncated") === "true";
  const next = one("NextContinuationToken");
  if (more && !next) throw new Error("The preview bucket's list stopped early.");
  return {
    keys: [...xml.matchAll(/<Key>([^<]*)<\/Key>/g)].map(([, key]) => decodeURIComponent(key!.replaceAll("+", " "))),
    next: more ? next : undefined,
  };
}

export interface PreviewFiles {
  list(prefix: string): Promise<string[]>;
  put(key: string, bytes: Uint8Array, contentType?: string): Promise<void>;
  /** Deleting a file that is already gone is fine. */
  delete(key: string): Promise<void>;
}

export function previewFiles(
  bucket: string,
  account: string,
  token: string,
  {
    http = fetch,
    clock = systemClock,
    endpoint = `https://${account}.r2.cloudflarestorage.com`,
  }: { http?: typeof fetch; clock?: Clock; endpoint?: string } = {},
): PreviewFiles {
  let keys: Promise<S3Keys> | undefined;

  /** A key made for the account and a key made for a person are each known at their own address. */
  async function findKeys(): Promise<S3Keys> {
    for (const path of [`/accounts/${account}/tokens/verify`, "/user/tokens/verify"]) {
      const res = await http(API + path, { redirect: "error", headers: { Authorization: `Bearer ${token}` } });
      const said = (await res.json().catch(() => null)) as { success?: boolean; result?: { id?: unknown } } | null;
      const id = said?.result?.id;
      if (res.ok && said?.success && typeof id === "string") return { id, secret: sha256(token) };
    }
    throw new Error("Cloudflare does not know the preview key.");
  }

  async function send(
    method: string,
    key: string,
    query: Record<string, string> = {},
    body?: Uint8Array,
    type?: string,
  ) {
    keys ??= findKeys();
    const path = [bucket, ...(key ? key.split("/") : [])].map(encoded).join("/");
    const search = Object.entries(query).map(([name, value]) => `${encoded(name)}=${encoded(value)}`);
    const url = new URL(`${endpoint}/${path}${search.length ? "?" + search.join("&") : ""}`);
    const headers = signS3(
      await keys,
      { method, url, headers: type ? { "content-type": type } : {}, body },
      new Date(clock.epochMs()),
    );
    const res = await http(url, { method, headers, redirect: "error", body: body ? new Uint8Array(body) : undefined });
    if (!res.ok && !(method === "DELETE" && res.status === 404)) {
      const code = /<Code>(\w+)<\/Code>/.exec(await res.text())?.[1] ?? "no reason given";
      throw new Error(`The preview bucket refused ${method}: ${res.status} ${code}`);
    }
    return res;
  }

  return {
    async list(prefix) {
      const all: string[] = [];
      const seen = new Set<string>();
      for (let next: string | undefined; ;) {
        const res = await send("GET", "", {
          "encoding-type": "url",
          "list-type": "2",
          prefix,
          ...(next ? { "continuation-token": next } : {}),
        });
        const page = readPage(await res.text());
        for (const key of page.keys) {
          if (!key.startsWith(prefix)) throw new Error("Unexpected preview bucket key.");
          all.push(key);
        }
        if (!page.next) return all;
        if (seen.has(page.next)) throw new Error("The preview bucket's list goes in circles.");
        seen.add(page.next);
        next = page.next;
      }
    },
    async put(key, bytes, contentType) {
      await (await send("PUT", fileKey(key), {}, bytes, contentType)).body?.cancel();
    },
    async delete(key) {
      await (await send("DELETE", fileKey(key))).body?.cancel();
    },
  };
}
