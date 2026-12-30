import { RUKEN } from "./cash-out.ts";
import type { Fault, Found, Payouts, Way } from "./ports.ts";
import type { FakeRows } from "./store/fake-rows.ts";

/**
 * What becomes of a payout, by the end of the bank token it goes to: `fake-bank:refused`. A wallet says it with its last four
 * characters, which are ones that every kind of address may have. Any other bank or wallet is simply paid.
 */
const STORIES = {
  refused: "dead",
  /** No clear answer to the first try, and the second goes through. */
  unsure: "fade",
  /** The key was used before, and nobody can find it. Two people have to enter what the provider says. */
  seen: "feed",
  "back-early": "bead",
  "back-late": "cafe",
  "failed-late": "deaf",
  stuck: "beef",
} as const;
type Story = keyof typeof STORIES;

const storyOf = (to: Way): Story | undefined =>
  (Object.keys(STORIES) as Story[]).find(story =>
    "bank" in to ? to.bank.endsWith(":" + story) : to.usdc.toLowerCase().endsWith(STORIES[story]),
  );
const faultOf = (to: Way): Fault => ("bank" in to ? "bank" : "wallet");
const idOf = (key: string) => "fake:payout:" + key;

/** Money going out, with no provider behind it. It keeps nothing: what it says comes from our own rows and the way's own story. */
export const fakePayouts = (rows: Pick<FakeRows, "held" | "payout" | "person">): Payouts => ({
  name: "fake",
  bankForm: async (_, back) => ({ url: "/studio/money/pay/test-form?" + new URLSearchParams({ form: "bank", back }) }),
  async person(person) {
    // Ruken gave the provider its bank with its own account there, and no form of ours asks for it.
    if (person === RUKEN) return { check: "passed", bank: { token: "fake-bank:ruken", last4: "7781", country: "US" } };
    const { check, bank } = await rows.person(person);
    return { check, bank };
  },
  async held() {
    const cents = await rows.held();
    return { readyCents: Math.max(cents, 0), comingCents: 0, owedCents: Math.max(-cents, 0) };
  },
  async send({ key, to }) {
    const story = storyOf(to);
    if (story === "refused") return { refused: faultOf(to) };
    if (story === "seen") return { seen: true };
    // Each call is written down before it is made, so on the first try there is one.
    if (story === "unsure" && ((await rows.payout(key))?.sends ?? 0) < 2) return { unsure: true };
    return { sent: idOf(key) };
  },
  async find(key): Promise<Found> {
    const payout = await rows.payout(key);
    if (!payout || payout.state === "ready" || payout.state === "left_out") return { none: true };
    // A way that was deleted at the purge has no story left.
    const { state, to } = payout,
      story = to ? storyOf(to) : undefined;
    if (story === "refused" || story === "seen" || (story === "unsure" && state === "sending")) return { none: true };
    const handedOver = state === "paid" || state === "returned";
    const status =
      story === "stuck"
        ? "stuck"
        : story === "back-early" || (story === "back-late" && handedOver)
          ? "returned"
          : story === "failed-late" && handedOver
            ? "failed"
            : "paid";
    return { id: idOf(key), status, feeCents: 25, ...(to && status !== "paid" && { reason: faultOf(to) }) };
  },
});
