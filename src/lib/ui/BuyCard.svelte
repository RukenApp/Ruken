<!-- Buying (components.md section 3, the Payment machine in section 9): one card for Join, the game page store, Extras
     while playing and buying in the phone apps. `now` is the Payment machine's state; each button sends one of its
     arrows through `onevent`, so a page drives the machine and the card only draws where it is. A store hands it `lines`,
     what it says about the thing being bought, and the card then says what can't be refunded beside every button that pays. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import CardForm from "./CardForm.svelte";
  import FieldError from "./FieldError.svelte";
  import Icon from "./Icon.svelte";
  import QRBox from "./QRBox.svelte";
  import Spinner from "./Spinner.svelte";
  import { tick, type Snippet } from "svelte";
  import type { PaymentState } from "../machines/payment.ts";
  import { payment } from "../machines/payment.ts";
  import { getWords } from "./words.ts";
  import { pickPayingWords } from "../words/paying/index.ts";
  import { giveFocus } from "./give-focus.ts";

  const words = getWords();

  type PaymentEvent = keyof (typeof payment.table)[PaymentState];
  /** How `payNow` pays: the saved card, Apple Pay or Google Pay. */
  type PayNow = "saved" | "apple" | "google";
  interface Lines {
    /** What players get, in its maker's words, and its picture. None for a payment whose version's words are gone. */
    says?: string;
    picture?: string | null;
    /** Said over the ways to pay: who opened the card, what changed, that it is a test. */
    notes?: string[];
    /** None in a test. Nobody pays there, so nothing about Coinflow or a refund is said. */
    noRefund?: string;
    /** The other way out once it is paid. None over a game that opened the card: Play it now goes back to it. */
    back?: string;
    /** On a card a game opened: the way back to it that pays nothing. */
    stay?: string;
    unsure: string;
    check: string;
    checking: string;
    askHelp: string;
  }

  let {
    open = $bindable(false),
    name,
    price,
    now = "choosing",
    device = "phone",
    saved,
    inApps = false,
    lines,
    checking = false,
    busy = false,
    form: ownForm,
    wallet,
    onevent,
    onplay,
    onclose,
  }: {
    open?: boolean;
    /** What is bought: "Frog Island". */
    name: string;
    /** The price as the page writes it: "$2.99". */
    price: string;
    now?: PaymentState;
    device?: "phone" | "tablet" | "computer";
    /** A saved card, as the page writes it: "Visa ending 4242". */
    saved?: string;
    /** In the phone apps the store's own sheet takes the money. */
    inApps?: boolean;
    lines?: Lines;
    /** While `paying`: it finishes a payment that may have been taken, so it doesn't say that it pays. */
    checking?: boolean;
    /** Something is on its way, so the card can't be closed. */
    busy?: boolean;
    /** The provider's own form, where the drawn one stands otherwise. */
    form?: Snippet;
    /** What there is to press while a wallet is asked. */
    wallet?: Snippet;
    onevent?: (event: PaymentEvent, how?: PayNow) => void;
    onplay?: () => void;
    onclose?: () => void;
  } = $props();
  const { buy: b, cardForm } = pickPayingWords(words.locale);
  const send = (event: PaymentEvent, how?: PayNow) => onevent?.(event, how);
  const form = $derived(
    now === "formLoading"
      ? "loading"
      : now === "formFailed"
        ? "failed"
        : now === "ready"
          ? "filled"
          : now === "filling"
            ? "blank"
            : undefined,
  );
  const ended = $derived(now === "askHelp" || now === "storeCancelled" || now === "storeFailed");
  const again = $derived(now === "declined" || now === "offline" || now === "walletNo");
  const asksWallet = $derived(now === "walletWaiting" || now === "walletScan");
  const shut = () => (open = false);

  // What was pressed goes when the card moves on. The card itself takes the focus, so a second press lands on nothing.
  let box = $state<HTMLElement>();
  $effect(() => {
    void now;
    void tick().then(() => {
      const dialog = box?.closest("dialog");
      if (dialog?.open && !dialog.contains(document.activeElement)) giveFocus(dialog);
    });
  });
</script>

