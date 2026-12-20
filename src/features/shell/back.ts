// Validate encoded separators too, but navigate with the original query and fragment intact.
export function safeFromPath(raw: string | null | undefined): string | null {
  if (!raw?.startsWith("/")) return null;
  // Kit treats brackets and parenthesized segments as route syntax when resolving a path.
  if (/\[|\]|\/\([^/]*\)(?:\/|$)/.test(raw.split(/[?#]/)[0]!)) return null;
  let path = raw;
  for (let depth = 0; depth < 4; depth++) {
    if (path.startsWith("//") || path.includes("\\") || /\p{Cc}/u.test(path)) return null;
    if (!path.includes("%") || (depth > 0 && !/%[a-f0-9]{2}/i.test(path))) return raw;
    try {
      path = decodeURIComponent(path);
    } catch {
      return null;
    }
  }
  return null;
}
