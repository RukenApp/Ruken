export interface LookRow {
  state: "asked" | "in" | "declined" | "removed";
  takenBackAt: Date | null;
}

export interface PlaytestLook {
  badge: boolean;
  action: "ask" | "asked" | "play" | "declined" | "none";
}

export const NO_LOOK: PlaytestLook = { badge: false, action: "none" };

// The switch controls new asks, never a decision or a place already given.
export function lookOf(row: LookRow | null, { asking, isMaker }: { asking: boolean; isMaker: boolean }): PlaytestLook {
  if (isMaker || row?.state === "removed") return NO_LOOK;
  if (row?.state === "in") return { badge: false, action: "play" };
  if (row?.state === "asked") return { badge: asking, action: "asked" };
  if (row?.state === "declined" && !row.takenBackAt) return { badge: asking, action: "declined" };
  return asking ? { badge: true, action: "ask" } : NO_LOOK;
}
