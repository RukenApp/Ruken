export function readVote({ vote, ...extra }: Record<string, unknown>) {
  if (Object.keys(extra).length || (vote !== "yes" && vote !== "no" && vote !== null)) return null;
  return { vote } as const;
}
