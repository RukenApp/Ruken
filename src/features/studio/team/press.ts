import type { StudiosWords } from "../../../lib/words/studios/index.ts";
import { timedFetch } from "../../../lib/machines/budget.ts";

/** What a press about a team was answered. */
export interface Said {
  done?: true;
  problem?: string;
  id?: string;
  name?: string;
}

export async function press(path: "" | `/${string}`, body: object, method: "POST" | "PUT" = "POST"): Promise<Said> {
  try {
    const response = await timedFetch("/api/studios" + path, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return await response.json();
    return { problem: response.status === 401 || response.status === 403 ? "signedOut" : "failed" };
  } catch {
    return { problem: "failed" };
  }
}
export const wrongOf = (problem: string | undefined, { wrong }: StudiosWords) =>
  problem ? (Object.hasOwn(wrong, problem) ? wrong[problem as keyof typeof wrong] : wrong.failed) : "";
