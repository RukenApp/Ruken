// Keys made from the auth secret. They live apart from root.ts, which only a Worker can load, so the preview seed can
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

/** The key for the fingerprints of what the checker was sent, so nobody can try words until one fits. */
export const lookKey = (secret: string) => keyFrom(secret, "ruken-look-fingerprint");

/** The key that signs the address a mail app presses to stop our news emails. */
export const stopEmailsKey = (secret: string) => keyFrom(secret, "ruken-stop-emails");
