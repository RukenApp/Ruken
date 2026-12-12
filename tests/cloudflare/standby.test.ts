// The encoder's stand-in (spec slice 1, Boundaries): the live Worker holds the ClipEncoder namespace and its container,
// so the class stays, and until slice 2 brings the real one every request to it answers 503.
import { describe, expect, it, mock } from "bun:test";

mock.module("cloudflare:workers", () => ({
  DurableObject: class {
    constructor(
      readonly ctx: unknown,
      readonly env: unknown,
    ) {}
  },
}));

// Named through a variable so the type check leaves cloudflare/ to these tests, as V1's worker was.
const STANDBY = "../../cloudflare/encoder/standby.ts";
const { ClipEncoder } = (await import(STANDBY)) as {
  ClipEncoder: new (ctx: unknown, env: unknown) => { fetch(request: Request): Promise<Response> };
};

describe("the standby ClipEncoder", () => {
  it.each(["GET", "POST", "PUT"])("answers 503 to a %s", async (method) => {
    const encoder = new ClipEncoder({} as never, {} as never);
    const answer = await encoder.fetch(new Request("https://encoder.internal/clip", { method }));
    expect(answer.status).toBe(503);
  });
});
