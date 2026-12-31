// What a run of the timed jobs tells Sentry (src/features/shell/job-report.ts), at the address the Worker's cron calls.
import { afterAll, beforeEach, expect, it, spyOn } from "bun:test";
import * as sentry from "@sentry/sveltekit";
import { HOURLY } from "../../../src/features/shell/job-report.ts";
import { POST } from "../../../src/routes/jobs/report/+server.ts";

const error = spyOn(sentry, "captureException").mockReturnValue(""),
  checkIn = spyOn(sentry, "captureCheckIn").mockReturnValue(""),
  line = spyOn(console, "error").mockImplementation(() => {});
// All test files run in one process, so what is quiet here is heard again after.
afterAll(() => {
  for (const quiet of [error, checkIn, line]) quiet.mockRestore();
});
beforeEach(() => {
  error.mockClear();
  checkIn.mockClear();
});

const send = async (body: unknown, secret = "example") => {
  const request = new Request("http://ruken.internal/jobs/report", {
    method: "POST",
    headers: { authorization: `Bearer ${secret}` },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return (await POST({ request, locals: { root: { jobs: { secret: "example" }, backups: () => null } } } as never))
    .status;
};
const told = () => error.mock.calls.map(([one]) => (one as Error).message);

it("says that the hourly run came, so Sentry notices when one doesn't", async () => {
  expect(await send({ cron: HOURLY, failures: [] })).toBe(200);
  expect(checkIn.mock.calls).toEqual([
    [
      { monitorSlug: "hourly-jobs", status: "ok" },
      {
        schedule: { type: "crontab", value: HOURLY },
        checkinMargin: 20,
        timezone: "UTC",
        failureIssueThreshold: 2,
        recoveryThreshold: 1,
      },
    ],
  ]);
  expect(told()).toEqual([]);
});

it("tells of each job that failed, in any run, and keeps the one watch for the hourly run", async () => {
  const failures = ["/jobs/money answered 500", "/jobs/purge-accounts is still going"];
  expect(await send({ cron: "17 9 * * *", failures })).toBe(200);
  expect(told()).toEqual(failures.map(line => `A timed job failed: ${line}`));
  expect(checkIn).not.toHaveBeenCalled();
});

it("listens only to the Worker's own cron, and only to the lines it writes", async () => {
  expect(await send({ cron: HOURLY, failures: [] }, "wrong")).toBe(404);
  for (const body of [
    "",
    "{",
    "null",
    { cron: HOURLY },
    { failures: [] },
    { cron: HOURLY, failures: ["ana@example.test"] },
    { cron: HOURLY, failures: [1] },
    { cron: HOURLY, failures: Array(51).fill("/jobs/money answered 500") },
  ])
    expect(await send(body)).toBe(400);
  expect(told()).toEqual([]);
  expect(checkIn).not.toHaveBeenCalled();
});
