// Only set from a browser gesture. Never persist across reloads.
let waiting: { game: string; kind: string; address: string } | null = null;
export function rememberPress(game: string, kind: string, address: string) {
  waiting = { game, kind, address };
}
export function takePress() {
  const press = waiting;
  waiting = null;
  return press;
}
