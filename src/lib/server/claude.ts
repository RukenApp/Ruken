// The only file that calls Claude. It answers people in the help chat (Slice 11b). What we sent and what Anthropic says about a failure
// stay in here: only the answer, its cost and "down" come out, so no log or error report can hold the rest.
import { realClock, type Clock } from "../machines/budget.ts";
import { PERSON_WHY, type HelpAsk, type Helped, type Helper, type PersonWhy } from "./helper.ts";

const API = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-haiku-5-5";
/** Room for its thinking and a short answer. */
const MOST_OUT = 3_000;
const WAIT_MS = 25_000;

/**
 * What tokens cost, in millionths of a dollar: $0.10 a million in and $0.50 out, five times that once a prompt is over 100,000. Keeping
 * the pages for the next call costs a quarter more, and reading them again a tenth. Read on 2026-12-25.
 */
function microsOf({ fresh, kept = 0, read = 0, out }: { fresh: number; kept?: number; read?: number; out: number }) {
  const times = fresh + kept + read > 100_000 ? 5 : 1;
  return Math.ceil(times * ((fresh + kept * 1.25 + read * 0.1) * 0.1 + out * 0.5));
}

const text = { type: "string" },
  none = { type: "null" },
  orNone = (one: object) => ({ anyOf: [one, none] });
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["words", "page", "person", "gist", "draft"],
  properties: {
    words: orNone(text),
    page: orNone(text),
    person: orNone({ type: "string", enum: PERSON_WHY }),
    gist: orNone(text),
    draft: orNone(text),
  },
};

const bodyOf = ({ rules, pages, about, said }: HelpAsk) =>
  JSON.stringify({
    model: MODEL,
    max_tokens: MOST_OUT,
    // The rules and the pages are the same for everyone, so Claude keeps them for the next call. What a person wrote comes after.
    system: [{ type: "text", text: rules + "\n\n" + JSON.stringify({ pages }), cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: JSON.stringify({ about, chat: said }) }],
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
  });

/** The most an ask can cost: one token for each byte, which no text goes over, all of it kept for the next call. */
const most = (ask: HelpAsk) =>
  microsOf({
    fresh: 0,
    kept: Buffer.byteLength(bodyOf(ask)) + Buffer.byteLength(JSON.stringify(SCHEMA)) + 2_000,
    out: MOST_OUT,
  });

const field = (value: unknown, name: string): unknown =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>)[name] : undefined;
function parsed(said: string): unknown {
  try {
    return JSON.parse(said);
  } catch {
    return undefined;
  }
}
const tokens = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;

/** What the call cost, by Anthropic's own count, or null when it doesn't say. */
function costOf(usage: unknown): number | null {
  const fresh = tokens(field(usage, "input_tokens")),
    out = tokens(field(usage, "output_tokens"));
  return fresh === null || out === null
    ? null
    : microsOf({
        fresh,
        out,
        kept: tokens(field(usage, "cache_creation_input_tokens")) ?? 0,
        read: tokens(field(usage, "cache_read_input_tokens")) ?? 0,
      });
}

const wordsOf = (value: unknown) =>
  value === null
    ? null
    : typeof value === "string"
      ? value.replaceAll("\0", "").trim().toWellFormed() || null
      : undefined;

function answerOf(said: unknown): Omit<Extract<Helped, { got: "said" }>, "got" | "costMicros"> | null {
  if (field(said, "stop_reason") !== "end_turn") return null;
  const blocks = field(said, "content");
  // It can think first, so the answer is found by its kind and not by its place.
  const answer = Array.isArray(blocks)
    ? parsed(
        blocks
          .filter(block => field(block, "type") === "text")
          .map(block => String(field(block, "text")))
          .join(""),
      )
    : undefined;
  const [words, page, gist, draft] = ["words", "page", "gist", "draft"].map(name => wordsOf(field(answer, name))),
    person = field(answer, "person");
  if (words === undefined || page === undefined || gist === undefined || draft === undefined) return null;
  return person === null || PERSON_WHY.includes(person as PersonWhy)
    ? { words, page, gist, draft, person: person as PersonWhy | null }
    : null;
}

export interface ClaudeOptions {
  /** The secret, which only root.ts reads. */
  key: string;
  /** Left out, the global `fetch`. A test passes its own, so nothing goes over the network. */
  fetch?: (input: string, init: RequestInit) => Promise<Response>;
  clock?: Clock;
}

export function createClaudeHelper({
  key,
  clock = realClock,
  ...options
}: ClaudeOptions): Extract<Helper, { name: "vendor" }> {
  // Called as a plain function: Workers refuse a `fetch` called as a method of another object.
  const send: NonNullable<ClaudeOptions["fetch"]> = options.fetch ?? fetch;
  return {
    name: "vendor",
    most,
    async help(ask) {
      const stop = new AbortController();
      let timer: unknown;
      const late = new Promise<null>(resolve => {
        timer = clock.setTimeout(() => {
          resolve(null);
          stop.abort();
        }, WAIT_MS);
      });
      const answered = async () => {
        const answer = await send(API, {
          method: "POST",
          body: bodyOf(ask),
          signal: stop.signal,
          // What a member wrote goes to this address and no other.
          redirect: "manual",
          headers: {
            "x-api-key": key,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
            "User-Agent": "ruken",
          },
        });
        return { status: answer.status, said: parsed(await answer.text()) };
      };
      try {
        const reply = await Promise.race([answered(), late]);
        if (!reply) return { got: "down", costMicros: most(ask) };
        // Turned away at the door, so nothing ran and nothing is owed.
        if ((reply.status >= 400 && reply.status < 500) || reply.status === 529) return { got: "down", costMicros: 0 };
        const costMicros = reply.status === 200 ? (costOf(field(reply.said, "usage")) ?? most(ask)) : most(ask),
          answer = reply.status === 200 ? answerOf(reply.said) : null;
        return answer ? { got: "said", ...answer, costMicros } : { got: "down", costMicros };
      } catch {
        return { got: "down", costMicros: most(ask) };
      } finally {
        clock.clearTimeout(timer);
      }
    },
  };
}
