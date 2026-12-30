import { expect, it } from "bun:test";
import { GET as clips, POST as start } from "../../src/routes/api/v1/fan-clips/+server.ts";
import { PUT as send, DELETE as drop } from "../../src/routes/api/v1/fan-clips/[post=id]/+server.ts";
import { PUT as upload } from "../../src/routes/api/v1/fan-clips/[post=id]/file/+server.ts";
import * as streams from "../../src/routes/api/v1/streams/+server.ts";
import * as channel from "../../src/routes/api/v1/streams/[place=place]/+server.ts";
import * as pay from "../../src/routes/api/v1/money/creators/+server.ts";

it("closes every creator key route before reading the request, key or database", async () => {
  for (const handle of [clips, start, upload, send, drop, streams.GET, channel.DELETE, pay.GET]) {
    const response = await handle({ locals: { root: { auth: { production: true } } } } as never);
    expect([response.status, response.headers.get("cache-control"), await response.text()]).toEqual([
      404,
      "private, no-store",
      "",
    ]);
  }
});

it("offers neither channel linking nor a command to change a pool or bank", () => {
  expect(Object.keys(streams)).toEqual(["GET"]);
  expect(Object.keys(channel)).toEqual(["DELETE"]);
  expect(Object.keys(pay)).toEqual(["GET"]);
});
