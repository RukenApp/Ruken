import { typedNumber } from "../accounts/accounts.ts";

export const GAME_STAFF_ROLES = ["owner", "head_curator", "curator"] as const;

export const mayCheck = (roles: readonly string[]) => GAME_STAFF_ROLES.some(role => roles.includes(role));
export const mayReadReports = (roles: readonly string[]) => mayCheck(roles) || roles.includes("moderator");

// Like the original command, assume +1 unless the number includes an international prefix.
export function ownerPhone(phone: string) {
  const cleaned = phone.replace(/[\s\-.()]/g, "").replace(/^(011|00)/, "+");
  if (!cleaned.startsWith("+") || cleaned.startsWith("+1")) return typedNumber("US", cleaned);
  return /^\+[2-9]\d{7,14}$/.test(cleaned) ? cleaned : null;
}
