import type { Choices } from "../shell/consent.ts";
import type { TeamRole } from "./teams.ts";
import { timedFetch } from "../../lib/machines/budget.ts";

export const sections = [
  "name",
  "phone",
  "email",
  "password",
  "devices",
  "membership",
  "cookies",
  "language",
  "delete",
  "feed",
  "video",
  "people",
  "friends",
  "texts",
  "emails",
] as const;
export type Section = (typeof sections)[number];
export type Device = "phone" | "tablet" | "computer";
export interface Devices {
  sessions: { id: string; current: boolean; device: Device; place: string; when: Date }[];
  computers: { id: string; name: string; lastUsedAt: Date }[];
}
export interface Settings {
  name: string;
  handle: string;
  /** What else a new address changes for them, in words. */
  addressNote?: string;
  /** The last four numbers of their phone, or empty for someone who has none here. */
  ending: string;
  /** The email they sign in with, mostly hidden, or empty for someone who has none. */
  email: string;
  count: number;
  maker: boolean;
  teen: boolean;
  learning: boolean;
  parent: "waiting" | "yes" | "no" | "none";
  date: Date;
  deleting: boolean;
  /** `answered` as the record has it (`Consent`). */
  consent: Choices & { answered?: boolean };
  country: string | null;
  devices?: Devices;
  people?: number;
  friends?: Record<"playing" | "played" | "earned", boolean>;
}
export interface ComputerAsk {
  code: string;
  name: string;
  from: string;
  seconds: number;
  warning: string | null;
  /** What it can read that is private, while there is any. */
  reads: string | null;
  /** Whom a key with a role would act for: the studio they work in, or their own games. Null while there are no such keys. */
  for?: { id: string; name: string; role: TeamRole; own: boolean } | null;
}

export async function change(step: string, values: Record<string, string> = {}, signal?: AbortSignal) {
  const response = await timedFetch("/api/accounts/settings", {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal,
    body: JSON.stringify({ step, ...values }),
  });
  if (!response.ok) throw new Error("Settings unavailable");
  return (await response.json()) as { outcome: string; proof?: string; suggestions?: string[] };
}
