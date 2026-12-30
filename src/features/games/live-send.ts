export function liveSendOf(game: {
  hasPending: boolean;
  sentBackLast: boolean;
  pullProblem: string | null;
  toFix: readonly { part: string }[];
}) {
  if (
    game.hasPending ||
    !game.sentBackLast ||
    game.pullProblem !== null ||
    game.toFix.some(fix => fix.part === "files")
  )
    return "new_version";
  return game.toFix.length ? "none" : "again";
}

export function canPutBack(game: { state: string; livePullId: string | null; changedAt: Date | null }) {
  return game.state === "taken_off" && !!game.livePullId && game.changedAt === null;
}
