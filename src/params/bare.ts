export function match(value: string) {
  return value.length >= 3 && value.length <= 30 && /^[a-z0-9]+([.-][a-z0-9]+)*$/.test(value);
}
