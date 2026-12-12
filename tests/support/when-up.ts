// Waits until an address answers, then exits; it exits with a failure once the wait budget times the build's twelve
// is spent. The journeys start their second app only once the first is up, so the two never build at the same time.
import { WAIT_BUDGET_MS } from "../../src/lib/machines/budget.ts";

const address = process.argv[2];
if (address === undefined) throw new Error("Give the address to wait for.");
const until = Date.now() + WAIT_BUDGET_MS * 18;
for (;;) {
  const up = await fetch(address).then(
    () => true,
    () => false,
  );
  if (up) break;
  if (Date.now() > until) throw new Error(`${address} never answered.`);
  await new Promise((done) => setTimeout(done, 500));
}
