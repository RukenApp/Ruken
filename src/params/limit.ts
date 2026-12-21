export function match(value: string) {
  return /^(block|mute|restrict)$/.test(value);
}
