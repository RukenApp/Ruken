import { expect, it, mock } from "bun:test";
import { floods, type FloodCount } from "../../../src/lib/server/flood.ts";

const counting = (success: boolean) => ({ limit: mock<FloodCount["limit"]>(async () => ({ success })) });

it("says no to a place that asks for too much, and counts a home's addresses as one", async () => {
  const full = counting(false);
  expect(await floods(full, "/feed", () => "2001:db8:1:2:3::4")).toBe(true);
  expect(full.limit.mock.calls).toEqual([[{ key: "2001:db8:1:2::/64" }]]);
  expect(await floods(counting(true), "/feed", () => "192.0.2.1")).toBe(false);
});

it.each(["/media/a.mp4", "/api/play/beat", "/jobs/sweep", "/webhooks/didit", "/health"])(
  "never counts %s",
  async path => {
    const full = counting(false);
    expect(await floods(full, path, () => "192.0.2.1")).toBe(false);
    expect(full.limit).not.toHaveBeenCalled();
  },
);

it("lets everyone through when nothing counts, or the count fails", async () => {
  expect(await floods(undefined, "/feed", () => "192.0.2.1")).toBe(false);
  const broken = { limit: () => Promise.reject(new Error("no")) };
  expect(await floods(broken, "/feed", () => "192.0.2.1")).toBe(false);
  expect(await floods(counting(false), "/feed", () => null as never)).toBe(false);
});
