import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
import { send } from "./send.ts";
import type { LabelKind, PostKind } from "./views.ts";

/**
 * Locks a post, a private message, a name, a line or a link that could harm a child, as it read when it was opened. `waits` is one that is hidden, and
 * that the Owner gets once our file storage works. `gone` is one that changed since, that was deleted, that the Owner has already, or that somebody else
 * decides on.
 */
export const lockPost = (
  { kind, id, version }: { kind: PostKind | LabelKind | "message"; id: string; version: string },
  room: "held" | "reports",
) => press("/api/staff/child-safety", { kind, id, version, room });
/** The same for a picture that is up, by its check. */
export const lockPicture = (id: string) => press("/api/staff/held/" + id, { do: "lock" });
/** The same for a clip or a picture of a game, by its file. `gone` is one that isn't in the game any more. It never `waits`: it is out of the game at once. */
export async function lockFile(file: string, room: "games" | "reports") {
  const result = await press("/api/staff/child-safety", { file, room });
  return result === "waits" ? "locked" : result;
}

async function press(
  path: string,
  body: Record<string, string>,
): Promise<"locked" | "waits" | "gone" | "limited" | "failed"> {
  try {
    const { ok, status } = await send(path, { method: "POST", body }, ((url, init) =>
      fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
    return status === 202
      ? "waits"
      : ok
        ? "locked"
        : status === 404 || status === 409
          ? "gone"
          : status === 429
            ? "limited"
            : "failed";
  } catch {
    return "failed";
  }
}
