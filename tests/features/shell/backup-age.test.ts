// The hourly report misses a second copy that is late (src/features/shell/backup-age.ts).
import { afterAll, beforeEach, expect, it, spyOn } from "bun:test";
import * as sentry from "@sentry/sveltekit";
import { missLateCopies } from "../../../src/features/shell/backup-age.ts";
import { TestClock } from "../../support/test-clock.ts";

const report = spyOn(sentry, "captureException").mockReturnValue("");
const line = spyOn(console, "error").mockImplementation(() => {});
// All test files run in one process, so what is quiet here is heard again after.
afterAll(() => {
  report.mockRestore();
  line.mockRestore();
});
beforeEach(() => {
  report.mockClear();
});
const HOUR = 3_600_000;
let day = Date.parse("2027-01-01T00:00:00Z");
/** What is told, on a day of its own each time, since the same line is told once in a while. */
async function told(newest: { database: number | null; files: number | null } | Error) {
  const clock = new TestClock(new Date((day += 24 * HOUR)).toISOString()),
    ago = (hours: number | null) => (hours === null ? null : clock.epochMs() - hours * HOUR);
  await missLateCopies(
    {
      newestCopies: async () => {
        if (newest instanceof Error) throw newest;
        return { database: ago(newest.database), files: ago(newest.files) };
      },
    },
    clock,
  );
  return report.mock.calls.splice(0).map(([error]) => (error as Error).message);
}

it("says nothing while both are new, or where there are none to have", async () => {
  expect(await told({ database: 29, files: 5 })).toEqual([]);
  await missLateCopies(null);
  expect(report).not.toHaveBeenCalled();
});

it("tells of each that is late or was never made, and when nobody can say", async () => {
  expect(await told({ database: 31, files: 5 })).toEqual(["The backup of the database is late"]);
  expect(await told({ database: 5, files: 31 })).toEqual(["The backup of the games' files is late"]);
  expect(await told({ database: null, files: null })).toEqual([
    "There is no backup of the database yet",
    "There is no backup of the games' files yet",
  ]);
  expect(await told(new Error("down"))).toEqual(["Nobody can say how old the backups are"]);
});
