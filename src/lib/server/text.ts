// Every text Ruken sends goes through the Texter, never straight to Twilio, so a test can capture the text
// and the text service can change without touching sign-in. It sits beside the Mailer (mail.ts).
import { waitBudget } from "../machines/budget.ts";

export type TextLine = "account" | "news";

export interface TextMessage {
  to: string;
  line: TextLine;
  body: string;
}

export type TextResult = { sent: true; providerId: string } | { sent: false; why: "allowlist" | "made_up" | "off" };

export interface Texter {
  send(message: TextMessage): Promise<TextResult>;
  /** Texts a sign-in code through Twilio Verify, in its own words for that language. The code is ours: better-auth made it and will check it. */
  sendCode(number: string, code: string, language?: string): Promise<TextResult>;
  /** Tells Verify the number's code was used. Never throws. */
  codeUsed(number: string): Promise<void>;
  /** Whether the number changed hands since that day, where Twilio can say. Never throws. */
  changedHands(number: string, since: Date): Promise<"yes" | "no" | "cannot_say">;
}

export interface TwilioTexterOptions {
  accountSid: string;
  /** An API key (SK…) and its secret, not the account's auth token. */
  apiKey: string;
  apiSecret: string;
  /** The two Messaging Services (MG…), one for each line. */
  services: Record<TextLine, string>;
  /** The Verify service (VA…) that carries sign-in codes. */
  verifyService: string;
  /** Where Twilio reports a text's delivery. Set from the branch that builds that address. */
  statusCallback?: string;
  /**
   * TEXT_ALLOWLIST: comma-separated numbers. When set, only these are texted, so a test environment with
   * real-looking accounts cannot text strangers. Unset or empty texts anyone.
   */
  allowlist: string | undefined;
  /** Where Twilio's APIs are. Left out, Twilio's own. The journeys point them at a stand-in on this machine. */
  apiBase?: string;
  lookupBase?: string;
  verifyBase?: string;
  /** Left out, the global `fetch`. A test passes its own, so nothing goes over the network. */
  fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  /** Where `codeUsed`'s swallowed failures go, as `textFailureCode`. */
  log?: (line: string) => void;
}

/**
 * A failed send. `responseCode` is Twilio's HTTP status and `twilioCode` the `code` in its answer, which is all a
 * log needs: Twilio's own words can name the number.
 */
export class TextError extends Error {
  readonly code = "TWILIO";
  readonly responseCode: number;
  readonly twilioCode: number | null;

  constructor(responseCode: number, twilioCode: number | null) {
    super(`Twilio answered ${String(responseCode)}`);
    this.name = "TextError";
    this.responseCode = responseCode;
    this.twilioCode = twilioCode;
  }
}

/** Twilio was never asked, because this Worker has no Twilio settings. It reads as Twilio's own 503 to anyone who doesn't look. */
export class TextNotSetUp extends TextError {
  constructor() {
    super(503, null);
    this.name = "TextNotSetUp";
  }
}

/**
 * What a failed send is logged as, like "TWILIO 400 21610". Never an error's message: it can name the number
 * or hold the code. Logs carry no phone numbers and no codes.
 */
export function textFailureCode(error: unknown): string {
  if (error instanceof Error && error.name === "TimeoutError") return "TWILIO no answer in time";
  if (!(error instanceof TextError)) return "unknown error";
  return [error.code, error.responseCode, error.twilioCode].filter(part => part !== null).join(" ");
}

/**
 * Twilio's answers about the one number (https://www.twilio.com/docs/api/errors): it isn't one, it can't get texts, it said STOP, it was
 * asked for too many codes or two at once, or its country or its first digits are blocked. Every other answer, a 400 too, is about us.
 */
const ONLY_THIS_NUMBER = [21211, 21214, 21610, 21614, 60200, 60203, 60205, 60212, 60410, 60605];
const onlyThisText = (error: unknown) =>
  error instanceof TextError && error.twilioCode !== null && ONLY_THIS_NUMBER.includes(error.twilioCode);

