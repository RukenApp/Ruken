import { timedFetch } from "../../lib/machines/budget.ts";
import { send } from "../../lib/send.ts";
import type { LimitKind } from "./ports.ts";

export type Change = { kind: LimitKind; on: boolean };

export async function changeLimit(handle: string, { kind, on }: Change, key: string) {
  const response = await send(`/api/people/${handle}/${kind}`, { method: "PUT", id: key, body: { on } }, timedFetch);
  if (!response.ok || (await response.json()).on !== on) throw new Error();
}
