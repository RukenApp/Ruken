export function match(value: string): value is "twitch" | "kick" {
  return /^(twitch|kick)$/.test(value);
}
