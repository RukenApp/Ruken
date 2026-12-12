// Cloudflare's runtime module, which exists only in the Worker: the request's bindings (`env`, read only by
// src/lib/server/root.ts) and the Durable Object base class (cloudflare/encoder/standby.ts).
declare module "cloudflare:workers" {
  export const env: unknown;
  export abstract class DurableObject<Env = unknown> {
    protected readonly ctx: unknown;
    protected readonly env: Env;
    constructor(ctx: unknown, env: Env);
    fetch?(request: Request): Promise<Response>;
  }
}
