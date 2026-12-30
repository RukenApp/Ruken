/** The feed's tabs slide by hand, and a clip grows into its game: those have a move of their own. */
export function hasOwnMove(from: string, to: string): boolean {
  return from === to || to.startsWith("/play/") || (from.startsWith("/feed") && to.startsWith("/feed"));
}
