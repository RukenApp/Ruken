import { AS_HEADER, shownAccount } from "../../lib/machines/account.ts";
import { timedFetch } from "../../lib/machines/budget.ts";
export { default as AlertsPage } from "./AlertsPage.svelte";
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
    const response = await timedFetch("/api/inbox/seen", {
      method: "POST",
      headers: { "content-type": "application/json", [AS_HEADER]: shownAccount() },
      body: JSON.stringify(studio ? { asOf, studio } : { asOf }),
    });
    return response.status === 204;
  } catch {
    // Leave the bell lit until the next visit if the connection drops.
    return false;
  }
}
