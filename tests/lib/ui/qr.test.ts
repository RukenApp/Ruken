import { expect, test } from "bun:test";
import { qrPath } from "../../../src/lib/ui/qr.ts";

test("the share code matches the matrix decoded independently with OpenCV", () => {
  const path = qrPath("http://localhost:4173/g/test-orbit-hop")!;
  expect(new Bun.CryptoHasher("sha256").update(path).digest("hex")).toBe(
    "27265d9a8810f2f8161932c89a5a68e37313f79c5f2b9b03c33536329fb7a1af",
  );
  expect(qrPath("https://example.org/g/another")).not.toBe(path);
});

test("QR capacity counts UTF-8 bytes and never truncates a link", () => {
  expect(qrPath("é".repeat(67))).toBeTruthy();
  expect(qrPath("é".repeat(67) + "a")).toBeNull();
});
