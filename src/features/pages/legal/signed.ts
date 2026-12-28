// The owner's latest yes to words on these pages. It covers the lines shown with it, listed in owner-rules.md, not every
// line since 2026-12-20: the owner still has to read the Slice 7 and Slice 8 lines (plan.md, Gate 6, before Slice 12).
export const OWNER_READ: string | null = "2026-12-28T10:24:41Z";
export const LAWYER_READ = false;

// Changes are stamped at noon. Approval at any hour on the same UTC day counts.
export function isSignedForLegal(ownerRead: string | null, changedDates: readonly Date[]): boolean {
  if (!ownerRead || !changedDates.length) return false;
  const approval = new Date(ownerRead);
  if (!Number.isFinite(approval.getTime())) return false;
  const day = approval.toISOString().slice(0, 10);
  return changedDates.every(date => Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) <= day);
}
