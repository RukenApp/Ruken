import { isAdultOn } from "../accounts/accounts.ts";
import type { Clock } from "../../lib/clock.ts";
import type { Friend } from "./ports.ts";

export function friendFace(
  { handle, name, photoKey, adultOn }: Friend & { adultOn: Date | null },
  clock: Clock,
): Friend {
  return { name, handle, photoKey: isAdultOn(adultOn, clock) ? photoKey : null };
}