{#if now === "paid"}
  <Card bind:open title={b.bought(name)} look="done" {onclose}>
    <span data-state={now}></span>
    {#if lines?.says}<p>{lines.says}</p>{/if}
    {#snippet actions()}
      <Button wide onclick={onplay}>{b.playNow}</Button>
      {#if lines?.back}<Button wide variant="quiet" onclick={shut}>{lines.back}</Button>{/if}
    {/snippet}
  </Card>
{:else}
  <!-- Back leaves only what hasn't been sent. A payment on its way, a wallet's too, is answered first. -->
  <Card
    bind:open
    title={b.title(name)}
    busy={busy || now === "paying"}
    onback={!busy && payment.table[now].back ? () => send("back") : undefined}
    {onclose}
  >
    <div class="buy" data-state={now} bind:this={box}>
      {#if lines}
        {#if lines.says}<div class="what">
            {#if lines.picture}<img src={lines.picture} alt="" />{/if}
            <p>{lines.says}</p>
          </div>{/if}
        {#each lines.notes ?? [] as note (note)}<p class="note" role="status">{note}</p>{/each}
      {/if}
      <p class="total"><span>{b.total}</span><b>{price}</b></p>
      {#if now === "choosing" && !inApps}
        <h3 class:roomy={lines?.stay}>{b.how}</h3>
        {#if saved}<p class="saved"><Icon name="card" size="small" /><span>{b.payWith} {saved}</span></p>{/if}
        <div class="ways first">
          <Button variant="quiet" onclick={() => send("payNow", "apple")}>
            <Icon name="apple" size="small" />{cardForm.applePay}
          </Button>
          <Button variant="quiet" onclick={() => send("payNow", "google")}>
            <Icon name="gpay" size="small" />{cardForm.googlePay}
          </Button>
          <Button variant="quiet" onclick={() => send("crypto")}><Icon name="coin" size="small" />{b.crypto}</Button>
          <Button variant="quiet" onclick={() => send("card")}>
            <Icon name="card" size="small" />{saved ? b.otherCard : b.addCard}
          </Button>
        </div>
      {:else if form}
        {#if ownForm}{@render ownForm()}{:else}<CardForm
            now={form}
            wallets={false}
            onretry={() => send("retry")}
          />{/if}
      {:else if now === "declined"}
        <FieldError text={b.declined} />
      {:else if now === "offline"}
        <FieldError text={b.offline} />
      {:else if now === "unsure" && lines}
        <FieldError text={lines.unsure} />
      {:else if now === "askHelp" && lines}
        <FieldError text={lines.askHelp} />
      {:else if now === "walletPick"}
        <p>{b.walletWhere}</p>
        <div class="ways">
          <Button variant="quiet" onclick={() => send("thisDevice")}>{b.walletHere[device]}</Button>
          <Button variant="quiet" onclick={() => send("otherPhone")}>{b.walletOther[device]}</Button>
        </div>
      {:else if now === "walletWaiting" || now === "storeSheet" || now === "storeWaiting"}
        <p class="wait" role="status"><Spinner />{now === "walletWaiting" ? b.walletWaiting : b.storeWaiting}</p>
      {:else if now === "walletScan"}
        <p>{b.walletScan}</p>
        <div class="qr"><QRBox name={b.title(name)} /></div>
      {:else if now === "walletNo"}
        <FieldError text={b.walletNo} />
      {:else if now === "storeCancelled"}
        <p role="status">{b.storeCancelled}</p>
      {:else if now === "storeFailed"}
        <FieldError text={b.storeFailed} />
      {/if}
      {#if !lines}<p class="safe">{now.startsWith("wallet") ? b.walletSafe : b.safe}</p>{/if}
    </div>
    {#snippet actions()}
      {#if now === "choosing"}
        <!-- With nothing to pay with yet, the ways above are what to press. -->
        <Button
          wide
          state={inApps || saved ? "rest" : "disabled"}
          onclick={() => (inApps ? send("store") : send("payNow", "saved"))}
        >
          {b.pay(price)}
        </Button>
        {#if lines?.stay}<Button wide variant="quiet" onclick={shut}>{lines.stay}</Button>{/if}
      {:else if form}
        <Button wide state={now === "ready" ? "rest" : "disabled"} onclick={() => send("pay")}>{b.pay(price)}</Button>
      {:else if now === "paying"}
        <Button wide state="busy" busyWord={checking && lines ? lines.checking : b.paying}>{b.pay(price)}</Button>
      {:else if now === "unsure"}
        <Button wide onclick={() => send("retry")}><Icon name="restart" size="small" />{lines?.check}</Button>
        <Button wide variant="quiet" onclick={shut}>{words.common.close}</Button>
      {:else if asksWallet && wallet}
        {@render wallet()}
      {:else if again}
        <Button wide onclick={() => send("retry")}><Icon name="restart" size="small" />{words.common.tryAgain}</Button>
        <Button wide variant="quiet" onclick={() => send("otherCard")}>{b.otherCard}</Button>
      {:else if ended}
        <Button wide variant="quiet" onclick={shut}>{words.common.close}</Button>
      {/if}
      {#if lines?.noRefund && !ended}<p class="safe">
          {now.startsWith("wallet") ? b.walletSafe : `${b.safe} ${lines.noRefund}`}
        </p>{/if}
    {/snippet}
  </Card>
{/if}

<style>
  .buy {
    display: grid;
    gap: var(--space-3);
  }
  .total {
    display: flex;
    justify-content: space-between;
    margin: 0;
    padding: var(--space-3);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  h3 {
    margin: 0;
    font: var(--weight-strong) var(--text-md) / 1.2 var(--font-text);
  }
  .what {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
  }
  .what p {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .what img {
    flex: none;
    width: 6rem;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    border-radius: var(--radius-field);
  }
  .buy .note {
    color: var(--chalk);
  }
  .saved {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin: 0;
  }
  .ways {
    display: grid;
    gap: var(--space-2);
  }
  .first {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .first :global(.button) {
    gap: var(--space-2);
    padding-inline: var(--space-1);
  }
  .first :global(.button:nth-child(n + 3)) {
    grid-column: 1 / -1;
  }
  /* On a phone the ways to pay show without scrolling, also where Keep playing stands under them. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .buy:has(.first) {
      gap: var(--space-2);
    }
    .roomy {
      display: none;
    }
  }
  .wait {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .qr {
    display: grid;
    place-items: center;
  }
  .safe {
    margin: 0;
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
