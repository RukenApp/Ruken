type Field = string | number | boolean | null | readonly Field[] | { readonly [key: string]: Field };

/** Sort object keys at every level. Array order is part of the command. */
export async function fingerprint(kind: string, fields: Field) {
  const canonical = JSON.stringify([kind, fields], (_, value: Field) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  });
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}
