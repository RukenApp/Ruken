// The ruken Worker's settings (spec slice 1, Boundaries and criterion 1): the bindings it may have, the live encoder
// kept exactly as V1 left it, V1's crons, its workers.dev address with logs off, and never a route or a domain, so
// nothing here can touch ruken.io.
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
  "hyperdrive", "r2_buckets", "media", "services", "durable_objects", "kv_namespaces", "d1_databases", "queues",
  "vars", "ai", "browser", "images", "analytics_engine_datasets", "vectorize", "workflows", "send_email",
  "dispatch_namespaces", "mtls_certificates", "version_metadata", "tail_consumers", "secrets_store_secrets",
];
const bindingKeys = (level: Record<string, unknown>) => BINDING_KEYS.filter((key) => key in level).sort();

describe("wrangler.jsonc", () => {
  it("is the ruken Worker, answering on workers.dev with logs off", () => {
    expect(config.name).toBe("ruken");
    expect(production.name).toBe("ruken");
    expect(config.workers_dev).toBe(true);
    expect(config.observability).toEqual({ enabled: false });
  });

  it("has no route and no custom domain anywhere", () => {
    const text = JSON.stringify(config);
    expect(text).not.toContain('"route"');
    expect(text).not.toContain('"routes"');
    expect(text).not.toContain("custom_domain");
    expect(text).not.toContain("ruken.io");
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
    expect(bindingKeys(production)).toEqual(["durable_objects", "hyperdrive", "media", "r2_buckets", "services"]);
    expect(production.hyperdrive).toEqual(HYPERDRIVE);
    expect(production.r2_buckets).toEqual(GAME_FILES);
    expect(production.media).toEqual(MEDIA);
    expect(production.services).toEqual([{ binding: "PRIVATE", service: "ruken-private" }]);
    expect(production.durable_objects).toEqual({ bindings: [{ name: "ENCODER", class_name: "ClipEncoder" }] });
  });

  it("keeps V1's encoder container and its migration tag, and never deletes the class", () => {
    expect(production.containers).toEqual([
      { class_name: "ClipEncoder", image: "./cloudflare/encoder/Dockerfile", max_instances: 3, instance_type: "standard-2" },
    ]);
    expect(production.migrations).toEqual([{ tag: "encoder-1", new_sqlite_classes: ["ClipEncoder"] }]);
    expect(JSON.stringify(config)).not.toContain("deleted_classes");
  });
});