/**
 * While phone sign-in and texts are off (src/lib/hidden.ts), nobody is texted and Twilio is asked nothing. Every number reads as one that
 * changed hands, so a code for an account that joined with a phone goes to its email (changed-hands.ts).
 */
export const offTexter: Texter = {
  send: () => Promise.resolve({ sent: false, why: "off" }),
  sendCode: () => Promise.resolve({ sent: false, why: "off" }),
  codeUsed: () => Promise.resolve(),
  changedHands: () => Promise.resolve("yes"),
};

/**
 * The same Texter, but `report` hears when texts as a whole have stopped: Twilio refuses our key, the account is out of money or the
 * service is down. It gets a sentence with the failure's code, never a number. Whoever sent the text still gets the error.
 * A text that a phone company drops later is no failure here: Twilio had already said yes to it.
 */
export function watchedTexter(texter: Texter, report: (problem: Error) => void): Texter {
  const watched =
    <Arguments extends unknown[], Result>(send: (...given: Arguments) => Promise<Result>) =>
    async (...given: Arguments) => {
      try {
        return await send(...given);
      } catch (error) {
        if (!onlyThisText(error)) report(new Error(`Texts aren't going out: ${textFailureCode(error)}`));
        throw error;
      }
    };
  return { ...texter, send: watched(texter.send), sendCode: watched(texter.sendCode) };
}

/**
 * North American numbers of the form +1 ··· 555 01·· are kept for fiction. Seeded accounts get them, and the
 * Texter never texts them. It lives here and not in a feature because `src/lib/` imports no feature.
 */
export function isMadeUpNumber(number: string): boolean {
  return /^\+1\d{3}55501\d\d$/.test(number);
}

function parseAllowlist(value: string | undefined): Set<string> | null {
  const numbers = (value ?? "")
    .split(",")
    .map(number => number.trim())
    .filter(number => number !== "");
  return numbers.length === 0 ? null : new Set(numbers);
}

async function twilioCodeOf(answer: Response): Promise<number | null> {
  try {
    const body: unknown = await answer.json();
    const code = (body as { code?: unknown } | null)?.code;
    return typeof code === "number" ? code : null;
  } catch {
    return null;
  }
}

async function failed(answer: Response): Promise<TextError> {
  return new TextError(answer.status, await twilioCodeOf(answer));
}

