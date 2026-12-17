import { expect, it } from "bun:test";
import { player, watchPlayer } from "../../../src/lib/machines/player.ts";
import { WAIT_BUDGET_MS } from "../../../src/lib/machines/budget.ts";
import { fakeClock } from "../../support/clock.ts";

it("bounds loading and each new stall, while a ready neighbour can wait indefinitely", () => {
  const clock = fakeClock();
  const clip = player.create();
  const stop = watchPlayer(clip, clock);
  clock.advance(WAIT_BUDGET_MS);
  expect(clip.state).toBe("failed");
  clip.send("retry");
  clip.send("canplay");
  clock.advance(WAIT_BUDGET_MS);
  expect(clip.state).toBe("ready");
  clip.send("play");
  clip.send("stall");
  clock.advance(WAIT_BUDGET_MS - 1);
  expect(clip.state).toBe("stalled");
  clock.advance(1);
  expect(clip.state).toBe("failed");
  clip.send("retry");
  stop();
  expect(clock.waiting()).toBe(0);
});

it("waiting does not restart the initial deadline", () => {
  const clock = fakeClock();
  const clip = player.create();
  watchPlayer(clip, clock);
  clock.advance(WAIT_BUDGET_MS - 1);
  clip.send("stall");
  clock.advance(1);
  expect(clip.state).toBe("failed");
});
