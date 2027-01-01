// Only set from a browser gesture. Never persist across reloads.
let waiting: { game: string; kind: string; address: string; post?: string } | null = null;
export function rememberPress(game: string, kind: string, address: string, post?: string) {
  waiting = { game, kind, address, ...(post && { post }) };
}
export function takePress() {
  const press = waiting;
  waiting = null;
  return press;
}
/** Drops a press that its page has no place for any more, so it never comes true later by itself. */
export function forgetPress(kind: string, address: string) {
  if (waiting?.kind === kind && waiting.address === address) waiting = null;
}
