// The only file that calls OpenAI (AI moderation spec, sections 8 and 9). It asks the Decisions API our questions, and the free
// checker when there is no money. What we sent and what OpenAI says in words stay in here: only numbers and the kind of failure
// come out, so no log or error report can hold the rest.
import { realClock, type Clock } from "../machines/budget.ts";
import {
  FLAGS,
  type Answer,
  type Flag,
  type Look,
  type Looker,
  type Picture,
  type Sound,
  type Stopped,
} from "./looker.ts";

const API = "https://api.openai.com/v1";

/**
 * A millionth of a dollar buys 10 tokens in: $0.10 a million, and twice that for all of a call over 272,000. The answers are
 * free. Read on 2026-12-23.
 */
const microsOf = (tokens: number) => Math.ceil((tokens * (tokens > 272_000 ? 2 : 1)) / 10);
/**
 * The most a picture or a still can count for. At `high` detail OpenAI's other models stop at 3,000, and at `low` a small still is
 * about 240. Its page doesn't name this model, so a still sets aside as much as a picture until Unit C has measured one.
 */
const PICTURE_TOKENS = 5_000;

/** A minute of sound costs $0.0045 to write down. Read on 2026-12-24. */
const MINUTE_MICROS = 4_500;
const HEAR_MS = 10_000;
/** Nobody says this much in a minute, so more than that isn't what was said. */
const MOST_SAID = 8_000;

const waitMs = (look: Look) => (look.stills ? 20_000 : look.pictures.length ? 15_000 : 8_000);

const addressOf = ({ bytes, contentType }: Picture) =>
  `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}`;

const askedOf = ({ rules, wrote, around, pictures, stills, questions }: Look) =>
  JSON.stringify({
    model: "gpt-6-luna",
    input: [
      { role: "developer", content: rules },
      {
        role: "user",
        content: [
          { type: "input_json", data: { wrote, around } },
          ...pictures.map(picture => ({
            type: "input_image",
            image_url: addressOf(picture),
            detail: stills ? "low" : "high",
          })),
        ],
      },
    ],
    questions: questions.map(({ name, ask }) => ({ type: "predicate", name, instructions: ask })),
    // With no breakpoint named, nothing is cached. OpenAI's default keeps the start of each call and charges a quarter more for it.
    prompt_cache_options: { mode: "explicit" },
  });

/** The most a look can cost: one token for each byte of words, which no text goes over, and the most its pictures count for. Sound costs by the minute. */
function most(look: Look | Sound): number {
  if ("ms" in look) return Math.ceil(look.ms / 60_000) * MINUTE_MICROS;
  return microsOf(Buffer.byteLength(askedOf({ ...look, pictures: [] })) + look.pictures.length * PICTURE_TOKENS);
}

/** What OpenAI's free checker calls each of them. It has no word for a scam or for private details. */
const CATEGORIES: Readonly<Record<Flag, readonly string[]>> = {
  child: ["sexual/minors"],
  sexual: ["sexual"],
  attack: ["harassment", "harassment/threatening", "hate", "hate/threatening"],
  gore: ["violence/graphic"],
  // Telling others how to do it is another one, and says nothing about who wrote it.
  self_harm: ["self-harm", "self-harm/intent"],
};

const field = (value: unknown, name: string): unknown =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>)[name] : undefined;

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function answerOf(found: unknown): Answer {
  const type = field(found, "type"),
    likely = field(found, "probability");
  if (type === "refusal") return "refused";
  // Rounded down, so 95 is never less than 0.95.
  return type === "predicate" && typeof likely === "number" && likely >= 0 && likely <= 1
    ? Math.floor(likely * 100)
    : "unread";
}

const MONEY = /^(?:credit_balance_exhausted|billing_not_active|insufficient_quota|\w+_(?:spend|usage)_limit_exceeded)$/;
/** Turned away at the door, so nothing ran and nothing is owed. */
const TURNED_AWAY = [401, 403, 404, 429];

/** The codes for a picture it couldn't open or fetch. Any other code about a picture may be a refusal. */
const CANT_OPEN =
  /^(?:(?:invalid_)?image_(?:parse_error|format|url|(?:file_)?too_(?:large|small)|file_not_found)|invalid_base64_image|(?:invalid|unsupported|empty|failed_to_download)_image(?:_\w+)?)$/;

/** What a reply that isn't an answer means. Both kinds of 429 look alike, so the code decides. Its message is never read. */
function failureOf(status: number, said: unknown, { pictures = [] }: Partial<Look>): "refused" | "unread" | Stopped {
  const words = (name: string) => String(field(field(said, "error"), name) ?? "");
  const code = words("code"),
    param = words("param");
  // 404 is a model this key can't use.
  if (status === 401 || status === 403 || status === 404) return "key";
  if (status === 429) return MONEY.test(code) || MONEY.test(words("type")) ? "money" : "later";
  if (status < 400 || status === 408 || status >= 500) return "later";
  // `invalid_prompt` can mean a block or a bad call, and a possible refusal is never read as anything less.
  if (/policy|moderation|safety/.test(code) || code === "invalid_prompt") return "refused";
  if (CANT_OPEN.test(code) || param === "file") return "unread";
  // Only a named part of our call is our mistake. `input` holds the pictures too, so with one in it that names no mistake.
  if (param && !/image/.test(code + param) && !(pictures.length && param.startsWith("input"))) return "mistake";
  // OpenAI may block a picture and not say so. One with no reason we know goes to the owner first. Words go to staff.
  return status === 400 && pictures.length ? "refused" : "unread";
}

