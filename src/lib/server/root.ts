// The composition root (spec section 11): the only file that reads the platform's env and knows Cloudflare's bindings.
// Everything else asks the request's Root for what it needs, so no other code needs Cloudflare and every test can
// build its own. SvelteKit 3 hands a Worker's bindings to no hook (there is no `platform.env`): they belong to the
// running request and are read from Cloudflare's own module.
import { floods, type FloodCount } from "./flood.ts";
import { env as platformEnv, waitUntil } from "cloudflare:workers";
import { captureException } from "@sentry/sveltekit";
import { PrismaClient } from "./generated/prisma/client.ts";
import { createSharedClient, prisma } from "./db.ts";
import { connectRequest } from "./pool.ts";

import { r2FileStore, type R2Bucket } from "../files/r2-store.ts";
import { RATE_LIMIT_ROWS_KEPT_MS, type RateLimitRule } from "./rate-limit.ts";
import type { ClipEncoder } from "./encoder.ts";
import type { FileStore } from "../files/store.ts";

import { createFakeTexter, createTwilioTexter, offTexter, watchedTexter, type Texter, type TextLine } from "./text.ts";
import { createFakeMailer, createResendMailer, watchedMailer, type Mailer } from "./mail.ts";
import { bannedPhoneKey, lookKey, staffSealKey } from "./keys.ts";
import { createFakeDecisions, createOffDecisions, type Decisions } from "./ai-decisions.ts";
import { createFakeWriter, createOffWriter, type Writer } from "./ai-writer.ts";
import { createFakePictureChecker, createOffPictureChecker, type PictureChecker } from "./picture-check.ts";
import { createFakeLinkChecker, createLocalLinkChecker, type LinkChecker } from "./link-check.ts";
import { createClaudeHelper, createClaudeTranslator } from "./claude.ts";
import { createFakeHelper, createOffHelper, type Helper } from "./helper.ts";
import { createFakeLooker, createOffLooker, type Looker } from "./looker.ts";
import { createFakeTranslator, createOffTranslator, type Translator } from "./translator.ts";
import { createOpenAiLooker } from "./openai.ts";
import { POST_LOCK_SINCE } from "./post-lock.ts";
import { hiddenNow, type Hidden } from "../hidden.ts";

export interface Place {
  city: string | null;
  country: string | null;
  regionCode?: string | null;
}

const sink = createFakeTexter(),
  mailSink = createFakeMailer();

function placeOf(request: Request): Place {
  const cf = (request as Request & { cf?: Record<string, unknown> }).cf;
  const field = (key: string) => (typeof cf?.[key] === "string" && cf[key] !== "" ? cf[key] : null);
  return { city: field("city"), country: field("country"), regionCode: field("regionCode") };
}

interface PrivateFeed {
  page(req: unknown): Promise<unknown>;
  notes(req: unknown): Promise<unknown>;
  health(): Promise<unknown>;
}

/** What a request can ask of the outside world. */
/** When each second copy was last made whole, in milliseconds, or null when it never was. */
export interface Backups {
  newestCopies(): Promise<{ database: number | null; files: number | null }>;
}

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
  services: { sentryDsn: string; posthogKey: string; visitsToken: string };
}

export interface SendLimits {
  rules: readonly { name: string; rule: RateLimitRule }[];
}

const hour = 60 * 60_000;
const standIns: SendLimits = {
  rules: [
    { name: "hour", rule: { max: 60, windowMs: hour } },
    { name: "day", rule: { max: 300, windowMs: 24 * hour } },
  ],
};

/** How long the private Worker has to say its limits before the built-in ones count. As long as the feed gives it. */
const LIMITS_WAIT_MS = 800;

async function sendLimits(worker: Env["PRIVATE"]): Promise<SendLimits> {
  if (!worker) return standIns;
  let slow: ReturnType<typeof setTimeout> | undefined;
  try {
    const answer = await Promise.race([
      worker.sendLimits(),
      new Promise<null>(done => {
        slow = setTimeout(() => {
          done(null);
        }, LIMITS_WAIT_MS);
      }),
    ]);
    if (
      Array.isArray(answer?.rules) &&
      answer.rules.length &&
      answer.rules.every(
        ({ name, rule }) =>
          typeof name === "string" &&
          name &&
          Number.isSafeInteger(rule.max) &&
          rule.max > 0 &&
          Number.isSafeInteger(rule.windowMs) &&
          rule.windowMs > 0 &&
          rule.windowMs <= RATE_LIMIT_ROWS_KEPT_MS,
      )
    )
      return answer;
  } catch {
    // Older workers expose only the feed.
  } finally {
    clearTimeout(slow);
  }
  return standIns;
}

