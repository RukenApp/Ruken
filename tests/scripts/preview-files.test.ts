import { createHash } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import { expect, it } from "bun:test";
import { previewFiles, signS3 } from "../../scripts/preview-files.ts";

const account = "a".repeat(32);
const token = "made-up-key";
const clock = { now: () => Temporal.Instant.from("2027-01-01T12:00:00Z"), epochMs: () => Date.UTC(2027, 0, 1, 12) };

function bucket(answer: (request: Request) => Response | Promise<Response>, known = "accounts") {
  const asked: Request[] = [];
  const http = (async (input: string | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.hostname === "api.cloudflare.com") {
      expect(request.headers.get("authorization")).toBe("Bearer " + token);
      const right = url.pathname.startsWith(`/client/v4/${known}/`);
      return Response.json({ success: right, result: right ? { id: "key-id" } : null }, { status: right ? 200 : 401 });
    }
    asked.push(request);
    return answer(request);
  }) as typeof fetch;
  return { files: previewFiles("ruken-preview-games", account, token, { http, clock }), asked };
}

const page = (keys: string[], next?: string) =>
  new Response(
    `<?xml version="1.0"?><ListBucketResult><IsTruncated>${Boolean(next)}</IsTruncated>` +
      (next ? `<NextContinuationToken>${next}</NextContinuationToken>` : "") +
      keys.map(key => `<Contents><Key>${encodeURIComponent(key)}</Key></Contents>`).join("") +
      "</ListBucketResult>",
  );

// The worked examples in Amazon's guide, "Signature Calculations for the Authorization Header": List Objects and PUT Object.
it("signs as Amazon's own examples do", () => {
  const keys = { id: "AKIAIOSFODNN7EXAMPLE", secret: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" };
  const signed = signS3(
    keys,
    { method: "GET", url: new URL("https://examplebucket.s3.amazonaws.com/?max-keys=2&prefix=J") },
    new Date("2013-05-24T00:00:00Z"),
    "us-east-1",
  );
  expect(signed.Authorization).toEndWith("Signature=34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7");
  const put = signS3(
    keys,
    {
      method: "PUT",
      url: new URL("https://examplebucket.s3.amazonaws.com/test%24file.text"),
      headers: { date: "Fri, 24 May 2013 00:00:00 GMT", "x-amz-storage-class": "REDUCED_REDUNDANCY" },
      body: new TextEncoder().encode("Welcome to Amazon S3."),
    },
    new Date("2013-05-24T00:00:00Z"),
    "us-east-1",
  );
  expect(put.Authorization).toEndWith("Signature=98ad721746da40c64f1a55b78f14c238d841ea1380cd77a1b5971af0ece108bd");
});

it("refuses a name that would reach the bucket itself or another file", async () => {
  const { files, asked } = bucket(() => new Response());
  for (const key of ["", "clips/../photos/a.jpg", "./a"]) {
    await expect(files.put(key, new Uint8Array())).rejects.toThrow("no file's name");
    await expect(files.delete(key)).rejects.toThrow("no file's name");
  }
  expect(asked).toEqual([]);
});

it("deletes a file that is already gone without a fuss", async () => {
  await bucket(() => new Response(null, { status: 404 })).files.delete("photos/one.jpg");
});

it("puts a file in the one bucket with its type, and never sends the key itself there", async () => {
  const { files, asked } = bucket(() => new Response());
  await files.put("clips/a b/one.mp4", new Uint8Array([1, 2, 3]), "video/mp4");
  const [put] = asked;
  expect(put!.method).toBe("PUT");
  expect(put!.url).toBe(`https://${account}.r2.cloudflarestorage.com/ruken-preview-games/clips/a%20b/one.mp4`);
  expect(put!.headers.get("content-type")).toBe("video/mp4");
  expect(new Uint8Array(await put!.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  expect(put!.headers.get("authorization")).toStartWith("AWS4-HMAC-SHA256 Credential=key-id/20270101/auto/s3/");
  const sent = JSON.stringify([...put!.headers]);
  expect(sent).not.toContain(token);
  expect(sent).not.toContain(createHash("sha256").update(token).digest("hex"));
});

it("takes a key made for a person as well as one made for the account", async () => {
  const { files, asked } = bucket(() => new Response(null, { status: 204 }), "user");
  await files.delete("photos/one.jpg");
  expect(asked.map(one => one.method)).toEqual(["DELETE"]);
});

it("lists every page, and stops at the last", async () => {
  const { files, asked } = bucket(request => {
    const query = new URL(request.url).searchParams;
    expect(query.get("prefix")).toBe("pictures/game/");
    return query.get("continuation-token") === "a+/="
      ? page(["pictures/game/b & c.jpg"])
      : page(["pictures/game/a.jpg"], "a+/=");
  });
  expect(await files.list("pictures/game/")).toEqual(["pictures/game/a.jpg", "pictures/game/b & c.jpg"]);
  expect(asked).toHaveLength(2);
});

it("stops at a list it can't trust", async () => {
  for (const answer of [
    () => page(["clips/other.mp4"]),
    () => page(["pictures/game/a.jpg"], "round"),
    () => new Response("<html>"),
    () => new Response("<ListBucketResult><IsTruncated>true</IsTruncated></ListBucketResult>"),
  ])
    await expect(bucket(answer).files.list("pictures/game/")).rejects.toThrow();
});

it("says what the bucket refused, without the key", async () => {
  const { files } = bucket(() => new Response("<Error><Code>AccessDenied</Code></Error>", { status: 403 }));
  await expect(files.put("a", new Uint8Array())).rejects.toThrow("The preview bucket refused PUT: 403 AccessDenied");
});

it("says so when Cloudflare doesn't know the key", async () => {
  const { files, asked } = bucket(() => new Response(), "nobody");
  await expect(files.delete("a")).rejects.toThrow("Cloudflare does not know the preview key.");
  expect(asked).toEqual([]);
});
