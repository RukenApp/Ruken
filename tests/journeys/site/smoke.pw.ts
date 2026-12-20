import { expect, test } from "@playwright/test";
import { runSmoke } from "../../../scripts/smoke.ts";

test("the cutover smoke checks pass on the local build", async () => {
  expect(await runSmoke({ origin: "http://localhost:4173" })).toEqual([]);
});
