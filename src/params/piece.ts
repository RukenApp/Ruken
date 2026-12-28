/** Which part of a .zip this is. The biggest has 50. */
export function match(value: string) {
  return /^[1-4]?[0-9]$/.test(value);
}
