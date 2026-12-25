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
