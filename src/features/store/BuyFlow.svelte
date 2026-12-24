<!-- Buying one extra (spec slice 9, sections 3.1 and 3.2): the turn a person has to take first, or the buy card wired to the
     Payment machine and to Ruken's own address. The price is only shown here: the server charges its own. A payment nobody has
     an answer to is finished, never started again. Reference: Game Pass (one card, one main action). -->
<script lang="ts">
  import { onMount, untrack, type ComponentProps } from "svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { payment, type PaymentState } from "../../lib/machines/payment.ts";
  import BuyCard from "../../lib/ui/BuyCard.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import SignInAskCard from "../../lib/ui/SignInAskCard.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import { pickStoreWords } from "../../lib/words/store/index.ts";
  import { GrownUpGate } from "../games/games.browser.ts";
  import type { Bought, Pay } from "./ports.ts";
  import type { BuyStep, ShownRow } from "./rows.ts";

  type Gate = ComponentProps<typeof GrownUpGate>;
  let { extra, step, game, test = false, opened, result, from, refresh, onplay, onbought, onclose }: {
    /** The extra as its store shows it, or nothing when it isn't in there. */
    extra?: ShownRow;
    step: BuyStep;
    game: { name: string; slug: string; marks: Gate["marks"] };
    /** The maker's own test (section 6.4): nothing is sent, and nobody pays. */
    test?: boolean;
    /** The game opened the card, not the person. */
    opened?: boolean;
    /** What an age check that came back here said. */
    result?: Gate["initial"];
    /** For the catalogue: where the card starts. */
    from?: PaymentState;
    /** Reads the store again. */
    refresh?: () => Promise<unknown>;
    onplay?: () => void;
    onbought?: (code: string) => void;
    onclose: () => void;
  } = $props();

  const words = getWords(), store = pickStoreWords(words.locale), w = store.card;
  const price = (cents: number) => makeFormat({ language: words.locale, timeZone: "UTC" }).price(cents, "USD");

  let open = $state(true);
  let testCard = $state("");
  /** What the card shows, and so what a press agrees to. */
  let offer = $state(untrack(() => extra?.paying ?? { version: extra?.version ?? 1, priceCents: extra?.priceCents ?? 0 }));
  let changed = $state(false);
  let sending = $state(false);
  /** An earlier press may have taken the money. Until the server says, nothing here may say that it didn't. */
  let checking = $state(false);
  /** What the server said instead of taking a payment. */
  let said = $state<Exclude<BuyStep, "card" | "none"> | "gone" | "paused">();
  const turn = $derived(said ?? (!extra ? "gone" : test || extra.owned || extra.paying ? "card" : step));

  let machine: ReturnType<typeof payment.create>;
  let now = $state<PaymentState>("choosing");
  function start(at: PaymentState) {
    machine = payment.create(at);
    machine.subscribe(next => (now = next));
  }
  start(untrack(() => from ?? (extra?.owned ? "paid" : extra?.paying ? "unsure" : "choosing")));
  type Arrow = Parameters<typeof machine.send>[0];
  /** Only an arrow the drawing has, so a doubled press does nothing. */
  const move = (arrow: Arrow) => { if (machine.can(arrow)) machine.send(arrow); };

  let here = true;
  onMount(() => () => { here = false; });
  const device = typeof window === "undefined" || !matchMedia("(pointer: coarse)").matches ? "computer" : Math.min(screen.width, screen.height) < 600 ? "phone" : "tablet";

  // --- Paying ---

  /** The last way that was tried. Someone back at an unanswered payment has none, and the server knows which one it was. */
  let last: Pay = { method: "card", token: "fake-card" };

  function pretend({ method, token }: Pay): Bought {
    if (method === "card" && token !== "fake-card") return { state: "declined" };
    return { state: method === "crypto" && token !== "approved" ? "wallet-no" : "yours" };
  }

  async function ask(how: Pay): Promise<Bought | { state: "offline" }> {
    if (test) return pretend(how);
    const lost = { state: "unsure", ...offer } as const;
    // Only what never left this device is sure to have taken nothing.
    if (!navigator.onLine) return checking ? lost : { state: "offline" };
    try {
      const response = await fetch(`/api/extras/${extra!.id}/buy`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...how, version: offer.version }),
        signal: AbortSignal.timeout(WAIT_BUDGET_MS),
      });
      if (response.ok) return await response.json() as Bought;
      if (response.status === 401) return { state: "sign-in" };
      if (response.status === 404 && !checking) return { state: "gone" };
    } catch { /* It is lost. */ }
    // Too many presses, a broken server and a lost connection all leave the money unknown.
    return lost;
  }

  async function pay(how: Pay) {
    if (sending) return;
    sending = true;
    last = how;
    const answer = await ask(how);
    if (answer.state === "yours") onbought?.(extra!.code);
    // The card may be gone by now. The store it left behind reads the truth from the server.
    if (!here) return;
    sending = checking = false;
    switch (answer.state) {
      case "yours": return move("paid");
      // A wallet hears of a card only when another tab's was turned down. Nothing was taken then either.
      case "declined": return move(machine.can("declined") ? "declined" : "no");
      case "wallet-no": return move("no");
      case "ask-help": return move("askHelp");
      case "offline": return move("offline");
      case "unsure":
        offer = { version: answer.version, priceCents: answer.priceCents };
        return move("unsure");
      case "changed":
        offer = { version: answer.version, priceCents: answer.priceCents };
        changed = true;
        testCard = "";
        start("choosing");
        await refresh?.();
        return;
      default: said = answer.state;
    }
  }

  function press(event: Arrow, how?: "saved" | "apple" | "google") {
    if (sending || !machine.can(event)) return;
    // A wallet that said no picks a place again before anything is asked.
    const again = event === "retry" && now !== "walletNo" && now !== "formFailed";
    if (now === "unsure") checking = true;
    if (event === "otherCard") testCard = "";
    machine.send(event);
    // The test cards need no loading. Coinflow's form will.
    if (now === "formLoading") machine.send("loaded");
    if (event === "payNow") void pay({ method: how === "google" ? "google_pay" : "apple_pay" });
    else if (event === "pay") void pay({ method: "card", token: testCard });
    else if (again) void pay(last);
  }
  $effect(() => { if (testCard && now === "filling") move("complete"); });

  // --- The turns before it. Each comes back to this extra, with nothing started ---

  const back = $derived(`/g/${game.slug}/store?buy=${extra?.code}`);
  function account(path: "/sign-in" | "/sign-up") {
    void goto(resolve(`${path}?next=${encodeURIComponent(back)}`), { shallow: true, reset: false, state: { account: true } });
  }
  $effect(() => {
    if (turn === "join") void goto(resolve(`/join?next=${encodeURIComponent(back)}`), { replace: true });
  });
  $effect(() => {
    if (turn !== "age-check" || result !== "waiting") return;
    const timer = setInterval(() => void refresh?.(), 3000);
    return () => clearInterval(timer);
  });
  async function checked() {
    await refresh?.();
    said = undefined;
  }
