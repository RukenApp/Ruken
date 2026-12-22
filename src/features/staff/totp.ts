import { timingSafeEqual } from "node:crypto";

// The staff code app: RFC 6238 with SHA-1, six digits and 30-second steps, which every authenticator app expects.

const STEP_MS = 30_000;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** RFC 4648 Base32 with no padding, as code apps take it. */
export function toBase32(bytes: Uint8Array): string {
  let text = "";
  let held = 0;
  let bits = 0;
  for (const byte of bytes) {
    held = (held << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      text += ALPHABET[(held >> bits) & 31];
    }
    held &= (1 << bits) - 1;
  }
  return bits ? text + ALPHABET[(held << (5 - bits)) & 31] : text;
}

/** The bytes behind `toBase32`'s own output, or null for any other text. */
export function fromBase32(text: string): Uint8Array<ArrayBuffer> | null {
  const bytes = new Uint8Array(Math.floor((text.length * 5) / 8));
  let held = 0;
  let bits = 0;
  let at = 0;
  for (const letter of text) {
    const value = ALPHABET.indexOf(letter);
    if (value < 0) return null;
    held = (held << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes[at++] = held >> bits;
      held &= (1 << bits) - 1;
    }
  }
  // A length Base32 never makes, or stray bits at the end, would not come back as the same text.
  return toBase32(bytes) === text ? bytes : null;
}

/** The six numbers a code app shows at this time. */
export async function codeAt(secret: Uint8Array<ArrayBuffer>, epochMs: number): Promise<string> {
  const counter = new DataView(new ArrayBuffer(8));
  counter.setBigUint64(0, BigInt(Math.floor(epochMs / STEP_MS)));
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const mac = new DataView(await crypto.subtle.sign("HMAC", key, counter));
  const number = mac.getUint32(mac.getUint8(19) & 15) & 0x7fffffff;
  return String(number % 1_000_000).padStart(6, "0");
}

/**
 * The step the typed numbers belong to, from the current one and one either side, or null when they are wrong, malformed
 * or from a step no later than `lastStep`. The store must still claim the step in one UPDATE: two requests can both get here.
 */
export async function matches(
  secret: Uint8Array<ArrayBuffer>,
  typed: string,
  epochMs: number,
  lastStep: number | null,
): Promise<number | null> {
  if (!/^[0-9]{6}$/.test(typed)) return null;
  const given = Buffer.from(typed);
  let matched: number | null = null;
  // Every step is compared, so the time taken does not say which one matched. When two steps share a code the later one
  // is claimed, so the same numbers cannot be used a second time.
  for (const at of [epochMs - STEP_MS, epochMs, epochMs + STEP_MS])
    if (timingSafeEqual(given, Buffer.from(await codeAt(secret, at)))) matched = Math.floor(at / STEP_MS);
  return matched !== null && (lastStep === null || matched > lastStep) ? matched : null;
}
