import { timedFetch } from "../../lib/machines/budget.ts";
import { send } from "../../lib/send.ts";

/** Turns the alerts of one kind on or off. It throws when the answer isn't clear, and the switch goes back. */
export async function saveAlert(kind: string, on: boolean, id: string): Promise<boolean> {
  const response = await send("/api/inbox/alerts", { method: "PUT", id, body: { kind, on } }, timedFetch);
  if (response.status !== 200) throw new Error("Alert save failed");
  const result = (await response.json()) as { on?: unknown };
  if (typeof result.on !== "boolean") throw new Error("Invalid alert response");
  return result.on;
}
