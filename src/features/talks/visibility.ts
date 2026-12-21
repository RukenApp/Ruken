import { relationTo } from "../people/people.ts";

type Reply = { id: string; writer: string; starter: string; parent: string | null };

// The starter and the immediate parent can independently restrict a reply.
// Cache each pair within this read, including when both recipients are the same.
export async function hiddenReplies(viewer: string | null, rows: Reply[]) {
  const pairs = new Map<string, Promise<boolean>>();
  function restricted(owner: string, writer: string) {
    if (owner === writer) return false;
    const key = JSON.stringify([owner, writer]);
    let result = pairs.get(key);
    if (!result) {
      result = relationTo(owner, writer).then(row => row.restricted);
      pairs.set(key, result);
    }
    return result;
  }
  const hidden = new Set<string>();
  for (const { id, writer, starter, parent } of rows) {
    if (viewer === writer) continue;
    if (await restricted(starter, writer) || parent && await restricted(parent, writer)) hidden.add(id);
    // The inbox may address a child whose parent predates its 90-day window.
    if (parent && viewer !== parent && await restricted(starter, parent)) hidden.add(id);
  }
  return hidden;
}
