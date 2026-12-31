import { expect, it } from "bun:test";
import { createGunzip, gzipSync } from "node:zlib";
import { unpacked } from "../../../src/lib/files/unpack.ts";

const stream = (bytes: Uint8Array) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });

it("gives as much as is asked for, and not all that a small file unpacks into", async () => {
  const unpacker = createGunzip();
  let made = 0;
  const push = unpacker.push.bind(unpacker);
  unpacker.push = (chunk, encoding) => ((made += chunk?.length ?? 0), push(chunk, encoding));
  const reader = unpacked(stream(gzipSync(new Uint8Array(100_000_000))), unpacker, () => new Error("bad")).getReader();
  expect((await reader.read()).value?.length).toBeGreaterThan(0);
  await new Promise(resolve => setTimeout(resolve, 100));
  expect(made).toBeLessThan(1_000_000);
  await reader.cancel();
});

it("blames the file for bytes that can't be unpacked, and keeps the reason of a stream that stopped", async () => {
  const read = (from: ReadableStream<Uint8Array>) =>
    new Response(unpacked(from, createGunzip(), () => new Error("bad file"))).arrayBuffer();
  await expect(read(stream(new Uint8Array([1, 2, 3])))).rejects.toThrow("bad file");
  await expect(read(stream(gzipSync("hello").subarray(0, 12)))).rejects.toThrow("bad file");
  const lost = new ReadableStream<Uint8Array>({ pull: controller => controller.error(new Error("lost")) });
  await expect(read(lost)).rejects.toThrow("lost");
});
