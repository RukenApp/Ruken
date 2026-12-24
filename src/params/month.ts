/** A calendar month in an address, such as 2027-03. */
export function match(value: string) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}
