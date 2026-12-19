export function match(value: string) {
  return /^(review|answer|talk|reply)$/.test(value);
}
