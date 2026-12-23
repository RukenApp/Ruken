// The only file that calls OpenAI (AI moderation spec, sections 8 and 9). It asks the Decisions API our questions, and the free
// checker when there is no money. What we sent and what OpenAI says in words stay in here: only numbers and the kind of failure
// come out, so no log or error report can hold the rest.
import { realClock, type Clock } from "../machines/budget.ts";
import { FLAGS, type Answer, type Flag, type Look, type Looker, type Picture, type Stopped } from "./looker.ts";

const API = "https://api.openai.com/v1";

/** A millionth of a dollar buys 10 tokens in: $0.10 a million, read on 2026-12-23. The answers are free. */
const TOKENS_A_MICRO = 10;
/** The most a picture can count for. At `high` detail OpenAI stops at 3,000, and a clip's small still is under 240. */
const PICTURE_TOKENS = 5_000, STILL_TOKENS = 300;

const isClip = ({ pictures }: Look) => pictures.length > 1;
const waitMs = (look: Look) => isClip(look) ? 20_000 : look.pictures.length ? 15_000 : 8_000;

const addressOf = ({ bytes, contentType }: Picture) => `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}`;

const askedOf = ({ rules, wrote, around, pictures, questions }: Look) => JSON.stringify({
  model: "gpt-6-luna",
  input: [
    { role: "developer", content: rules },
    { role: "user", content: [
      { type: "input_json", data: { wrote, around } },
      ...pictures.map(picture => ({ type: "input_image", image_url: addressOf(picture), detail: "high" })),
    ] },
  ],
  questions: questions.map(({ name, ask }) => ({ type: "predicate", name, instructions: ask })),
  // With no breakpoint named, nothing is cached. OpenAI's default keeps the start of each call and charges a quarter more for it.
  prompt_cache_options: { mode: "explicit" },
});

/** The most a look can cost: one token for each byte of words, which no text goes over, and the most its pictures count for. */
function most(look: Look): number {
  const words = Buffer.byteLength(askedOf({ ...look, pictures: [] }));
  return Math.ceil((words + look.pictures.length * (isClip(look) ? STILL_TOKENS : PICTURE_TOKENS)) / TOKENS_A_MICRO);
}

/** What OpenAI's free checker calls each harm. It has no word for a scam or for private details. */
const CATEGORIES: Readonly<Record<Flag, readonly string[]>> = {
  child: ["sexual/minors"],
  sexual: ["sexual"],
  attack: ["harassment", "harassment/threatening", "hate", "hate/threatening"],
  gore: ["violence/graphic"],
};

const field = (value: unknown, name: string): unknown =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>)[name] : undefined;

function parsed(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}

function answerOf(found: unknown): Answer {
  const type = field(found, "type"), likely = field(found, "probability");
  if (type === "refusal") return "refused";
  // Rounded down, so 95 is never less than 0.95.
  return type === "predicate" && typeof likely === "number" && likely >= 0 && likely <= 1 ? Math.floor(likely * 100) : "unread";
}

const MONEY = /^(?:credit_balance_exhausted|billing_not_active|insufficient_quota|\w+_(?:spend|usage)_limit_exceeded)$/;
/** Turned away at the door, so nothing ran and nothing is owed. */
const TURNED_AWAY = [401, 403, 404, 429];

/** What a reply that isn't an answer means. Both kinds of 429 look alike, so the code decides. Its message is never read. */
function failureOf(status: number, said: unknown): "refused" | "unread" | Stopped {
  const words = (name: string) => String(field(field(said, "error"), name) ?? "");
  const code = words("code"), param = words("param");
  // 404 is a model this key can't use.
  if (status === 401 || status === 403 || status === 404) return "key";
  if (status === 429) return MONEY.test(code) || MONEY.test(words("type")) ? "money" : "later";
  if (status < 400 || status === 408 || status >= 500) return "later";
  // `invalid_prompt` can mean a block or a bad call, and a possible refusal is never read as anything less.
  if (/policy|moderation|safety/.test(code) || code === "invalid_prompt") return "refused";
  // A picture it can't open, or no word on what was wrong: a person looks. Only a named part of our call is our mistake.
  return /image/.test(code + param) || !param ? "unread" : "mistake";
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
  async function post(path: string, body: string, ms: number): Promise<{ status: number; said: unknown } | null> {
    const stop = new AbortController();
    let timer: unknown;
    const late = new Promise<null>(resolve => { timer = clock.setTimeout(() => { resolve(null); stop.abort(); }, ms); });
    const answered = async () => {
      const answer = await send(API + path, {
        method: "POST", body, signal: stop.signal,
        // What a member wrote goes to this address and no other.
        redirect: "manual",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "User-Agent": "ruken" },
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
      if (status !== 200) return { got: failureOf(status, said), costMicros: TURNED_AWAY.includes(status) ? 0 : most(look) };
      const tokens = field(field(said, "usage"), "input_tokens"), answers = field(said, "answers");
      const costMicros = typeof tokens === "number" && Number.isSafeInteger(tokens) && tokens >= 0 ? Math.ceil(tokens / TOKENS_A_MICRO) : most(look);
      if (!Array.isArray(answers)) return { got: "unread", costMicros };
      const to = (name: string) => answerOf(answers.find(one => field(one, "name") === name));
      return { got: "answers", answers: Object.fromEntries(look.questions.map(({ name }) => [name, to(name)])), costMicros };
    },
    async glance(look) {
      // It takes one picture. A clip waits for a person.
      if (isClip(look)) return { got: "unread" };
      const [picture] = look.pictures;
      const input = picture ? [{ type: "image_url", image_url: { url: addressOf(picture) } }] : look.wrote;
      const reply = await post("/moderations", JSON.stringify({ model: "omni-moderation-latest", input }), waitMs(look));
      if (!reply) return { got: "later" };
      if (reply.status !== 200) return { got: failureOf(reply.status, reply.said) };
      const results = field(reply.said, "results"), categories = Array.isArray(results) ? field(results[0], "categories") : undefined;
      if (typeof categories !== "object" || categories === null) return { got: "unread" };
      return { got: "flags", flags: FLAGS.filter(flag => CATEGORIES[flag].some(name => field(categories, name) === true)) };
    },
  };
}