/** Texts through Twilio's HTTP API with one `fetch` each: a Worker needs no library for that. */
export function createTwilioTexter(options: TwilioTexterOptions): Texter {
  const allowed = parseAllowlist(options.allowlist);
  // Kept in a constant and called as a plain function: Workers refuse a `fetch` called as a method of
  // another object ("Illegal invocation").
  const call = (url: string, init: RequestInit) => {
    if (
      !options.accountSid ||
      !options.apiKey ||
      !options.apiSecret ||
      !options.verifyService ||
      !options.services.account ||
      !options.services.news
    )
      throw new TextNotSetUp();
    // One that never answers would hold whoever waits, and in the hourly job everything after it.
    return (options.fetch ?? fetch)(url, { signal: waitBudget(), ...init });
  };
  const apiBase = options.apiBase ?? "https://api.twilio.com";
  const lookupBase = options.lookupBase ?? "https://lookups.twilio.com";
  const verifyBase = options.verifyBase ?? "https://verify.twilio.com";
  const log = options.log ?? (() => undefined);
  const authorization = `Basic ${btoa(`${options.apiKey}:${options.apiSecret}`)}`;
  const verifications = `${verifyBase}/v2/Services/${options.verifyService}/Verifications`;

  function refusal(number: string): { sent: false; why: "allowlist" | "made_up" } | null {
    if (isMadeUpNumber(number)) return { sent: false, why: "made_up" };
    if (allowed !== null && !allowed.has(number)) return { sent: false, why: "allowlist" };
    return null;
  }

  function post(url: string, fields: Record<string, string>): Promise<Response> {
    return call(url, {
      method: "POST",
      headers: { Authorization: authorization, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    });
  }

  /** Verify takes the number where a verification's id goes. */
  const verificationOf = (number: string): string => `${verifications}/${encodeURIComponent(number)}`;

  return {
    async send(message) {
      const refused = refusal(message.to);
      if (refused !== null) return refused;
      const fields: Record<string, string> = {
        To: message.to,
        Body: message.body,
        MessagingServiceSid: options.services[message.line],
      };
      if (options.statusCallback !== undefined) fields.StatusCallback = options.statusCallback;
      const answer = await post(`${apiBase}/2010-04-01/Accounts/${options.accountSid}/Messages.json`, fields);
      if (!answer.ok) throw await failed(answer);
      const { sid }: { sid: string } = await answer.json();
      return { sent: true, providerId: sid };
    },

    async sendCode(number, code, language = "en") {
      const refused = refusal(number);
      if (refused !== null) return refused;
      // A second code for the same number must replace the first, and Verify keeps the open one until it is
      // closed. A 404 only means none was open.
      const cancel = await post(verificationOf(number), { Status: "canceled" });
      if (!cancel.ok && cancel.status !== 404) throw await failed(cancel);
      const verification = { To: number, Channel: "sms", CustomCode: code };
      // In English, Twilio goes on picking the words by the number's country, as it does when nothing is asked for.
      let answer = await post(
        verifications,
        language === "en" ? verification : { ...verification, Locale: language === "zh-Hans" ? "zh-CN" : language },
      );
      // A language Verify doesn't have is a 404, and nothing went.
      if (answer.status === 404 && language !== "en") answer = await post(verifications, verification);
      if (!answer.ok) throw await failed(answer);
      const { sid }: { sid: string } = await answer.json();
      return { sent: true, providerId: sid };
    },

    async codeUsed(number) {
      if (refusal(number) !== null) return;
      try {
        const answer = await post(verificationOf(number), { Status: "approved" });
        // 404: no verification is open (the code went by email, or it had run out). Nothing to close.
        if (!answer.ok && answer.status !== 404) log(textFailureCode(await failed(answer)));
      } catch (error) {
        log(textFailureCode(error));
      }
    },

    async changedHands(number, since) {
      // Twilio can say only for United States numbers.
      if (!number.startsWith("+1")) return "cannot_say";
      try {
        const day = since.toISOString().slice(0, 10).replaceAll("-", "");
        const url =
          `${lookupBase}/v2/PhoneNumbers/${encodeURIComponent(number)}` +
          `?Fields=reassigned_number&LastVerifiedDate=${day}`;
        const answer = await call(url, { method: "GET", headers: { Authorization: authorization } });
        if (!answer.ok) return "cannot_say";
        const body: { reassigned_number?: { is_number_reassigned?: unknown } } = await answer.json();
        const said = body.reassigned_number?.is_number_reassigned;
        return said === "yes" || said === "no" ? said : "cannot_say";
      } catch {
        return "cannot_say";
      }
    },
  };
}

export interface FakeTexter extends Texter {
  last(number: string): { body: string; code?: string } | null;
}

export function createFakeTexter(): FakeTexter {
  const messages = new Map<string, { body: string; code?: string }>();
  function keep(number: string, message: { body: string; code?: string }): Promise<TextResult> {
    if (!isMadeUpNumber(number)) return Promise.resolve({ sent: false, why: "allowlist" });
    messages.set(number, message);
    return Promise.resolve({ sent: true, providerId: crypto.randomUUID() });
  }
  return {
    send: ({ to, body }) => keep(to, { body }),
    sendCode: (number, code) => keep(number, { body: code, code }),
    codeUsed(number) {
      if (messages.get(number)?.code) messages.delete(number);
      return Promise.resolve();
    },
    changedHands: () => Promise.resolve("no"),
    last: number => messages.get(number) ?? null,
  };
}
