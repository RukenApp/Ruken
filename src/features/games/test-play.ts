export function testPlayPullId(game: {
  state: string;
  pendingPullId: string | null;
  livePullId: string | null;
  newestPullId: string | null;
}): string | null {
  if (game.state === "taken_off" || game.state === "taken_down" || game.state === "thrown_away") return null;
  if (game.pendingPullId !== null) return game.pendingPullId;
  if (game.state === "live") return game.livePullId;
  if (game.state === "draft" || game.state === "sent_back") return game.newestPullId;
  return null;
}
