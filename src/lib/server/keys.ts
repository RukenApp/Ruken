// Keys made from the auth secret, or from what it was before it was first changed (`lasting` in root.ts), as sealed code apps and banned
// numbers can't be made anew. They live apart from root.ts, which only a Worker can load, so the preview seed can
// make the same ones.
import { hkdfSync } from "node:crypto";

/**
 * A 32-byte key of its own for each salt, so one secret serves several uses. An empty secret would give a key anyone
 * can work out, so there is no key without one.
 */
function keyFrom(secret: string, salt: string): Uint8Array<ArrayBuffer> {
  if (!secret.trim()) throw new Error("The Worker has no BETTER_AUTH_SECRET.");
  return new Uint8Array(hkdfSync("sha256", secret, salt, "v1", 32));
}

/** The key that seals staff code apps. */
export const staffSealKey = (secret: string) => keyFrom(secret, "ruken-staff-code-app");

/** The key banned phone numbers are hashed under. */
export const bannedPhoneKey = (secret: string) => keyFrom(secret, "ruken-banned-phone");

/** The key that signs the link in an email that stops more like it. A new secret ends every link that was sent. */
export const stopEmailsKey = (secret: string) => keyFrom(secret, "ruken-stop-emails");

/** The key for the fingerprints of what the checker was sent, so nobody can try words until one fits. */
export const lookKey = (secret: string) => keyFrom(secret, "ruken-look-fingerprint");
