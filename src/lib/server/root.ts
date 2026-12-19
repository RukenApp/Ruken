// The composition root (spec section 11): the only file that reads the platform's env and knows Cloudflare's bindings.
// Everything else asks the request's Root for what it needs, so no other code needs Cloudflare and every test can
// build its own. SvelteKit 3 hands a Worker's bindings to no hook (there is no `platform.env`): they belong to the
// running request and are read from Cloudflare's own module.
import { env as platformEnv, waitUntil } from "cloudflare:workers";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.ts";
import { createSharedClient, poolOptions, prisma } from "./db.ts";

import { r2FileStore, type R2Bucket } from "../files/r2-store.ts";
import type { ClipEncoder } from "./encoder.ts";
import type { FileStore } from "../files/store.ts";

import { createFakeTexter, createTwilioTexter, type Texter } from "./text.ts";
import { createResendMailer, createSinkMailer, type Mailer } from "./mail.ts";

export interface Place { city: string | null; country: string | null; regionCode?: string | null }

const sink = createFakeTexter();

function placeOf(request: Request): Place {
  const cf = (request as Request & { cf?: Record<string, unknown> }).cf;
  const field = (key: string) => typeof cf?.[key] === "string" && cf[key] !== "" ? cf[key] : null;
  return { city: field("city"), country: field("country"), regionCode: field("regionCode") };
}

interface PrivateFeed {
  page(req: unknown): Promise<unknown>;
  notes(req: unknown): Promise<unknown>;
  health(): Promise<unknown>;
}

/** What a request can ask of the outside world. */
export interface Root {
  files: FileStore;
  feedPublic: string;
  privateFeed(): PrivateFeed | null;
  /** Asks the database the smallest question there is; throws when it cannot answer. */
  askDatabase(): Promise<void>;
  /**
   * This Worker's settings for the two outside services: Sentry's address and PostHog's project key (both public,
   * empty when the Worker has none).
   */
  services: { sentryDsn: string; posthogKey: string };
}

export interface AppRoot extends Root {
  github: { appId: string; appSlug: string; clientId: string; clientSecret: string; privateKey: string } | null;
  encoder: ClipEncoder | null;
  opensAt: Date | null;
  texter: Texter;
  mailer: Mailer;
  placeOf(request: Request): Place;
  lastText(number: string): { body: string; code?: string } | null;
  auth: { production: boolean; baseURL: string; secret: string };
  ageCheck: { apiKey: string; workflowId: string; webhookSecret: string };
  payments: { apiKey: string; merchantId: string; webhookSecret: string; environment: string };
  play: { passSecret: string; gameAddressPattern: string; siteOrigin: string; pathHost: string };
  jobs: { secret?: string };
  parentAsks: { limits?: string };
  runInBackground(task: () => Promise<void>): void;
}

/** The bindings this Worker has (wrangler.jsonc). The database and the two services' settings are used in slice 1. */
interface DurableObjectNamespace<T> {
  idFromName(name: string): unknown;
  get(id: unknown): T;
}

interface Env {
  GITHUB_APP_ID?: string;
  GITHUB_APP_SLUG?: string;
  GITHUB_APP_CLIENT_ID?: string;
  GITHUB_APP_CLIENT_SECRET?: string;
  GITHUB_APP_PRIVATE_KEY?: string;
  ENCODER?: DurableObjectNamespace<ClipEncoder>;
  RUKEN_OPENS_AT?: string;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
  JOBS_SECRET?: string;
  PLAY_PASS_SECRET?: string;
  GAME_ADDRESS_PATTERN?: string;
  SITE_ORIGIN?: string;
  PATH_HOST?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_API_KEY?: string;
  TWILIO_API_SECRET?: string;
  TWILIO_ACCOUNT_SERVICE?: string;
  TWILIO_NEWS_SERVICE?: string;
  TWILIO_VERIFY_SERVICE?: string;
  TEXT_ALLOWLIST?: string;
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  MAIL_ALLOWLIST?: string;
  PARENT_ASK_LIMITS?: string;
  DIDIT_API_KEY?: string;
  DIDIT_WEBHOOK_SECRET?: string;
  DIDIT_WORKFLOW_ID?: string;
  COINFLOW_API_KEY?: string;
  COINFLOW_MERCHANT_ID?: string;
  COINFLOW_WEBHOOK_SECRET?: string;
  COINFLOW_ENV?: string;
  GAME_FILES: R2Bucket;
  FEED_PUBLIC?: string;
  PRIVATE?: { feed: PrivateFeed };
  HYPERDRIVE: { connectionString: string };
  SENTRY_DSN?: string;
  PUBLIC_POSTHOG_KEY?: string;
}