export interface OpenAiOptions {
  /** The secret, which only root.ts reads. */
  key: string;
  /** Left out, the global `fetch`. A test passes its own, so nothing goes over the network. */
  fetch?: (input: string, init: RequestInit) => Promise<Response>;
  clock?: Clock;
}

export function createOpenAiLooker({ key, clock = realClock, ...options }: OpenAiOptions): Looker {
  // Called as a plain function: Workers refuse a `fetch` called as a method of another object.
  const send: NonNullable<OpenAiOptions["fetch"]> = options.fetch ?? fetch;

  /** Sends one call. Null is no answer in time, or none at all. */
  async function post(
    path: string,
    body: string | FormData,
    ms: number,
  ): Promise<{ status: number; said: unknown } | null> {
    const stop = new AbortController();
    let timer: unknown;
    const late = new Promise<null>(resolve => {
      timer = clock.setTimeout(() => {
        resolve(null);
        stop.abort();
      }, ms);
    });
    const answered = async () => {
      const answer = await send(API + path, {
        method: "POST",
        body,
        signal: stop.signal,
        // What a member wrote goes to this address and no other.
        redirect: "manual",
        // A form names its own type, with the line that parts it.
        headers: {
          Authorization: `Bearer ${key}`,
          ...(typeof body === "string" && { "Content-Type": "application/json" }),
          "User-Agent": "ruken",
        },
      });
      return { status: answer.status, said: parsed(await answer.text()) };
    };
    try {
      return await Promise.race([answered(), late]);
    } catch {
      return null;
    } finally {
      clock.clearTimeout(timer);
    }
  }

  return {
    name: "vendor",
    most,
    async look(look) {
      const reply = await post("/decisions", askedOf(look), waitMs(look));
      if (!reply) return { got: "later", costMicros: most(look) };
      const { status, said } = reply;
      if (status !== 200)
        return { got: failureOf(status, said, look), costMicros: TURNED_AWAY.includes(status) ? 0 : most(look) };
      const tokens = field(field(said, "usage"), "input_tokens"),
        answers = field(said, "answers");
      const costMicros =
        typeof tokens === "number" && Number.isSafeInteger(tokens) && tokens >= 0 ? microsOf(tokens) : most(look);
      if (!Array.isArray(answers)) return { got: "unread", costMicros };
      const to = (name: string) => answerOf(answers.find(one => field(one, "name") === name));
      return {
        got: "answers",
        answers: Object.fromEntries(look.questions.map(({ name }) => [name, to(name)])),
        costMicros,
      };
    },
    async glance(look) {
      // It takes one picture. A clip waits for a person.
      if (look.stills || look.pictures.length > 1) return { got: "unread" };
      const [picture] = look.pictures;
      const input = picture ? [{ type: "image_url", image_url: { url: addressOf(picture) } }] : look.wrote;
      const reply = await post(
        "/moderations",
        JSON.stringify({ model: "omni-moderation-latest", input }),
        waitMs(look),
      );
      if (!reply) return { got: "later" };
      if (reply.status !== 200) return { got: failureOf(reply.status, reply.said, look) };
      const results = field(reply.said, "results"),
        categories = Array.isArray(results) ? field(results[0], "categories") : undefined;
      if (typeof categories !== "object" || categories === null) return { got: "unread" };
      return {
        got: "flags",
        flags: FLAGS.filter(flag => CATEGORIES[flag].some(name => field(categories, name) === true)),
      };
    },
    async hear(sound) {
      const form = new FormData();
      form.set("model", "gpt-transcribe");
      form.set("response_format", "json");
      form.set("file", new File([new Uint8Array(sound.bytes)], "sound.m4a", { type: "audio/mp4" }));
      const reply = await post("/audio/transcriptions", form, HEAR_MS);
      if (!reply) return { got: "later", costMicros: most(sound) };
      const { status, said } = reply;
      if (status !== 200)
        return { got: failureOf(status, said, {}), costMicros: TURNED_AWAY.includes(status) ? 0 : most(sound) };
      const words = field(said, "text"),
        seconds = field(field(said, "usage"), "seconds");
      const costMicros =
        typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 0
          ? Math.ceil((seconds * MINUTE_MICROS) / 60)
          : most(sound);
      return typeof words === "string" && words.length <= MOST_SAID
        ? { got: "words", words: words.trim(), costMicros }
        : { got: "unread", costMicros };
    },
  };
}
