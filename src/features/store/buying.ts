import { captureException } from "@sentry/sveltekit";
import { systemClock, type Clock } from "../../lib/clock.ts";
import { realClock, WAIT_BUDGET_MS, type Clock as Timers } from "../../lib/machines/budget.ts";
import type { Viewer } from "../accounts/accounts.ts";
import type { Answer } from "../actions/actions.ts";
import { keepPaymentEvent, takePaymentEvent } from "../membership/membership.ts";
import type { Bought, BuyAsk, PaidEvent, StorePayments } from "./ports.ts";
import {
  addSale,
  buyLimiter,
  checkoutOf,
  checkoutOfSession,
  closeCheckout,
  dropCheckout,
  holdBuyer,
  holdMaker,
  holdPayer,
  inOneGo,
  openCheckout,
  owns,
  pressAgain,
  reopenCheckout,
  saleBefore,
  saveSession,
  shelfWith,
  startCheckout,
  startedCheckout,
  type Paused,
  type Shelf,
} from "./repository.ts";
import type { Extra } from "./rows.ts";
import { buyStep, onSale } from "./shop.ts";

const METHODS: readonly unknown[] = ["card", "apple_pay", "google_pay", "crypto"];
const LIMIT = { max: 10, windowMs: 60_000 };

/** What the card sent, or null for any other shape. One that names a price is another shape. */
export function readBuy({ method, token, version, ...rest }: Record<string, unknown>): BuyAsk | null {
  if (
    Object.keys(rest).length ||
    !METHODS.includes(method) ||
    (token !== undefined && typeof token !== "string") ||
    !Number.isInteger(version) ||
    (version as number) < 1
  )
    return null;
  return { method, token, version } as BuyAsk;
}

interface Buying {
  payments: StorePayments;
  paused: Paused;
  clock?: Clock;
  timers?: Timers;
}
type Checkout = NonNullable<Awaited<ReturnType<typeof checkoutOf>>>;
/** A checkout to go on with, or what there is to say instead. */
type Step = { go: Checkout } | { say: Bought };

const say = (state: Exclude<Bought["state"], "changed" | "unsure">): Step => ({ say: { state } });
const unsure = ({ extraVersion, priceCents }: Checkout): Bought => ({
  state: "unsure",
  version: extraVersion,
  priceCents,
});
const changed = ({ version, priceCents }: Extra): Step => ({ say: { state: "changed", version, priceCents } });

/** Why this person can't start buying this now, or the extra as it is sold today. */
function today(shelf: Shelf | null, extraId: string, viewer: Viewer, now: Date) {
  const extra = shelf?.extras.find(({ id }) => id === extraId);
  if (!shelf || !extra || !onSale(extra, { ...shelf, storeOff: false }, now)) return "gone";
  if (shelf.storeOff) return "store-off";
  const step = buyStep("open", shelf, viewer, now);
  return step === "none" ? "gone" : step === "card" ? extra : step;
}

/**
 * One press of Pay (spec slice 9, section 3.4). Whatever the provider answers, late, twice or never, a person pays for an extra
 * once and then has it. The provider is asked only between transactions, so nothing is held while it thinks.
 */
