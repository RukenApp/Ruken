/**
 * The time of the owner's latest yes. It covers the lines they were shown with it, which are listed in docs/superpowers/owner-rules.md.
 * The lines on how someone is paid still wait for them to read. No page shows those yet.
 */
export const OWNER_READ: string | null = "2026-12-28T14:28:08Z";
export const LAWYER_READ = false;

// Changes are stamped at noon. Approval at any hour on the same UTC day counts.
export function isSignedForLegal(ownerRead: string | null, changedDates: readonly Date[]): boolean {
  if (!ownerRead || !changedDates.length) return false;
  const approval = new Date(ownerRead);
  if (!Number.isFinite(approval.getTime())) return false;
  const day = approval.toISOString().slice(0, 10);
  return changedDates.every(date => Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) <= day);
}