export interface AppRoot extends Root {
  /** The Worker that keeps the second copies (cloudflare/backup/). Null on a copy of the app that has none. */
  backups(): Backups | null;
  sendLimits(): Promise<SendLimits>;
  github: { appId: string; appSlug: string; clientId: string; clientSecret: string; privateKey: string } | null;
  encoder: ClipEncoder | null;
  opensAt: Date | null;
  /** New accounts need the Owner's invite. On for the private beta, by the `INVITE_ONLY` variable in wrangler.jsonc. */
  inviteOnly: boolean;
  /** The features that are off for this request (src/lib/hidden.ts). */
  hides: ReadonlySet<Hidden>;
  /** Nobody under 18 can join, and an account of theirs is locked. On by the `ADULTS_ONLY` variable in wrangler.jsonc. */
  adultsOnly: boolean;
  texter: Texter;
  /** What proves a call is Twilio's, and which of our numbers it is about. Without the token no call is believed. */
  texts: { signingToken: string; services: Record<TextLine, string> };
  mailer: Mailer;
  /** The language this request is answered in (hooks.server.ts). English for a job, which nobody asked for. */
  language: string;
  /** Whether whoever asks for this path is over what one place may ask for in a minute (flood.ts). */
  floods(path: string, address: () => string): Promise<boolean>;
  placeOf(request: Request): Place;
  /** The last text to a made-up number, or mail to a made-up address. Null in production. */
  lastText(to: string): { body: string; code?: string } | null;
  /** `lasting` is what the keys that must outlive a change of `secret` are made from (keys.ts), once the two differ. */
  auth: { production: boolean; baseURL: string; secret: string; lasting?: string };
  ageCheck: { apiKey: string; workflowId: string; webhookSecret: string };
  payments: { apiKey: string; merchantId: string; webhookSecret: string; environment: string };
  play: { passSecret: string; gameAddressPattern: string; siteOrigin: string; pathHost: string };
  jobs: { secret?: string };
  parentAsks: { limits?: string };
  /** Whether this Worker has a key for each outside service it calls. The Owner room says so, and never the key. */
  uses: Record<"twilio" | "resend" | "github" | "sentry" | "posthog" | "didit" | "coinflow", boolean>;
  /** The staff AI: quick calls and writing. `off` in production until the owner picks a vendor. */
  ai: { decisions: Decisions; writer: Writer };
  /** What looks at a new picture or banner, and at a new link, before anyone else sees it. */
  pictures: PictureChecker;
  links: LinkChecker;
  /** What looks at new posts, names and pictures. Production has none until its key is set, and the staff AI never gets that key. */
  looker: Looker;
  /** What answers in the help chat first. Production has none until its key is set, and then a person answers every chat. */
  helper: Helper;
  /** What writes a maker's own words in another language first. `off` in production until the owner picks a vendor: there makers write them. */
  translator: Translator;
  /** The key that seals staff code apps. Reading it throws when the Worker has no auth secret. */
  staff: { readonly sealKey: Uint8Array<ArrayBuffer> };
  /** The key banned phone numbers are hashed under. Reading it throws when the Worker has no auth secret. */
  bans: { readonly phoneKey: Uint8Array<ArrayBuffer> };
  /**
   * The key for the fingerprints of what the looker was sent. Reading it throws when the Worker has no auth secret. While `postLockSince`
   * is null, nobody can lock a post.
   */
  looks: { readonly saidKey: Uint8Array<ArrayBuffer>; readonly postLockSince: string | null };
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
  INVITE_ONLY?: string;
  ADULTS_ONLY?: string;
  BETTER_AUTH_SECRET?: string;
  /** What BETTER_AUTH_SECRET was before it was changed for the first time (docs/incidents.md). */
  LASTING_SECRET?: string;
  BETTER_AUTH_URL?: string;
  JOBS_SECRET?: string;
  PLAY_PASS_SECRET?: string;
  GAME_ADDRESS_PATTERN?: string;
  SITE_ORIGIN?: string;
  PATH_HOST?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_API_KEY?: string;
  TWILIO_API_SECRET?: string;
  TWILIO_AUTH_TOKEN?: string;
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
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  GAME_FILES: R2Bucket;
  FEED_PUBLIC?: string;
  BACKUPS?: Backups;
  PRIVATE?: { feed: PrivateFeed; sendLimits(): Promise<SendLimits> };
  FLOOD?: FloodCount;
  HYPERDRIVE: { connectionString: string };
  SENTRY_DSN?: string;
  PUBLIC_POSTHOG_KEY?: string;
  PUBLIC_VISITS_TOKEN?: string;
}

