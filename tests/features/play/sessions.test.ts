import { expect, it, spyOn } from "bun:test";
import * as play from "../../../src/features/play/play.ts";
import type { PlayRepository } from "../../../src/features/play/ports.ts";
import { recordBeat } from "../../../src/features/play/sessions.ts";
import { POST } from "../../../src/routes/api/play/load-failed/+server.ts";
import { TestClock } from "../../support/test-clock.ts";

it("treats a short or malformed stored token hash as an unknown session", async () => {
  const clock = new TestClock("2030-01-01T00:00:00Z");
  const unexpected = () => {
    throw new Error("Expected only a session lookup");
  };
  for (const tokenHash of ["abcd", "zz".repeat(32)]) {
    const repository: PlayRepository = {
      gameBySlug: unexpected,
      reusablePass: unexpected,
      addPass: unexpected,
      addSession: unexpected,
      usesThreads: unexpected,
      appendBeat: unexpected,
      reportBroken: unexpected,
      session: async () => ({
        tokenHash,
        startedAt: new Date(clock.epochMs()),
        gameId: "g",
        userId: "u",
        basis: "member",
      }),
    };
    expect(await recordBeat(repository, clock, { sessionId: "s", token: "token", attentive: true })).toBe("unknown");
  }
});

it("refuses load failure reports with missing or foreign origins", async () => {
  const url = new URL("https://app.test/api/play/load-failed");
  for (const origin of [undefined, "https://evil.example"]) {
    const request = new Request(url, { method: "POST", headers: origin ? { origin } : {} });
    expect((await POST({ request, url, locals: { viewer: { userId: "player" } } } as never)).status).toBe(403);
  }
});

it("accepts mixed-case JSON media types with parameters for load failure reports", async () => {
  const report = spyOn(play, "reportLoadFailure").mockResolvedValue(true);
  try {
    for (const type of ["Application/JSON; charset=utf-8", "application/json ; charset=utf-8"]) {
      const url = new URL("https://app.test/api/play/load-failed");
      const request = new Request(url, {
        method: "POST",
        headers: { origin: url.origin, "content-type": type },
        body: JSON.stringify({ gameId: "game" }),
      });
      const response = await POST({
        request,
        url,
        locals: { viewer: { userId: "player", ageBand: "under16" } },
      } as never);
      expect(response.status).toBe(204);
    }
    expect(report).toHaveBeenCalledWith({ userId: "player", ageBand: "under16" }, "game");
  } finally {
    report.mockRestore();
  }
});