</script>

{#snippet form()}
  <ChoiceList bind:value={testCard} label={w.testCard} choices={[{ value: "fake-card", title: w.works }, { value: "fake-declined", title: w.turnedDown }]} />
{/snippet}
{#snippet wallet()}
  <Button wide state={sending ? "busy" : "rest"} busyWord={words.buy.paying} onclick={() => pay({ method: "crypto", token: "approved" })}>{w.walletYes}</Button>
  <Button wide variant="quiet" state={sending ? "disabled" : "rest"} onclick={() => pay({ method: "crypto", token: "cancelled" })}>{w.walletNo}</Button>
{/snippet}

{#if turn === "card" && extra}
  <BuyCard bind:open name={extra.name} price={price(offer.priceCents)} {now} {device} {checking} busy={sending} {form} {wallet} onevent={press} {onplay} {onclose}
    lines={{
      ...w, says: extra.says, picture: extra.picture,
      notes: [...(test ? [w.test] : []), ...(opened ? [w.opened(game.name)] : []), ...(changed && now === "choosing" ? [w.changed] : [])],
    }} />
{:else if turn === "gone" || turn === "paused"}
  <Card open title={extra?.name ?? store.title} {onclose}>
    <p role="alert" data-state={turn}>{turn === "gone" ? w.gone : store.paused}</p>
    {#snippet actions()}<Button wide onclick={onclose}>{w.back}</Button>{/snippet}
  </Card>
{:else if turn === "sign-in" && extra}
  <SignInAskCard open line={w.signIn(extra.name)} {onclose} onsignin={() => account("/sign-in")} onmake={() => account("/sign-up")} />
{:else if turn === "age-check" && extra}
  <GrownUpGate marks={game.marks} initial={result} next={back + "&checked=1"} go={words.buy.title(extra.name)} {onclose} onplay={checked} />
{/if}
