import { describe, expect, it } from "bun:test";
import { chicagoStartOf } from "../../src/lib/chicago-day.ts";

describe("chicagoStartOf", () => {
  it("is the first moment of a Chicago day, in summer and in winter", () => {
    expect(chicagoStartOf("2026-10-24")?.toISOString()).toBe("2026-10-24T05:00:00.000Z");
    expect(chicagoStartOf("2026-11-02")?.toISOString()).toBe("2026-11-02T06:00:00.000Z");
  });

  it("is nothing for a day there isn't", () => {
    for (const day of ["", "2026-02-30", "2026-13-01", "26-01-01", "2026-01-01T00:00", "today"])
      expect(chicagoStartOf(day), day).toBeNull();
  });
});
