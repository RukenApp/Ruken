import type { Auth } from "./auth.ts";

// Where better-auth's phone plugin keeps its codes, in `Verification.identifier`. It exports neither name, so they are written down
// once, here: an update that changes them fails the tests of "Is it you?" and of a deleted account's codes.

const resetKey = (name: string) => `phone-number-reset-${name}`;
/** Every place a code for this number or address can be. */
export const codeKeys = (name: string) => [`phone-number-otp-${name}`, resetKey(name)];

/** The phone plugin's `allowedAttempts`. */
export const CODE_TRIES = 3;

/**
 * Checks and uses up a reset code without changing the password, for someone who is signed in. The plugin does that only for a
 * sign-up code (`consumePhoneNumberOTP`), so this does the same for a reset code: whoever takes the row first is the only one it can be
 * right for, and a wrong code puts it back with one more try counted.
 */
export async function useResetCode(auth: Auth, name: string, code: string): Promise<"ok" | "wrong" | "many" | "old"> {
  const { internalAdapter } = await auth.$context,
    identifier = resetKey(name);
  // better-auth deletes a code that has run out as it looks, and still answers with it.
  const kept = await internalAdapter.findVerificationValue(identifier);
  if (!kept || kept.expiresAt.getTime() < Date.now()) return "old";
  const row = await internalAdapter.consumeVerificationValue(identifier);
  if (!row) return "wrong";
  const [right, tries] = row.value.split(":");
  const used = Number(tries ?? 0);
  if (used >= CODE_TRIES) return "many";
  if (right === code) return "ok";
  // A code asked for since then stands, and this one is not put back over it.
  if (!(await internalAdapter.findVerificationValue(identifier)))
    await internalAdapter.createVerificationValue({
      identifier,
      value: `${right}:${used + 1}`,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
    });
  return "wrong";
}
