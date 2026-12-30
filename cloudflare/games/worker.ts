import { handleGameRequest } from "../../src/features/play/gate.ts";
import { r2FileStore, type R2Bucket } from "../../src/lib/files/r2-store.ts";

interface Env {
  GAME_FILES: R2Bucket;
  PLAY_PASS_SECRET?: string;
  SITE_ORIGIN?: string;
  PATH_HOST?: string;
  PREVIEW_ANCESTOR?: string;
}

// A frame navigation normally sends Referer, without Origin. Never reflect either header
// directly into CSP. Only a PR on this very account may frame a preview.
function previewAncestor(request: Request, pattern: string, host: string): string {
  const source = request.headers.get("origin") ?? request.headers.get("referer");
  if (!source || !URL.canParse(source)) return "'none'";
  const { origin, hostname } = new URL(source);
  return new RegExp(pattern).test(origin) && hostname.slice(hostname.indexOf(".")) === host.slice(host.indexOf("."))
    ? origin
    : "'none'";
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const host = new URL(request.url).host;
    let pathHost = env.PATH_HOST?.trim().toLowerCase();
    let siteOrigin = env.SITE_ORIGIN?.trim() ?? "";
    if (!URL.canParse(siteOrigin) || new URL(siteOrigin).origin !== siteOrigin) siteOrigin = "";
    if (env.PREVIEW_ANCESTOR) {
      if (host.split(".")[0] !== pathHost) return new Response(null, { status: 404 });
      pathHost = host;
      siteOrigin = previewAncestor(request, env.PREVIEW_ANCESTOR, host);
    }
    const response = await handleGameRequest(request, {
      files: r2FileStore(env.GAME_FILES),
      passSecret: siteOrigin ? (env.PLAY_PASS_SECRET ?? "") : "",
      siteOrigin: siteOrigin || "'none'",
      pathHost,
      nowMs: Date.now(),
    });
    if (env.PREVIEW_ANCESTOR) response.headers.append("vary", "Origin, Referer");
    return response;
  },
};
