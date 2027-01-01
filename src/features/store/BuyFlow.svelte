<!-- Buying one extra (spec slice 9, sections 3.1 and 3.2): the turn a person has to take first, or the buy card wired to the
     Payment machine and to Ruken's own address. The price is only shown here: the server charges its own. A payment nobody has
     an answer to is finished, never started again. Reference: Game Pass (one card, one main action). -->
<script lang="ts">
  import { onMount, tick, untrack, type ComponentProps } from "svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { timedFetch, WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { payment, type PaymentState } from "../../lib/machines/payment.ts";
  import BuyCard from "../../lib/ui/BuyCard.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import SignInAskCard from "../../lib/ui/SignInAskCard.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import { pickPayingWords } from "../../lib/words/paying/index.ts";
  import { pickStoreWords } from "../../lib/words/store/index.ts";
  import { LazyGrownUpGate } from "../games/games.browser.ts";
  import type { Bought, Pay } from "./ports.ts";
  import type { BuyStep, ShownRow } from "./rows.ts";
  import { together } from "../../lib/words/together.ts";

  type Gate = ComponentProps<typeof LazyGrownUpGate>;
  let {
    extra,
    failed = false,
    step,
    game,
    test = false,
    playing = false,
    opened,
    result,
    from,
    refresh,
    onplay,
    onbought,
    onclose,
  }: {
    /** The extra as its store shows it, or nothing when it isn't in there. */
    extra?: ShownRow;
    /** The store didn't load, so nobody knows whether the extra is in there. */
    failed?: boolean;
    step: BuyStep;
    game: { name: string; slug: string; marks: Gate["marks"] };
    /** The maker's own test (section 6.4): nothing is sent, and nobody pays. */
    test?: boolean;
    /** It is over a game, which closes when the person goes to join. */
    playing?: boolean;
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

  const words = getWords(),
    { buy } = pickPayingWords(words.locale),
    store = pickStoreWords(words.locale),
    w = store.card;
  const price = (cents: number) => makeFormat({ language: words.locale, timeZone: "UTC" }).price(cents, "USD");

  /** What the button says that only closes the card: where that leads. */
  const leave = $derived(opened ? store.playing.keep : playing ? store.playing.back : w.back);

  let open = $state(true);
  let testCard = $state("");
  type Offer = Pick<ShownRow, "version" | "priceCents"> & Partial<Pick<ShownRow, "name" | "says" | "picture">>;
  /** What the card shows, and so what a press agrees to. Its words are always those of its version. */
  let offer = $state.raw<Offer>({ version: 0, priceCents: 0 });
  let changed = $state(false);
  let sending = $state(false);
  /** The store is being read again. */
  let reading = $state(false);
  /** An earlier press may have taken the money. Until the server says, nothing here may say that it didn't. */
  let doubt = false;
  /** The press on its way finishes that earlier one. */
  let checking = $state(false);
  /** What the server said instead of taking a payment. `unread` is a store, or a newer version, that couldn't be read. */
  let said = $state<Exclude<BuyStep, "card" | "none"> | "gone" | "paused" | "store-off" | "unread">();

  let machine: ReturnType<typeof payment.create>;
  let now = $state<PaymentState>("choosing");
  /** Buying was turned off under an open card. A payment on its way, or one nobody has an answer to, keeps it. */
  const stopped = () => (sending || now === "unsure" ? "card" : "paused");
  const turn = $derived(
    failed
      ? "unread"
      : (said ?? (!extra ? "gone" : test || extra.owned || extra.paying ? "card" : step === "none" ? stopped() : step)),
  );
  function start(at: PaymentState) {
    machine = payment.create(at);
    machine.subscribe(next => (now = next));
  }
  /** The store has only today's words, so a payment for an older version shows none, unless this card showed them before. */
  function offerOf({ version, priceCents }: Pick<Offer, "version" | "priceCents">): Offer {
    const words = [offer, extra].find(one => one?.version === version);
    return { version, priceCents, name: words?.name, says: words?.says, picture: words?.picture };
  }
  /** Starts the card from what the store says now. */
  function begin() {
    if (extra) {
      changed ||= offer.version > 0 && extra.version > offer.version;
      offer = offerOf(extra.paying ?? extra);
    }
    doubt = !!extra?.paying || !!extra?.pressed;
    testCard = "";
    start(extra?.owned ? "paid" : extra?.paying ? "unsure" : "choosing");
  }
  begin();
  untrack(() => {
    if (from) start(from);
  });
  type Arrow = Parameters<typeof machine.send>[0];
  /** Only an arrow the drawing has, so a doubled press does nothing. */
  const move = (arrow: Arrow) => {
    if (machine.can(arrow)) machine.send(arrow);
  };

  let here = true;
  onMount(() => () => {
    here = false;
  });
  const device =
    typeof window === "undefined" || !matchMedia("(pointer: coarse)").matches
      ? "computer"
      : Math.min(screen.width, screen.height) < 600
        ? "phone"
        : "tablet";

  // --- Paying ---

  /** The last way that was tried. Someone back at an unanswered payment has none, and the server knows which one it was. */
  let last: Pay = { method: "card", token: "fake-card" };

  function pretend({ method, token }: Pay): Bought {
    if (method === "card" && token !== "fake-card") return { state: "declined" };
    return { state: method === "crypto" && token !== "approved" ? "wallet-no" : "yours" };
  }

  async function ask(how: Pay): Promise<Bought | { state: "offline" }> {
    if (test) return pretend(how);
    const lost = { state: "unsure", version: offer.version, priceCents: offer.priceCents } as const;
    // Only what never left this device is sure to have taken nothing.
    if (!navigator.onLine) return doubt ? lost : { state: "offline" };
    try {
      const response = await timedFetch(`/api/extras/${extra!.id}/buy`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...how, version: offer.version }),
      });
      if (response.ok) {
        const answer = (await response.json()) as Bought;
        // Buying that is off looks only at what is theirs, so it can't say that an earlier press won't be paid.
        return doubt && answer.state === "paused" ? lost : answer;
      }
      if (response.status === 401) return { state: "sign-in" };
      if (response.status === 404 && !doubt) return { state: "gone" };
    } catch {
      /* It is lost. */
    }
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
    doubt = answer.state === "unsure";
    switch (answer.state) {
      case "yours":
        return move("paid");
      // A wallet hears of a card only when another tab's was turned down. Nothing was taken then either.
      case "declined":
        return move(machine.can("declined") ? "declined" : "no");
      case "wallet-no":
        return move("no");
      case "ask-help":
        return move("askHelp");
      case "offline":
        return move("offline");
      case "unsure":
        offer = offerOf(answer);
        return move("unsure");
      case "changed":
        newest = answer.version;
        return renew();
      default:
        said = answer.state;
    }
  }

  /** Reads the store again. One that gives no answer leaves the card as it was, and doesn't hold it for longer than any wait. */
  async function reread() {
    reading = true;
    await Promise.race([
      Promise.resolve(refresh?.()).catch(() => {}),
      new Promise(done => setTimeout(done, WAIT_BUDGET_MS)),
    ]);
    await tick();
    reading = false;
  }
  /** The version the server sells now. */
  let newest = 0;
  /** Nothing here can be paid for until the card shows that version's words with its price. */
  async function renew() {
    sending = true;
    await reread();
    if (!here) return;
    sending = false;
    if (failed || (extra && !extra.owned && !extra.paying && extra.version < newest)) {
      said = "unread";
      return;
    }
    begin();
    said = undefined;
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
  $effect(() => {
    if (testCard && now === "filling") move("complete");
  });

  // --- The turns before it. Each comes back to this extra, with nothing started ---

  const back = $derived(`/g/${game.slug}/store?buy=${extra?.code}`);
  function account(path: "/sign-in" | "/sign-up") {
    void goto(resolve(`${path}?next=${encodeURIComponent(back)}`), {
      shallow: true,
      reset: false,
      state: { account: true },
    });
  }
  const join = () => void goto(resolve(`/join?next=${encodeURIComponent(back)}`), { replace: true });
  $effect(() => {
    if (turn === "join" && !playing) join();
  });
  $effect(() => {
    if (turn !== "age-check" || result !== "waiting") return;
    const timer = setInterval(() => void refresh?.(), 3000);
    return () => clearInterval(timer);
  });
  async function checked() {
    if (reading) return;
    await reread();
    if (!here) return;
    begin();
    said = undefined;
  }
</script>

{#snippet form()}
  <ChoiceList
    bind:value={testCard}
    label={w.testCard}
    choices={[
      { value: "fake-card", title: w.works },
      { value: "fake-declined", title: w.turnedDown },
    ]}
  />
{/snippet}
{#snippet wallet()}
  <Button
    wide
    state={sending ? "busy" : "rest"}
    busyWord={reading ? w.checking : buy.paying}
    onclick={() => pay({ method: "crypto", token: "approved" })}
  >
    {w.walletYes}
  </Button>
  <Button
    wide
    variant="quiet"
    state={sending ? "disabled" : "rest"}
    onclick={() => pay({ method: "crypto", token: "cancelled" })}
  >
    {w.walletNo}
  </Button>
{/snippet}

{#if turn === "card" && extra}
  <!-- What they have once it is paid for is the extra as it is today. -->
  {@const about = now === "paid" ? extra : offer}
  <BuyCard
    bind:open
    name={about.name ?? extra.name}
    price={price(offer.priceCents)}
    {now}
    {device}
    checking={checking || reading}
    busy={sending}
    {form}
    {wallet}
    onevent={press}
    {onplay}
    {onclose}
    lines={{
      ...w,
      noRefund: test ? undefined : w.noRefund,
      back: opened ? undefined : leave,
      stay: opened ? leave : undefined,
      says: about.says,
      picture: about.picture,
      notes: [
        ...(test ? [w.test] : []),
        ...(opened ? [w.opened(game.name)] : []),
        ...(changed && now === "choosing" ? [w.changed] : []),
        ...(offer.says === undefined ? [w.older] : []),
      ],
    }}
  />
{:else if turn === "unread"}
  <Card open title={extra?.name ?? store.title} {onclose}>
    <p role="alert" data-state={turn}>{together(words.common.sentence(store.page.failed), store.page.failedLine)}</p>
    {#snippet actions()}<Button wide state={sending ? "busy" : "rest"} busyWord={words.common.loading} onclick={renew}>
        {store.page.retry}
      </Button>{/snippet}
  </Card>
{:else if turn === "gone" || turn === "paused" || turn === "store-off"}
  <Card open title={extra?.name ?? store.title} {onclose}>
    <p role="alert" data-state={turn}>{turn === "gone" ? w.gone : store.paused}</p>
    {#snippet actions()}<Button wide onclick={onclose}>{leave}</Button>{/snippet}
  </Card>
{:else if turn === "join" && playing && extra}
  <Card open title={extra.name} {onclose}>
    <p data-state={turn}>{w.join(game.name)}</p>
    {#snippet actions()}
      <Button wide onclick={join}>{store.membership.join}</Button>
      <Button wide variant="quiet" onclick={onclose}>{w.stay}</Button>
    {/snippet}
  </Card>
{:else if turn === "sign-in" && extra}
  <SignInAskCard
    open
    line={w.signIn(extra.name)}
    {onclose}
    onsignin={() => account("/sign-in")}
    onmake={() => account("/sign-up")}
  />
{:else if turn === "age-check" && extra}
  <LazyGrownUpGate
    marks={game.marks}
    initial={result}
    next={back + "&checked=1"}
    go={buy.title(extra.name)}
    {onclose}
    onplay={checked}
  />
{/if}