export async function buy(
  viewer: Viewer,
  extraId: string,
  ask: BuyAsk,
  { payments, paused, clock = systemClock, timers = realClock }: Buying,
): Promise<Answer> {
  if (payments.name === "off") return 404;
  const { userId } = viewer,
    provider = payments.name,
    now = () => new Date(clock.epochMs());
  // An earlier press may have been paid since. What is theirs is told, whether or not anyone can buy.
  if (await paused())
    return {
      result: { state: (await inOneGo(tx => owns(tx, userId, extraId))) ? "yours" : "paused" } satisfies Bought,
    };
  const limit = await buyLimiter().hit("api:buy:" + userId, LIMIT);
  if (!limit.allowed) return { limited: limit.retryAfterSeconds };

  const opened = await inOneGo(async (tx): Promise<Step> => {
    if (!(await holdBuyer(tx, userId))) return say("sign-in");
    if (await owns(tx, userId, extraId)) return say("yours");
    const started = await startedCheckout(tx, userId, extraId);
    // A payment that was started is finished first, whatever has changed since. The card must have shown its price.
    if (started?.state === "paying")
      return started.extraVersion === ask.version
        ? { go: await pressAgain(tx, started.id, now()) }
        : { say: unsure(started) };
    const extra = today(await shelfWith(tx, extraId, userId), extraId, viewer, now());
    if (typeof extra === "string") return say(extra);
    if (extra.version !== ask.version) return changed(extra);
    if (started?.extraVersion === ask.version) return { go: await pressAgain(tx, started.id, now()) };
    if (started) await closeCheckout(tx, started.id);
    return { go: await openCheckout(tx, extra, userId, provider, now()) };
  });
  if ("say" in opened) return { result: opened.say };

  try {
    return { result: await finish(opened.go) };
  } catch (cause) {
    // Nobody can tell from here what the provider did. The checkout still can: the next press goes on with it.
    captureException(cause);
    return { result: unsure(opened.go) };
  }

  async function finish({ id, priceCents, providerSessionId }: Checkout): Promise<Bought> {
    if (!providerSessionId)
      await saveSession(id, (await inTime(payments.open({ id, cents: priceCents }), timers)).sessionId);

    // Another tab may have closed, started, paid or reopened it since, or the person may have left. Only what is read here is paid.
    const started = await inOneGo(async (tx): Promise<Step> => {
      if (!(await holdBuyer(tx, userId))) return say("sign-in");
      if (await owns(tx, userId, extraId)) return say("yours");
      const checkout = await checkoutOf(tx, id);
      // Buying may have been turned off meanwhile. Then nothing starts, and a payment that did start waits.
      if (await paused(tx)) return checkout?.state === "paying" ? { say: unsure(checkout) } : say("paused");
      if (checkout?.state === "paying") return { go: checkout };
      // Nothing is being taken, so it starts only if this person could still buy it at the price on the card.
      const extra = today(await shelfWith(tx, extraId, userId), extraId, viewer, now());
      if (typeof extra === "string") return say(extra);
      return checkout?.state === "open" && checkout.extraVersion === extra.version
        ? { go: await startCheckout(tx, id) }
        : changed(extra);
    });
    if ("say" in started) return started.say;

    const { attempt } = started.go,
      session = started.go.providerSessionId!;
    const answer = await inTime(
      payments.pay(session, { method: ask.method, token: ask.token }, `${id}:${attempt}`),
      timers,
    );
    if ("paid" in answer) return { state: (await settle(answer.paid, provider, now())) ? "ask-help" : "yours" };
    if ("unsure" in answer) return unsure(started.go);
    return inOneGo(async (tx): Promise<Bought> => {
      const status = await holdPayer(tx, userId);
      // An event can have settled it before this older answer came.
      if (await owns(tx, userId, extraId)) return { state: "yours" };
      await (status === "deleted" ? dropCheckout : reopenCheckout)(tx, id, attempt);
      return { state: answer.refused === "declined" ? "declined" : "wallet-no" };
    });
  }
}

/** The provider's answer, or an error once the wait budget has passed. It may still take the money after that. */
async function inTime<T>(answer: Promise<T>, timers: Timers): Promise<T> {
  let timer: unknown;
  const late = new Promise<never>((_, fail) => {
    timer = timers.setTimeout(() => fail(new Error("The payment provider gave no answer")), WAIT_BUDGET_MS);
  });
  try {
    return await Promise.race([answer, late]);
  } finally {
    timers.clearTimeout(timer);
  }
}

/**
 * Gives a person what a payment paid for, once for each event. Null when it did, now or before, and otherwise why it couldn't. The
 * reason is kept with the event, for a person to look at. The buyer comes from the checkout, never from the event.
 */
export async function settle(event: PaidEvent, provider: "fake" | "coinflow", at: Date): Promise<string | null> {
  await keepPaymentEvent({ provider, deliveryId: event.deliveryId, payload: event }, at);
  return inOneGo(async tx => {
    const kept = await takePaymentEvent(tx, event.deliveryId);
    if (!kept) throw new Error("A kept payment event is gone");
    if (kept.done) return kept.error;
    const end = async (why: string | null) => {
      await kept.finish(at, why);
      return why;
    };
    const named = await checkoutOfSession(tx, event.sessionId);
    if (named) await holdPayer(tx, named.userId);
    // Read again now that nothing else can move it. A purge may have deleted it meanwhile.
    const checkout = named && (await checkoutOfSession(tx, event.sessionId));
    if (!checkout) return end("No checkout has this session");
    const sale = await saleBefore(tx, checkout, event.paymentId);
    // A provider may tell of one payment in two events.
    if (sale)
      return end(
        sale.checkoutId === checkout.id && sale.providerPaymentId === event.paymentId
          ? null
          : "Paid for what was already sold",
      );
    if (event.cents !== checkout.priceCents) return end("The amount isn't the checkout's price");
    await addSale(tx, checkout, await holdMaker(tx, checkout.extra.gameId), event.paymentId, at);
    return end(null);
  });
}
