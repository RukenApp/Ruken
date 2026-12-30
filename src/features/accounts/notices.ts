import { mailFailureCode, type Mailer, type MailMessage } from "../../lib/server/mail.ts";
import { codeLook, lookOf } from "../../lib/server/mail-look.ts";
import { TextError, textFailureCode, type Texter } from "../../lib/server/text.ts";
import { isEmail } from "./email.ts";

/** One thing to tell an account's owner. `body` is the text as it is texted; the email says the same under `subject`. */
export interface Notice {
  subject: string;
  body: string;
  /** What the email's button says. Without it, the button shows the address. */
  button?: string;
  /** The numbers the email shows big. */
  code?: string;
  language?: string;
}

/** One of the messages, about this: the site's address, or a code. */
export const said = (
  { subject, body, button }: { subject: string; body: (about: string) => string; button?: string },
  about: string,
  language?: string,
): Notice => ({ subject, body: body(about), button, language });

/** A text opens with who it is from. An email already says that, so its first word opens it. */
export function noticeMail(to: string, { subject, body, button, code, language }: Notice): MailMessage {
  const text = body.replace(/^Ruken: (.)/, (_, first: string) => first.toUpperCase());
  return { to, subject, text, look: { ...(code ? codeLook(text, code) : lookOf(subject, text, button)), language } };
}

/** Tells one number or address. */
export async function sendNotice(
  { texter, mailer }: { texter: Pick<Texter, "send">; mailer: Mailer },
  to: string,
  notice: Notice,
): Promise<boolean> {
  return isEmail(to)
    ? mailer.send(noticeMail(to, notice))
    : (await texter.send({ to, line: "account", body: notice.body })).sent;
}

/** A failed send's code, for a log. Neither kind holds the number or the address. */
export const sendFailureCode = (error: unknown): string =>
  error instanceof TextError ? textFailureCode(error) : mailFailureCode(error);
