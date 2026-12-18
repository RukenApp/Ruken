export function safeNext(value: string | null | undefined, fallback = "/feed"): string {
  if (!value?.startsWith("/") || /[\\\s]/.test(value) || value.startsWith("//")) return fallback;
  try {
    const url = new URL(value, "https://ruken.invalid");
    const path = decodeURIComponent(url.pathname);
    if (/^\/(?:[\\/]|(?:sign-(?:in|up|out)|forgot-password|api\/auth)(?:\/|$))/i.test(path)) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
