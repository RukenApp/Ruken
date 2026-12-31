import { afterEach, beforeEach, expect, it, mock } from "bun:test";
import { forgetAnalytics, startAnalytics } from "../../../src/features/shell/analytics.ts";
import { feedEvents } from "../../../src/features/feed/feed-events.ts";
import { capture, reportError, startTelemetry, telemetryOf } from "../../../src/features/shell/telemetry.ts";

const config = telemetryOf({ sentryDsn: "test", posthogKey: "", visitsToken: "" }, "localhost", "test");
const off = { errors: false, analytics: false };
const on = { ...off, errors: true };
const descriptors = new Map<string, PropertyDescriptor | undefined>();

beforeEach(() => {
  for (const key of ["document", "location", "localStorage", "sessionStorage"])
    descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
  Object.defineProperties(globalThis, {
    document: { configurable: true, value: { cookie: "" } },
    location: { configurable: true, value: { hostname: "localhost" } },
    localStorage: {
      configurable: true,
      get() {
        throw new DOMException("Blocked", "SecurityError");
      },
    },
    sessionStorage: { configurable: true, value: { ph_key: "test", removeItem: mock(() => {}) } },
  });
});

afterEach(() => {
  startTelemetry(off, config);
  for (const [key, descriptor] of descriptors) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else Reflect.deleteProperty(globalThis, key);
  }
});

it("cleans available storage when the other storage throws SecurityError", () => {
  forgetAnalytics();
  expect(sessionStorage.removeItem).toHaveBeenCalledWith("ph_key");
});

it("ignores both imports after revocation and keeps the frame off", async () => {
  const init = mock(() => {});
  const states: string[] = [];
  const tell = (service: string, state: string) => {
    if (service === "errors") states.push(state);
  };
  const analytics = startAnalytics("test", async () => ({ default: { init } }) as never);
  startTelemetry(on, config, tell, async () => ({ init }) as never);
  startTelemetry(off, config, tell);
  await analytics;
  await new Promise<void>(done => queueMicrotask(done));
  expect(init).not.toHaveBeenCalled();
  expect(states).toEqual(["starting", "off"]);
});

it("revokes consent before the analytics module loads and drops queued events", async () => {
  const load = mock(async () => ({ default: {} }) as never);
  const states: string[] = [];
  const tell = (service: string, state: string) => {
    if (service === "analytics") states.push(state);
  };
  startTelemetry({ ...off, analytics: true }, { ...config, analyticsKey: "test" }, tell, undefined, load);
  capture("Play tapped", "orbit");
  startTelemetry(off, config, tell);
  expect(sessionStorage.removeItem).toHaveBeenCalledWith("ph_key");
  await import("../../../src/features/shell/analytics.ts");
  await Promise.resolve();
  expect(load).not.toHaveBeenCalled();
  expect(states).toEqual(["starting", "off"]);
});

it("closes a running Sentry client on the same page and drops further reports", async () => {
  const close = mock(async () => true);
  const captureException = mock(() => "");
  await new Promise<void>(done =>
    startTelemetry(
      on,
      config,
      (_, state) => {
        if (state === "on") done();
      },
      async () => ({ init: () => undefined, close, captureException }),
    ),
  );
  startTelemetry(off, config);
  reportError(new Error("after opt-out"));
  await Promise.resolve();
  expect(close).toHaveBeenCalledTimes(1);
  expect(captureException).not.toHaveBeenCalled();
});

it("sends one view per game and each Play tap only with Shows what people like enabled", async () => {
  const send = mock((event: string, properties: { id: string }) => ({ event, properties }));
  const client = { init() {}, capture: send, opt_out_capturing() {}, set_config() {} };
  const events = feedEvents(capture);
  events.playing("unanswered");
  events.play("unanswered");
  events.followed();
  const ready = new Promise<void>((done, fail) => {
    startTelemetry(
      { ...off, analytics: true },
      { ...config, analyticsKey: "test" },
      (service, state) => {
        if (service !== "analytics") return;
        if (state === "on") done();
        if (state === "failed") fail(new Error("Analytics failed to start"));
      },
      undefined,
      async () => ({ default: client }) as never,
    );
  });
  events.playing("orbit");
  events.playing("tide");
  events.playing("orbit");
  events.play("orbit");
  events.play("orbit");
  events.followed();
  await ready;
  startTelemetry(off, config);
  events.playing("off");
  events.play("off");
  events.followed();
  await Promise.resolve();
  expect(send.mock.calls).toEqual([
    ["clip viewed", { id: "orbit" }],
    ["clip viewed", { id: "tide" }],
    ["Play tapped", { id: "orbit" }],
    ["Play tapped", { id: "orbit" }],
    ["followed", { id: "maker" }],
  ]);
});
