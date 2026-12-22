// Seals a code app's secret for its database row: AES-256-GCM, with the account's id as additional data, so a sealed
// secret copied to another account's row does not open.

const IV_BYTES = 12;

/** What `StaffCodeApp` keeps: the ciphertext with its tag, and the IV it was made with. */
export interface Sealed {
  sealed: Uint8Array<ArrayBuffer>;
  iv: Uint8Array<ArrayBuffer>;
}

function importKey(key: Uint8Array<ArrayBuffer>, use: "encrypt" | "decrypt"): Promise<CryptoKey> {
  // Web Crypto would take 16 or 24 bytes too, and quietly seal with a weaker cipher.
  if (key.length !== 32) throw new Error("The staff seal key must be 32 bytes.");
  return crypto.subtle.importKey("raw", key, "AES-GCM", false, [use]);
}

const cipher = (iv: Uint8Array<ArrayBuffer>, userId: string) => ({
  name: "AES-GCM",
  iv,
  additionalData: new TextEncoder().encode(userId),
});

/** Seals with a fresh IV each time. A test hands in its own bytes to get a known one. */
export async function seal(
  key: Uint8Array<ArrayBuffer>,
  userId: string,
  secret: Uint8Array<ArrayBuffer>,
  randomBytes: (count: number) => Uint8Array<ArrayBuffer> = (count) => crypto.getRandomValues(new Uint8Array(count)),
): Promise<Sealed> {
  const iv = randomBytes(IV_BYTES);
  const sealed = await crypto.subtle.encrypt(cipher(iv, userId), await importKey(key, "encrypt"), secret);
  return { sealed: new Uint8Array(sealed), iv };
}

/** The secret, or null when the row was changed, moved from another account, malformed or sealed under another key. */
export async function open(
  key: Uint8Array<ArrayBuffer>,
  userId: string,
  { sealed, iv }: Sealed,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const opener = await importKey(key, "decrypt");
  if (iv.length !== IV_BYTES) return null;
  try {
    return new Uint8Array(await crypto.subtle.decrypt(cipher(iv, userId), opener, sealed));
  } catch {
    return null;
  }
}
