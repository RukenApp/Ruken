import { z } from "zod";
import type { Down, Payouts, ProviderDispute, Takings, TaxForms } from "./ports.ts";
import { NoAnswer } from "./store/incoming.ts";
import { alarm } from "../../lib/server/alarm.ts";

// What a provider answers comes from outside, so its shape is read here before anything believes it. A call that fails, or an
// answer that can't be read, becomes the port's own word for "not known", and no money moves on that word. `costs` has no such word:
// its `wait` means that the provider answered and doesn't know yet, so it throws `NoAnswer`.

type Answer<Call extends (...input: never[]) => unknown> = z.ZodType<Awaited<ReturnType<Call>>>;

const id = z.string().min(1).max(200),
  cents = z.int().nonnegative(),
  yes = z.literal(true);
const down = z.strictObject({ down: yes });
const HERE = "https://here.invalid";
/** Where people are sent to give a bank or a tax number: a page over https. The fake's form is a page of our own. */
const form = (port: Payouts["name"] | TaxForms["name"]): z.ZodType<{ url: string } | Down> =>
  z.union([
    z.strictObject({
      url: z
        .string()
        .refine(url =>
          port === "fake" && url.startsWith("/")
            ? URL.canParse(url, HERE) && new URL(url, HERE).origin === HERE
            : URL.canParse(url) && new URL(url).protocol === "https:",
        ),
    }),
    down,
  ]);
const fault = z.enum(["bank", "wallet", "person", "other"]);

const costs: Answer<Takings["costs"]> = z.union([
  z.strictObject({ feeCents: cents, taxCents: cents, refundFeeCents: cents.optional() }),
  z.strictObject({ wait: yes }),
]);
const oneDispute: z.ZodType<ProviderDispute> = z.strictObject({
  id,
  paymentId: id,
  cents: cents.positive(),
  feeCents: cents,
  reason: z.string(),
  openedAt: z.date(),
  respondBy: z.date(),
  state: z.enum(["open", "answered", "won", "lost"]),
});
const disputeRows = z.union([z.array(z.unknown()), down]);
const answered: Answer<Takings["answer"]> = z.enum(["done", "too-late", "unsure"]);
const report: Answer<Takings["report"]> = z.union([
  z.array(z.strictObject({ id, kind: z.enum(["payment", "refund", "dispute"]), cents: cents.positive() })),
  down,
]);
const person: Answer<Payouts["person"]> = z.union([
  z.strictObject({
    check: z.enum(["none", "waiting", "passed", "failed"]),
    bank: z
      .strictObject({ token: id, last4: z.string().regex(/^\d{4}$/), country: z.string().regex(/^[A-Z]{2}$/) })
      .nullable(),
  }),
  down,
]);
const held: Answer<Payouts["held"]> = z.union([
  z.strictObject({ readyCents: cents, comingCents: cents, owedCents: cents }),
  down,
]);
const sent: Answer<Payouts["send"]> = z.union([
  z.strictObject({ sent: id }),
  z.strictObject({ refused: fault }),
  z.strictObject({ short: yes }),
  z.strictObject({ seen: yes }),
  z.strictObject({ unsure: yes }),
]);
const found: Answer<Payouts["find"]> = z.union([
  z.strictObject({
    id,
    status: z.enum(["sent", "paid", "failed", "returned", "stuck"]),
    reason: fault.optional(),
    feeCents: cents.optional(),
  }),
  z.strictObject({ none: yes }),
  down,
]);
const taxState: Answer<TaxForms["state"]> = z.union([z.strictObject({ state: z.enum(["none", "done", "fix"]) }), down]);

/** Asks, and reads the answer, or throws. The log says which call it was, and never an id, an amount or what came back. */
async function readOrThrow<T>(call: string, shape: z.ZodType<T>, ask: () => Promise<unknown>): Promise<T> {
  try {
    return shape.parse(await ask());
  } catch (error) {
    alarm(`The provider's answer to ${call} can't be used: ${error instanceof Error ? error.name : "unknown"}`);
    throw new NoAnswer();
  }
}
const read = <T>(call: string, shape: z.ZodType<T>, notKnown: NoInfer<T>, ask: () => Promise<unknown>): Promise<T> =>
  readOrThrow(call, shape, ask).catch(() => notKnown);
const DOWN: Down = { down: true };

/** Each dispute is read by itself, so one that can't be read doesn't hide the others and their dates. It is passed on as `unread`. When none can be read, nothing is known. */
async function readDisputes(ask: () => Promise<unknown>): Promise<(ProviderDispute | { unread: true })[] | Down> {
  const rows = await read("disputes", disputeRows, DOWN, ask);
  if (!Array.isArray(rows)) return rows;
  const each = rows.map(row => oneDispute.safeParse(row).data ?? { unread: true as const }),
    unread = each.filter(row => "unread" in row).length;
  if (unread) alarm(`Disputes the provider sent that can't be read: ${unread} of ${rows.length}`);
  return unread && unread === rows.length ? DOWN : each;
}

export const readTakings = (port: Takings): Takings => ({
  name: port.name,
  costs: payment => readOrThrow("costs", costs, () => port.costs(payment)),
  disputes: since => readDisputes(() => port.disputes(since)),
  answer: (dispute, how) => read("answer", answered, "unsure", () => port.answer(dispute, how)),
  report: month => read("report", report, DOWN, () => port.report(month)),
});

export const readPayouts = (port: Payouts): Payouts => ({
  name: port.name,
  bankForm: (who, back) => read("bankForm", form(port.name), DOWN, () => port.bankForm(who, back)),
  person: who => read("person", person, DOWN, () => port.person(who)),
  held: () => read("held", held, DOWN, () => port.held()),
  // The money may have gone, so this is never a no.
  send: payout => read("send", sent, { unsure: true }, () => port.send(payout)),
  find: key => read("find", found, DOWN, () => port.find(key)),
});

export const readTaxForms = (port: TaxForms): TaxForms => ({
  name: port.name,
  form: (who, where, back) => read("form", form(port.name), DOWN, () => port.form(who, where, back)),
  state: who => read("state", taxState, DOWN, () => port.state(who)),
});
