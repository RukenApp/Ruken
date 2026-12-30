import { expect, it } from "bun:test";
import { afterReport } from "../../../src/features/profiles/report-send.ts";

it("keeps an accepted report when mute fails and never mutes after a failed report", async () => {
  let calls = 0;
  const mute = async () => {
    calls++;
    throw new Error();
  };
  for (const status of [200, 403, 500]) {
    await expect(afterReport(new Response(null, { status }), true, mute)).rejects.toThrow();
  }
  const sent = new Response(null, { status: 204 });
  expect(await afterReport(sent, false, mute)).toBe(false);
  expect(calls).toBe(0);
  expect(await afterReport(sent, true, mute)).toBe(false);
  expect(calls).toBe(1);
  expect(await afterReport(sent, true, async () => {})).toBe(true);
});
