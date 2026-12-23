import { systemClock } from "../../../lib/clock.ts";
import { refundAsks } from "./asks.ts";
import type { DeskView } from "./desk.browser.ts";
import type { Access } from "./shell.ts";

/** Everyone on staff has a Desk. Money has no Safety room, and Read only with the Money tick can't open an account either. */
export async function deskRoom(access: Access): Promise<DeskView> {
  const asks = await refundAsks(access);
  return { now: systemClock.epochMs(), asks: asks.filter(({ seat }) => seat === "second" || seat === "alone") };
}
