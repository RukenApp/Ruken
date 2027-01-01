// Slice 6 §9.3 keeps the Custom Domain in production only. Both configurations retain workers.dev,
// V1's crons and the existing binding boundaries.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "bun:test";
import { readJsonc } from "../support/jsonc.ts";

type Config = Record<string, unknown> & { env: { production: Record<string, unknown> } };
const config = readJsonc("wrangler.jsonc") as Config;
const production = config.env.production;

const HYPERDRIVE = [{ binding: "HYPERDRIVE", id: "eb64483c638e4f5eab2ce9dd1b7ea081" }];
const GAME_FILES = [{ binding: "GAME_FILES", bucket_name: "ruken-games" }];
const MEDIA = { binding: "MEDIA" };

/** Every key that can carry a binding, in either the top level or an environment. */
const BINDING_KEYS = [
  "hyperdrive",
  "r2_buckets",
  "media",
  "ratelimits",
  "services",
  "durable_objects",
  "kv_namespaces",
  "d1_databases",
  "queues",
  "vars",
  "ai",
  "browser",
  "images",
  "analytics_engine_datasets",
  "vectorize",
  "workflows",
  "send_email",
  "dispatch_namespaces",
  "mtls_certificates",
  "version_metadata",
  "tail_consumers",
  "secrets_store_secrets",
];
const bindingKeys = (level: Record<string, unknown>) => BINDING_KEYS.filter(key => key in level).sort();

describe("wrangler.jsonc", () => {
  it("is the ruken Worker, answering on workers.dev with logs off", () => {
    expect(config.name).toBe("ruken");
    expect(production.name).toBe("ruken");
    expect(config.workers_dev).toBe(true);
    expect(production.workers_dev).toBe(true);
    expect(config.observability).toEqual({ enabled: false });
  });

  it("serves the live domain only through production.routes", () => {
    expect(config.route).toBeUndefined();
    expect(config.routes).toBeUndefined();
    expect(production.route).toBeUndefined();
    expect(production.routes).toEqual([{ pattern: "ruken.io", custom_domain: true }]);
    const rest = structuredClone(config);
    delete rest.env.production.routes;
    expect(JSON.stringify(rest)).not.toMatch(/"routes?"|custom_domain|ruken\.io/);
  });

  it("turns on no Workers Cache, which would keep a picture public for a year after its page is taken down", () => {
    const files = [...new Bun.Glob("**/*wrangler*.{json,jsonc,toml}").scanSync({ cwd: "cloudflare" })].map(
      file => `cloudflare/${file}`,
    );
    expect(files.length).toBeGreaterThan(2);
    for (const file of ["wrangler.jsonc", ...files]) expect(JSON.stringify(readJsonc(file))).not.toContain('"cache":');
  });

  it("keeps routes and the live domain out of preview configs and scripts", () => {
    for (const file of readdirSync("cloudflare/preview")) {
      if (!/\.(jsonc|js)$/.test(file)) continue;
      const path = `cloudflare/preview/${file}`;
      const text = file.endsWith(".jsonc") ? JSON.stringify(readJsonc(path)) : readFileSync(path, "utf8");
      expect(text).not.toMatch(/\broutes?\b|custom_domain|ruken\.io/);
    }
  });

  it("runs beside the database, in production and in every preview, and leaves static files near the visitor", () => {
    const preview = readJsonc("cloudflare/preview/app.wrangler.jsonc") as Record<string, unknown>;
    for (const level of [config, production, preview]) expect(level.placement).toEqual({ region: "aws:us-east-2" });
    for (const { assets } of [config, preview] as { assets: object }[])
      expect(assets).not.toHaveProperty("run_worker_first");
  });

  it("keeps V1's crons", () => {
    expect(config.triggers).toEqual({ crons: ["17 9 * * *", "0 * * * *"] });
  });

  it("binds only the database, the game files and the media tool at the top level", () => {
    expect(bindingKeys(config)).toEqual(["hyperdrive", "media", "r2_buckets"]);
    expect(config.hyperdrive).toEqual(HYPERDRIVE);
    expect(config.r2_buckets).toEqual(GAME_FILES);
    expect(config.media).toEqual(MEDIA);
  });

  it("adds the encoder and the private Worker in production, and runs cloudflare/worker.ts there", () => {
    expect(production.main).toBe("cloudflare/worker.ts");
    expect(bindingKeys(production)).toEqual([
      "durable_objects",
      "hyperdrive",
      "media",
      "r2_buckets",
      "ratelimits",
      "services",
      "vars",
    ]);
    expect(production.ratelimits).toEqual([
      { name: "FLOOD", namespace_id: "4101", simple: { limit: 1500, period: 60 } },
    ]);
    // The private beta is open, so new accounts need an invite. Only the owner's yes to end it takes this out.
    // Ruken is 18+ for now. Only the owner's yes to let younger people in takes that out.
    expect(production.vars).toEqual({
      INVITE_ONLY: "yes",
      ADULTS_ONLY: "yes",
      PUBLIC_VISITS_TOKEN: "78a38684c6b746adb7712ecd7456b5ce",
    });
    expect(production.hyperdrive).toEqual(HYPERDRIVE);
    expect(production.r2_buckets).toEqual(GAME_FILES);
    expect(production.media).toEqual(MEDIA);
    expect(production.services).toEqual([
      { binding: "PRIVATE", service: "ruken-private" },
      { binding: "BACKUPS", service: "ruken-backup" },
    ]);
    expect(production.durable_objects).toEqual({ bindings: [{ name: "ENCODER", class_name: "ClipEncoder" }] });
  });

  it("keeps V1's encoder container and its migration tag, and never deletes the class", () => {
    expect(production.containers).toEqual([
      {
        class_name: "ClipEncoder",
        image: "./cloudflare/encoder/Dockerfile",
        max_instances: 3,
        instance_type: "standard-2",
      },
    ]);
    expect(production.migrations).toEqual([{ tag: "encoder-1", new_sqlite_classes: ["ClipEncoder"] }]);
    expect(JSON.stringify(config)).not.toContain("deleted_classes");
  });
});
