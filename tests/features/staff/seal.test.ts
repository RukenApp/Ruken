import { createDecipheriv } from "node:crypto";
import { describe, expect, it } from "bun:test";
import { open, seal } from "../../../src/features/staff/seal.ts";

const KEY = new Uint8Array(32).fill(7);
const SECRET = new TextEncoder().encode("12345678901234567890");

/** The same bytes with one bit of the byte at `at` turned over. */
function flipped(bytes: Uint8Array<ArrayBuffer>, at: number) {
  const copy = bytes.slice();
  copy[at]! ^= 1;
  return copy;
}

describe("the code app's seal", () => {
  it("opens what it sealed, for the same account and key", async () => {
    const row = await seal(KEY, "user-1", SECRET);
    expect(await open(KEY, "user-1", row)).toEqual(SECRET);
  });

  it("is AES-256-GCM over the account's id, with the tag at the end", async () => {
    const { sealed, iv } = await seal(KEY, "user-1", SECRET);
    const decipher = createDecipheriv("aes-256-gcm", KEY, iv)
      .setAAD(Buffer.from("user-1"))
      .setAuthTag(sealed.slice(-16));
    expect(Buffer.concat([decipher.update(sealed.slice(0, -16)), decipher.final()])).toEqual(Buffer.from(SECRET));
  });

  it("takes a fresh 12-byte IV for each seal", async () => {
    const first = await seal(KEY, "user-1", SECRET);
    const second = await seal(KEY, "user-1", SECRET);
    expect(first.iv).toHaveLength(12);
    expect(second.iv).not.toEqual(first.iv);
    expect(second.sealed).not.toEqual(first.sealed);
  });

  it("takes its IV from the random bytes it is handed", async () => {
    const row = await seal(KEY, "user-1", SECRET, count => new Uint8Array(count).fill(9));
    expect(row.iv).toEqual(new Uint8Array(12).fill(9));
    expect(await open(KEY, "user-1", row)).toEqual(SECRET);
  });

  it("refuses a sealed secret moved to another account's row", async () => {
    expect(await open(KEY, "user-2", await seal(KEY, "user-1", SECRET))).toBeNull();
  });

  it("refuses another key", async () => {
    expect(await open(new Uint8Array(32).fill(8), "user-1", await seal(KEY, "user-1", SECRET))).toBeNull();
  });

  it("refuses a changed byte in the secret, the tag or the IV", async () => {
    const row = await seal(KEY, "user-1", SECRET);
    expect(await open(KEY, "user-1", { ...row, sealed: flipped(row.sealed, 0) })).toBeNull();
    expect(await open(KEY, "user-1", { ...row, sealed: flipped(row.sealed, row.sealed.length - 1) })).toBeNull();
    expect(await open(KEY, "user-1", { ...row, iv: flipped(row.iv, 0) })).toBeNull();
  });

  it("refuses a malformed row", async () => {
    const { sealed, iv } = await seal(KEY, "user-1", SECRET);
    for (const row of [
      { sealed: new Uint8Array(0), iv },
      { sealed: sealed.slice(0, 15), iv },
      { sealed: sealed.slice(0, -1), iv },
      { sealed, iv: new Uint8Array(0) },
      { sealed, iv: iv.slice(0, 11) },
      { sealed, iv: new Uint8Array([...iv, 0]) },
    ])
      expect(await open(KEY, "user-1", row)).toBeNull();
  });

  it.each([0, 16, 24, 31, 33])("throws for a key of %p bytes, sealing or opening", async length => {
    const row = await seal(KEY, "user-1", SECRET);
    await expect(seal(new Uint8Array(length), "user-1", SECRET)).rejects.toThrow();
    await expect(open(new Uint8Array(length), "user-1", row)).rejects.toThrow();
  });
});