// The one client the whole Worker uses (db.ts says why), made when the first request needs it. The connection string
// is read per request, from that request's binding.
let workerClient: PrismaClient | undefined;

function sharedClient(): PrismaClient {
  workerClient ??= createSharedClient(
    () =>
      connectRequest(
        (platformEnv as Env).HYPERDRIVE.connectionString,
        // The page may have been served by the other connections, so nothing else would say it.
        cause => captureException(new Error("A database connection didn't open", { cause })),
      ),
    PrismaClient,
  );
  return workerClient;
}

/** Reads this Worker's own variables. One that isn't set is empty. */
const textsIn =
  (env: Env) =>
  (name: { [K in keyof Env]-?: Env[K] extends string | undefined ? K : never }[keyof Env]): string =>
    env[name] ?? "";

/** The outside services as ruken.io uses them. One without a key is off. */
function livePorts(env: Env, site: string) {
  const text = textsIn(env),
    services = { account: text("TWILIO_ACCOUNT_SERVICE"), news: text("TWILIO_NEWS_SERVICE") },
    { ENCODER, OPENAI_API_KEY, ANTHROPIC_API_KEY } = env;
  return {
    encoder: ENCODER
      ? {
          stream: (key, look) => ENCODER.get(ENCODER.idFromName(key)).stream(key, look),
          line: key => ENCODER.get(ENCODER.idFromName("fan-clips")).line(key),
        }
      : null,
    github: {
      appId: text("GITHUB_APP_ID"),
      appSlug: text("GITHUB_APP_SLUG"),
      clientId: text("GITHUB_APP_CLIENT_ID"),
      clientSecret: text("GITHUB_APP_CLIENT_SECRET"),
      privateKey: text("GITHUB_APP_PRIVATE_KEY"),
    },
    texter: watchedTexter(
      createTwilioTexter({
        accountSid: text("TWILIO_ACCOUNT_SID"),
        apiKey: text("TWILIO_API_KEY"),
        apiSecret: text("TWILIO_API_SECRET"),
        services,
        verifyService: text("TWILIO_VERIFY_SERVICE"),
        allowlist: env.TEXT_ALLOWLIST,
      }),
      captureException,
    ),
    texts: { signingToken: text("TWILIO_AUTH_TOKEN"), services },
    mailer: watchedMailer(
      createResendMailer({
        apiKey: text("RESEND_API_KEY"),
        from: text("MAIL_FROM"),
        allowlist: env.MAIL_ALLOWLIST,
        // The hourly job calls at an address of its own, which leads nowhere.
        site,
      }),
      captureException,
    ),
    lastText: () => null,
    ai: { decisions: createOffDecisions(), writer: createOffWriter() },
    pictures: createOffPictureChecker(),
    links: createLocalLinkChecker(),
    looker: OPENAI_API_KEY ? createOpenAiLooker({ key: OPENAI_API_KEY }) : createOffLooker(),
    helper: ANTHROPIC_API_KEY ? createClaudeHelper({ key: ANTHROPIC_API_KEY }) : createOffHelper(),
    translator: ANTHROPIC_API_KEY ? createClaudeTranslator({ key: ANTHROPIC_API_KEY }) : createOffTranslator(),
  } satisfies Partial<AppRoot>;
}

/** The same for a preview: made-up services that call nobody. */
function previewPorts() {
  return {
    encoder: null,
    github: null,
    texter: sink,
    texts: {
      signingToken: "ruken-synthetic-preview-texts-only",
      services: { account: "preview-account", news: "preview-news" },
    },
    mailer: mailSink,
    lastText: to => sink.last(to) ?? mailSink.last(to),
    ai: { decisions: createFakeDecisions(), writer: createFakeWriter() },
    pictures: createFakePictureChecker(),
    links: createFakeLinkChecker(),
    looker: createFakeLooker(),
    helper: createFakeHelper(),
    translator: createFakeTranslator(),
  } satisfies Partial<AppRoot>;
}

