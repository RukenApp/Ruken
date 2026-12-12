// /health's answer (spec slice 1, criterion 2): ok when the database answers a SELECT 1, failed with 503 when it does
// not, or when it takes longer than the one wait budget. The clock is moved by hand.
import { describe, expect, it } from "bun:test";
import { WAIT_BUDGET_MS } from "../../../src/lib/machines/budget.ts";
import { healthOf } from "../../../src/features/shell/health.ts";
import { fakeClock } from "../../support/clock.ts";

describe("the health answer", () => {
  it("says ok when the database answers", async () => {
    expect(await healthOf(async () => {})).toEqual({ status: 200, body: { ok: true, db: "ok" } });
  });

  it("says failed with 503 when the database refuses", async () => {
    const answer = await healthOf(async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:5432");
    });
    expect(answer).toEqual({ status: 503, body: { ok: false, db: "failed" } });
  });

  it("says failed once the wait budget ends with no answer", async () => {
    const clock = fakeClock();
    const answer = healthOf(() => new Promise(() => {}), clock as never);
    clock.advance(WAIT_BUDGET_MS);
    expect(await answer).toEqual({ status: 503, body: { ok: false, db: "failed" } });
  });
});
