import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";

export { default as InboxScreen } from "./InboxScreen.svelte";
export { default as InboxRow } from "./InboxRow.svelte";
export { notice, type InboxFilter, type InboxPage, type InboxRow as NoticeRow } from "./rows.ts";

export function afterVisiblePaint(mark: () => void) {
  let frame: number;
  function visible() {
    cancelAnimationFrame(frame);
    if (document.visibilityState !== "visible") return;
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (document.visibilityState !== "visible") return;
        document.removeEventListener("visibilitychange", visible);
        mark();
      });
    });
  }
  document.addEventListener("visibilitychange", visible);
  visible();
  return () => {
    cancelAnimationFrame(frame);
    document.removeEventListener("visibilitychange", visible);
  };
}

export async function markInboxSeen(asOf: string, /** The Studio inbox of this studio, or of `me`. */ studio?: string) {
  try {
    const response = await fetch("/api/inbox/seen", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(studio ? { asOf, studio } : { asOf }),
    });
    return response.status === 204;
  } catch {
    // Leave the bell lit until the next visit if the connection drops.
    return false;
  }
}

export { default as AlertsPage } from "./AlertsPage.svelte";

export async function saveAlert(kind: string, on: boolean, id: string): Promise<boolean> {
  const response = await fetch("/api/inbox/alerts", {
    method: "PUT",
    signal: AbortSignal.timeout(WAIT_BUDGET_MS),
    headers: { "content-type": "application/json", "Idempotency-Key": id },
    body: JSON.stringify({ kind, on }),
  });
  if (response.status !== 200) throw new Error("Alert save failed");
  const result = (await response.json()) as { on?: unknown };
  if (typeof result.on !== "boolean") throw new Error("Invalid alert response");
  return result.on;
}
