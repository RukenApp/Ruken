import { expect, it } from "bun:test";
import { placeOf } from "../../../src/lib/server/rate-limit.ts";

it("counts a whole /64 of IPv6 as one place, and each IPv4 address as its own", () => {
  for (const one of ["2001:db8:1:2::1", "2001:DB8:1:2:a:b:c:d", "2001:0db8:0001:0002::"])
    expect(placeOf(one)).toBe("2001:db8:1:2::/64");
  for (const [address, place] of [
    ["2001:db8:1:3::1", "2001:db8:1:3::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["::1", "0:0:0:0::/64"],
    ["192.0.2.8", "192.0.2.8"],
    ["::ffff:192.0.2.8", "192.0.2.8"],
    ["unknown", "unknown"],
  ] as const)
    expect(placeOf(address)).toBe(place);
});
