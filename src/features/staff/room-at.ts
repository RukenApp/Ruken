// The pages of a room whose address does not begin with the room's own name (staff spec, section 1.1).
const ELSEWHERE: Record<string, string> = { accounts: "find", store: "games" };

/** The room a staff address is in, such as `set_up` for `/staff/set-up`. */
export function roomAt(address: string | null | undefined): string | undefined {
  const name = address?.split("/")[2];
  return name && (ELSEWHERE[name] ?? name.replaceAll("-", "_"));
}
