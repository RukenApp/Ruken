export const OWNER_READ: string | null = "2026-12-20T22:39:06Z";
export const LAWYER_READ = false;

// Changes are stamped at noon. Approval at any hour on the same UTC day counts.
export function isSignedForLegal(ownerRead: string | null, changedDates: readonly Date[]): boolean {
  if (!ownerRead || !changedDates.length) return false;
  const approval = new Date(ownerRead);
  if (!Number.isFinite(approval.getTime())) return false;
  const day = approval.toISOString().slice(0, 10);
  return changedDates.every(date => Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) <= day);
}
