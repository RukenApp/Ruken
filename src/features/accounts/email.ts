import { z } from "zod";

// An email address, written one way, beside the phone number (phone.ts). People sign in with either, so everything that
// takes "a number" to sign in with takes an address there too: a number is E.164 and never holds an "@", so the two can't
// be mistaken for each other, and one address, like one number, is one account.

/** What somebody signs in with, once they have proved it: a number, an address, or both. */
export interface SignsInWith {
  phoneNumber: string | null;
  email: string | null;
}

export const isEmail = (name: string): boolean => name.includes("@");

/** Kept for examples (RFC 2606), so nothing sent there reaches anyone. Previews and tests take no other address. */
export const isMadeUpEmail = (email: string): boolean => email.endsWith("@example.com");

/**
 * The typed address, trimmed and in lower case, or null when it can't be one. The stand-in addresses that better-auth needs
 * for people who joined with a number end in `.invalid`, so nobody can sign in with one.
 */
export function typedEmail(typed: string, production: boolean): string | null {
  const email = typed.trim().toLowerCase();
  if (email.length > 254 || email.endsWith(".invalid") || !z.email().safeParse(email).success) return null;
  return production || isMadeUpEmail(email) ? email : null;
}

/**
 * The inbox behind an address. One inbox has endless spellings: anything after a "+", and at Gmail any dots too. Bans, the
 * codes one inbox can be sent and a teen's own address look at the inbox, so another spelling doesn't get around them. Signing in, and
 * whether an account has an address, use it as typed.
 */
export function inboxOf(email: string): string {
  const at = email.lastIndexOf("@"),
    host = email.slice(at + 1).replace(/^googlemail\.com$/, "gmail.com");
  const name = email.slice(0, at).replace(/(?<=.)\+.*$/, "");
  return `${host === "gmail.com" ? name.replaceAll(".", "") : name}@${host}`;
}

/** An address as Settings shows it to its owner: "ro•••@example.com". */
export function maskedEmail(email: string): string {
  const at = email.lastIndexOf("@");
  return email.slice(0, at > 2 ? 2 : 1) + "•••" + email.slice(at);
}

/** The person's proved ways in. An address that isn't verified is a stand-in, and says nothing about them. */
export const signsInWith = (user: {
  phoneNumber: string | null;
  email: string;
  emailVerified: boolean;
}): SignsInWith => ({ phoneNumber: user.phoneNumber, email: user.emailVerified ? user.email : null });

export const namesOf = ({ phoneNumber, email }: SignsInWith): string[] =>
  [phoneNumber, email].filter(name => name !== null);
