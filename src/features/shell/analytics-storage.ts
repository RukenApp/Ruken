type PostHog = (typeof import("posthog-js"))["default"];

declare global {
  interface Window {
    /** What Cloudflare's visit counter reads before each send. Without it the counter sends nothing. */
    __cfBeacon?: { token: string };
  }
}

// Revocation must work immediately, even while the client is loading or the network is offline.
export const session = { generation: 0, started: null as PostHog | null, ownLink: false };

/** Somebody's own link comes next, so the visit counter stops until a whole new page: it would tell this one's address with the next. */
export function hideVisits(): void {
  session.ownLink = true;
  delete globalThis.window?.__cfBeacon;
}

/** A name PostHog keeps in the browser: its cookie and stored keys (ph_<key>_posthog, __ph_opt_in_out_<key>, ...). */
export const isPostHogName = (name: string): boolean => /^(__)?ph_/.test(name);

/**
 * "Shows what people like" is off: Cloudflare's visit counter stops, PostHog stops sending if it runs on this page, and every cookie and stored key it
 * left is removed, so nothing of it stays in the browser (the Cookies page says it lasts until turned off).
 */
export function forgetAnalytics(): void {
  session.generation++;
  delete globalThis.window?.__cfBeacon;
  const { started } = session;
  if (started !== null) {
    started.opt_out_capturing();
    started.set_config({ disable_persistence: true });
  }
  // PostHog may set its cookie for the whole site (a parent domain), so it is cleared on each, and on none.
  const parts = location.hostname.split(".");
  const domains = ["", ...parts.slice(0, -1).map((_, at) => `; Domain=${parts.slice(at).join(".")}`)];
  for (const name of document.cookie.split(";").map(pair => pair.split("=")[0]?.trim() ?? "")) {
    if (isPostHogName(name)) for (const domain of domains) document.cookie = `${name}=; Path=/; Max-Age=0${domain}`;
  }
  for (const key of ["localStorage", "sessionStorage"] as const) {
    try {
      const storage = globalThis[key];
      for (const name of Object.keys(storage)) if (isPostHogName(name)) storage.removeItem(name);
    } catch {
      // A restricted browser can deny even reading the storage property.
    }
  }
}
