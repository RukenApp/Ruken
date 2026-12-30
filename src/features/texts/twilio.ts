import { createHmac, timingSafeEqual } from "node:crypto";
import type { TextLine } from "../../lib/server/text.ts";

const MOST_BYTES = 16_384;
// Twilio's own words for each (https://www.twilio.com/docs/messaging/tutorials/advanced-opt-out). It answers them itself.
const STOP = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "REVOKE", "OPTOUT"]);
const START = new Set(["START", "UNSTOP", "YES"]);

export interface TextIn {
  from: string;
  line: TextLine;
  says: "stop" | "start" | "other";
}

/** What Twilio signs: the address it called, then each field's name and value, in the order of the names. */
export function twilioSignature(token: string, url: string, fields: URLSearchParams) {
  const signed = [...new Set(fields.keys())]
    .sort()
    .map(name => name + [...new Set(fields.getAll(name))].sort().join(""))
    .join("");
  return createHmac("sha1", token)
    .update(url + signed)
    .digest("base64");
}

/** A text someone sent to one of our numbers. Null when Twilio didn't sign it, and nothing in it is read before that. */
export async function textIn(
  request: Request,
  { signingToken, services }: { signingToken: string; services: Record<TextLine, string> },
): Promise<TextIn | null> {
  const signature = request.headers.get("x-twilio-signature");
  if (!signingToken || !signature || Number(request.headers.get("content-length")) > MOST_BYTES) return null;
  const body = await request.text();
  if (body.length > MOST_BYTES) return null;
  const fields = new URLSearchParams(body);
  const [given, ours] = [signature, twilioSignature(signingToken, request.url, fields)].map(text => Buffer.from(text));
  if (given!.length !== ours!.length || !timingSafeEqual(given!, ours!)) return null;
  const word = (fields.get("OptOutType") || fields.get("Body") || "")
    .trim()
    .replace(/[.!]+$/, "")
    .toUpperCase();
  return {
    from: fields.get("From") ?? "",
    line: fields.get("MessagingServiceSid") === services.account ? "account" : "news",
    says: STOP.has(word) ? "stop" : START.has(word) ? "start" : "other",
  };
}
