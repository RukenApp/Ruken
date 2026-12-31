export {
  ALERT_KINDS,
  type AlertKind,
  type AlertChoices,
  alerts,
  setAlert,
  inboxLimit,
  inboxNew,
  inboxOptions,
  inboxPage,
  markSeen,
} from "./repository.ts";
export {
  decodeCursor,
  isoDate,
  notice,
  type Cursor,
  type InboxFilter,
  type InboxPage,
  type InboxRow,
  type NoticeKind,
} from "./rows.ts";

export const noStore = { "cache-control": "private, no-store" };

export function empty(status: number, retry?: number) {
  const headers = retry ? { ...noStore, "retry-after": String(retry) } : noStore;
  return new Response(null, { status, headers });
}
