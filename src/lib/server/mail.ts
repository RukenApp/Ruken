// Every mail Ruken sends goes through the Mailer, never straight to a mail service, so a test can
// capture the mail and the mail service can change without touching sign-in.

import { waitBudget } from "../machines/budget.ts";
import { lookOf, mailHtml, type MailLook } from "./mail-look.ts";

export interface MailMessage {
  to: string;
  subject: string;
  /** The whole mail in plain words, for an app or a person that reads no colours. */
  text: string;
  /** The same as Ruken draws it, under the subject. Left out, it's made from the words. */
  look?: MailLook;
  /** For news, which they can stop with one press: the address their mail app calls when they do (RFC 8058). */
  stopAt?: string;
}

export interface Mailer {
  /** Sends the message. False when MAIL_ALLOWLIST kept it from being sent. */
  send(message: MailMessage): Promise<boolean>;
}

export interface ResendMailerOptions {
  /** RESEND_API_KEY. */
  apiKey: string;
  from: string;
  /** The site its name and its small print lead to. */
  site?: string;
  /**
   * MAIL_ALLOWLIST: comma-separated addresses. When set, only these get mail, so a test environment
   * with real-looking accounts cannot email strangers. Unset or empty sends to anyone.
   */
  allowlist: string | undefined;
  /**
   * Where Resend's API is. Left out, Resend's own. The journeys point it at a stand-in on this machine
   * (tests/browser/support/fake-mail-server.ts) so they can read the mail the site sends.
   */
  apiBase?: string;
  /** Left out, the global `fetch`. A test passes its own, so nothing goes over the network. */
  fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

/**
 * A failed send. `code` names the service, `responseCode` is its HTTP status and `reason` the service's own short name for
 * what went wrong, which is all a log needs: the rest of its answer can name the address, so it is never kept.
 */
export class MailError extends Error {
  readonly code: string;
  readonly responseCode: number;
  readonly reason: string | null;

  constructor(message: string, code: string, responseCode: number, reason: string | null = null) {
    super(message);
    this.name = "MailError";
    this.code = code;
    this.responseCode = responseCode;
    this.reason = reason;
  }
}

/**
 * Sends mail through Resend's HTTP API (https://resend.com/docs/api-reference/emails/send-email). A
 * Worker cannot open an SMTP connection, and one `fetch` needs no library.
 */
export function createResendMailer(options: ResendMailerOptions): Mailer {
  const allowed = parseAllowlist(options.allowlist);
  // Kept in a constant and called as a plain function: Workers refuse a `fetch` called as a method of
  // another object ("Illegal invocation").
  const send = options.fetch ?? fetch;
  const emailsUrl = `${options.apiBase ?? "https://api.resend.com"}/emails`;
  return {
    async send(message) {
      if (!options.apiKey || !options.from) throw new MailError("Mail unavailable", "RESEND", 503);
      if (allowed !== null && !allowed.has(message.to.trim().toLowerCase())) return false;
      const answer = await send(emailsUrl, {
        method: "POST",
        // One that never answers would hold whoever waits, and in the hourly job everything after it.
        signal: waitBudget(),
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          "Content-Type": "application/json",
          // Resend answers 403 ("error 1010") to a request with no User-Agent.
          "User-Agent": "ruken",
        },
        body: JSON.stringify({
          from: options.from,
          to: [message.to],
          subject: message.subject,
          ...(message.stopAt && {
            headers: {
              "List-Unsubscribe": `<${message.stopAt}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          }),
          text: message.text,
          html: mailHtml(
            options.site ?? "https://ruken.io",
            message.subject,
            message.look ?? lookOf(message.subject, message.text),
          ),
        }),
      });
      if (!answer.ok)
        throw new MailError(
          `Resend answered ${String(answer.status)}`,
          "RESEND",
          answer.status,
          await reasonOf(answer),
        );
      return true;
    },
  };
}

/** What a refusal's reason ends with when Resend's sentence says the `to` field is wrong. */
const TO_FIELD = " to";

/**
 * Resend's name for the problem, like "daily_quota_exceeded", and whether it's the address the mail goes to. A name in another form
 * is left out, in case it holds an address.
 */
async function reasonOf(answer: Response): Promise<string | null> {
  try {
    const { name, message } = (await answer.json()) as { name?: unknown; message?: unknown };
    if (typeof name !== "string" || !/^[a-z_]{1,60}$/.test(name)) return null;
    return typeof message === "string" && message.includes("`to`") ? name + TO_FIELD : name;
  } catch {
    return null;
  }
}

/**
 * What a failed send is logged as: the error's code, the service's reply status and its name for the problem, like
 * "RESEND 429 daily_quota_exceeded".
 * Never the error's message from a library: it can carry the service's reply, and a refused recipient's
 * reply names the address. Logs carry no email addresses.
 */
export function mailFailureCode(error: unknown): string {
  if (typeof error !== "object" || error === null) return "unknown error";
  if (error instanceof Error && error.name === "TimeoutError") return "RESEND no answer in time";
  const { code, responseCode, reason } = error as { code?: unknown; responseCode?: unknown; reason?: unknown };
  const parts = [code, responseCode, reason]
    .filter(part => typeof part === "string" || typeof part === "number")
    .map(String);
  return parts.length === 0 ? "unknown error" : parts.join(" ");
}

/** Refused because of the address it goes to, so another mail may still go. Resend answers a wrong key or a wrong sender with the same status. */
export const onlyThisMail = (error: unknown) =>
  error instanceof MailError && [400, 422].includes(error.responseCode) && error.reason?.endsWith(TO_FIELD) === true;

/**
 * The same Mailer, but `report` hears when mail as a whole has stopped: the day's mails are used up, the key is refused or the service
 * is down. It gets a sentence with the failure's code, never an address. Whoever sent the mail still gets the error.
 */
export function watchedMailer(mailer: Mailer, report: (problem: Error) => void): Mailer {
  return {
    async send(message) {
      try {
        return await mailer.send(message);
      } catch (error) {
        if (!onlyThisMail(error)) report(new Error(`Emails aren't going out: ${mailFailureCode(error)}`));
        throw error;
      }
    },
  };
}

function parseAllowlist(value: string | undefined): Set<string> | null {
  const addresses = (value ?? "")
    .split(",")
    .map(address => address.trim().toLowerCase())
    .filter(address => address !== "");
  return addresses.length === 0 ? null : new Set(addresses);
}

export interface FakeMailer extends Mailer {
  /** The last mail to an address, with its code when it has one, as the made-up texts have. */
  last(email: string): { subject: string; body: string; code?: string } | null;
}

/** For previews and tests: keeps the last mail to each made-up address (example.com), and sends nothing. */
export function createFakeMailer(): FakeMailer {
  const mails = new Map<string, MailMessage>();
  return {
    send(message) {
      if (!message.to.endsWith("@example.com")) return Promise.resolve(false);
      mails.set(message.to, message);
      return Promise.resolve(true);
    },
    last(email) {
      const mail = mails.get(email);
      if (!mail) return null;
      const code = /\b\d{6}\b/.exec(mail.text)?.[0];
      return { subject: mail.subject, body: mail.text, ...(code && { code }) };
    },
  };
}

export function createSinkMailer(): Mailer {
  return { send: () => Promise.resolve(true) };
}
