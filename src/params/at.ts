// Kit loads every matcher on /feed. Keep the accounts barrel (and Temporal) off that path.
export function match(value: string) {
  return value.length >= 4 && value.length <= 31 && /^@[a-z0-9]+([.-][a-z0-9]+)*$/.test(value);
}