// The one client the whole Worker uses (db.ts says why), made when the first request needs it. The connection string
// is read per request, from that request's binding.
let workerClient: PrismaClient | undefined;

function sharedClient(): PrismaClient {
  workerClient ??= createSharedClient(
    () => new PrismaPg(poolOptions((platformEnv as Env).HYPERDRIVE.connectionString)).connect(),
    PrismaClient,
  );
  return workerClient;
}

/** The running request's Root, and the database client its connection goes through. */
export function rootOf(origin = "https://ruken.io", production = true): { root: AppRoot; client: () => PrismaClient; afterAnswer: (work: Promise<unknown>) => void } {
  const env = platformEnv as Env | undefined;
  if (env?.HYPERDRIVE === undefined) throw new Error("The Worker has no HYPERDRIVE binding (wrangler.jsonc).");
  if (env.GAME_FILES === undefined) throw new Error("The Worker has no GAME_FILES binding (wrangler.jsonc).");
  const binding = production && env.ENCODER;
  const parsed = env.RUKEN_OPENS_AT ? new Date(env.RUKEN_OPENS_AT) : null;
  return {
    client: sharedClient,
    afterAnswer: waitUntil,
    root: {
      encoder: binding ? { stream: key => binding.get(binding.idFromName(key)).stream(key) } : null,
      opensAt: parsed && !Number.isNaN(parsed.getTime()) ? parsed : null,
      auth: {
        production, baseURL: env.BETTER_AUTH_URL || origin,
        secret: env.BETTER_AUTH_SECRET || (production ? "" : "ruken-synthetic-preview-accounts-only"),
      },
      github: production ? {
        appId: env.GITHUB_APP_ID ?? "", appSlug: env.GITHUB_APP_SLUG ?? "",
        clientId: env.GITHUB_APP_CLIENT_ID ?? "", clientSecret: env.GITHUB_APP_CLIENT_SECRET ?? "",
        privateKey: env.GITHUB_APP_PRIVATE_KEY ?? "",
      } : null,
      texter: production ? createTwilioTexter({
        accountSid: env.TWILIO_ACCOUNT_SID ?? "", apiKey: env.TWILIO_API_KEY ?? "", apiSecret: env.TWILIO_API_SECRET ?? "",
        services: { account: env.TWILIO_ACCOUNT_SERVICE ?? "", news: env.TWILIO_NEWS_SERVICE ?? "" },
        verifyService: env.TWILIO_VERIFY_SERVICE ?? "", allowlist: env.TEXT_ALLOWLIST,
      }) : sink,
      mailer: production ? createResendMailer({
        apiKey: env.RESEND_API_KEY ?? "", from: env.MAIL_FROM ?? "", allowlist: env.MAIL_ALLOWLIST,
      }) : createSinkMailer(),
      lastText: production ? () => null : sink.last,
      placeOf,
      runInBackground: (task) => waitUntil(task()),
      ageCheck: { apiKey: env.DIDIT_API_KEY ?? "", workflowId: env.DIDIT_WORKFLOW_ID ?? "", webhookSecret: env.DIDIT_WEBHOOK_SECRET ?? "" },
      payments: { apiKey: env.COINFLOW_API_KEY ?? "", merchantId: env.COINFLOW_MERCHANT_ID ?? "", webhookSecret: env.COINFLOW_WEBHOOK_SECRET ?? "", environment: env.COINFLOW_ENV ?? "" },
      play: { passSecret: env.PLAY_PASS_SECRET ?? "", gameAddressPattern: env.GAME_ADDRESS_PATTERN ?? "", siteOrigin: env.SITE_ORIGIN || origin, pathHost: env.PATH_HOST ?? "" },
      jobs: { secret: env.JOBS_SECRET },
      parentAsks: { limits: env.PARENT_ASK_LIMITS },
      files: r2FileStore(env.GAME_FILES),
      feedPublic: env.FEED_PUBLIC ?? "",
      privateFeed: () => env.PRIVATE?.feed ?? null,
      askDatabase: async () => {
        await prisma().$queryRaw`SELECT 1`;
      },
      services: { sentryDsn: env.SENTRY_DSN ?? "", posthogKey: env.PUBLIC_POSTHOG_KEY ?? "" },
    },
  };
}
