import type { Device } from "./settings.ts";

export function deviceOf(agent: string): Device {
  if (/ipad|tablet|android(?!.*mobile)|macintosh.*mobile/i.test(agent)) return "tablet";
  return /iphone|ipod|mobile/i.test(agent) ? "phone" : "computer";
}

// Only the device family and the edge's coarse region go into the internal auth request.
export function sessionLabel(request: Request, place: { country: string | null; regionCode?: string | null }) {
  const region = [place.regionCode, place.country].filter(Boolean).join(", ");
  return deviceOf(request.headers.get("user-agent") ?? "") + "|" + region;
}

export function sessionDetails(agent: string | null) {
  const match = /^(phone|tablet|computer)\|([A-Z0-9, ]*)$/.exec(agent ?? "");
  return { device: match ? (match[1] as Device) : deviceOf(agent ?? ""), place: match?.[2] ?? "" };
}
