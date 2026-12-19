export function match(value: string) {
  return /^[a-z][a-z0-9]{23}$/.test(value);
}