/** The keys that must stay as they are when the secret of sign-ins changes. Worked out only when read: few requests need any of them. */
const keysFrom = (secret: string) => ({
  staff: {
    get sealKey() {
      return staffSealKey(secret);
    },
  },
  bans: {
    get phoneKey() {
      return bannedPhoneKey(secret);
    },
  },
  looks: {
    get saidKey() {
      return lookKey(secret);
    },
    postLockSince: POST_LOCK_SINCE,
  },
});

function opensAt({ RUKEN_OPENS_AT }: Env): Date | null {
  const parsed = RUKEN_OPENS_AT ? new Date(RUKEN_OPENS_AT) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
}

/** Whether this Worker has a key for each service. A preview calls the first three at no time, whatever it has. */
const usesOf = (env: Env, production: boolean): AppRoot["uses"] => ({
  twilio: production && !!env.TWILIO_API_KEY,
  resend: production && !!env.RESEND_API_KEY,
  github: production && !!env.GITHUB_APP_PRIVATE_KEY,
  sentry: !!env.SENTRY_DSN,
  posthog: !!env.PUBLIC_POSTHOG_KEY,
  didit: !!env.DIDIT_API_KEY,
  coinflow: !!env.COINFLOW_API_KEY,
});

/** The running request's Root, and the database client its connection goes through. */
export function rootOf(
  origin = "https://ruken.io",
  production = true,
  /** Whether a preview hides what ruken.io hides. */
  asLive = production,
): { root: AppRoot; client: () => PrismaClient; afterAnswer: (work: Promise<unknown>) => void } {
  const env = platformEnv as Env | undefined;
  if (env?.HYPERDRIVE === undefined) throw new Error("The Worker has no HYPERDRIVE binding (wrangler.jsonc).");
  if (env.GAME_FILES === undefined) throw new Error("The Worker has no GAME_FILES binding (wrangler.jsonc).");
  const text = textsIn(env),
    hides = hiddenNow(production || asLive),
    secret = env.BETTER_AUTH_SECRET || (production ? "" : "ruken-synthetic-preview-accounts-only"),
    lasting = env.LASTING_SECRET || secret,
    siteOrigin = env.SITE_ORIGIN || origin;
  return {
    client: sharedClient,
    afterAnswer: waitUntil,
    root: {
      ...(production ? livePorts(env, siteOrigin) : previewPorts()),
      ...keysFrom(lasting),
      opensAt: opensAt(env),
      inviteOnly: env.INVITE_ONLY === "yes",
      ...(hides.has("phone") && { texter: offTexter }),
      hides,
      adultsOnly: env.ADULTS_ONLY === "yes",
      auth: { production, baseURL: env.BETTER_AUTH_URL || origin, secret, lasting },
      language: "en",
      placeOf,
      runInBackground: task => waitUntil(task()),
      ageCheck: {
        apiKey: text("DIDIT_API_KEY"),
        workflowId: text("DIDIT_WORKFLOW_ID"),
        webhookSecret: text("DIDIT_WEBHOOK_SECRET"),
      },
      payments: {
        apiKey: text("COINFLOW_API_KEY"),
        merchantId: text("COINFLOW_MERCHANT_ID"),
        webhookSecret: text("COINFLOW_WEBHOOK_SECRET"),
        environment: text("COINFLOW_ENV"),
      },
      play: {
        passSecret: text("PLAY_PASS_SECRET"),
        gameAddressPattern: text("GAME_ADDRESS_PATTERN"),
        siteOrigin,
        pathHost: text("PATH_HOST"),
      },
      uses: usesOf(env, production),
      jobs: { secret: env.JOBS_SECRET },
      parentAsks: { limits: env.PARENT_ASK_LIMITS },
      files: r2FileStore(env.GAME_FILES),
      feedPublic: text("FEED_PUBLIC"),
      sendLimits: () => sendLimits(env.PRIVATE),
      privateFeed: () => env.PRIVATE?.feed ?? null,
      backups: () => env.BACKUPS ?? null,
      floods: (path, address) => floods(env.FLOOD, path, address),
      askDatabase: async () => {
        await prisma().$queryRaw`SELECT 1`;
      },
      services: {
        sentryDsn: text("SENTRY_DSN"),
        posthogKey: text("PUBLIC_POSTHOG_KEY"),
        visitsToken: text("PUBLIC_VISITS_TOKEN"),
      },
    },
  };
}
