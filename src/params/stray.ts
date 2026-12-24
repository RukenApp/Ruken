/** An address no page has. The ones machines, staff and files use are left out, so they answer as they always did. */
export function match(value: string) {
  return !/^(?:api|jobs|media|staff|webhooks)(?:\/|$)/.test(value);
}
