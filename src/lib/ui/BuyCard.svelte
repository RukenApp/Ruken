<!-- Buying (components.md section 3, the Payment machine in section 9): one card for Join, the game page store, Extras
     while playing and buying in the phone apps. `now` is the Payment machine's state; each button sends one of its
     arrows through `onevent`, so a page drives the machine and the card only draws where it is. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import CardForm from "./CardForm.svelte";
  import FieldError from "./FieldError.svelte";
  import Icon from "./Icon.svelte";
  import QRBox from "./QRBox.svelte";
  import Spinner from "./Spinner.svelte";
  import type { PaymentState } from "../machines/payment.ts";
  import { payment } from "../machines/payment.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  type PaymentEvent = keyof (typeof payment.table)[PaymentState];
  /** How `payNow` pays: the saved card, Apple Pay or Google Pay. */
  type PayNow = "saved" | "apple" | "google";

  let {
    open = $bindable(false),
    name,
    price,
    now = "choosing",
    device = "phone",
    saved,
    inApps = false,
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
    onevent?: (event: PaymentEvent, how?: PayNow) => void;
    onplay?: () => void;
    onclose?: () => void;
  } = $props();
  const b = words.buy;
  const send = (event: PaymentEvent, how?: PayNow) => onevent?.(event, how);
  const form = $derived(
    now === "formLoading" ? "loading" : now === "formFailed" ? "failed" : now === "ready" ? "filled" : now === "filling" ? "blank" : undefined,
  );
  const ended = $derived(now === "offline" || now === "walletNo" || now === "storeCancelled" || now === "storeFailed");
</script>

{#if now === "paid"}
  <Card bind:open title={b.bought(name)} look="done" {onclose}>
    <span data-state={now}></span>
    {#snippet actions()}<Button wide onclick={onplay}>{b.playNow}</Button>{/snippet}
  </Card>
{:else}
  <Card bind:open title={b.title(name)} {onclose}>
    <div class="buy" data-state={now}>
      <p class="total"><span>{b.total}</span><b>{price}</b></p>
      {#if now === "choosing" && !inApps}
        <h3>{b.how}</h3>
        {#if saved}<p class="saved"><Icon name="card" size="small" /><span>{b.payWith} {saved}</span></p>{/if}
        <div class="ways">
          <Button variant="quiet" onclick={() => send("payNow", "apple")}><Icon name="apple" size="small" />{words.cardForm.applePay}</Button>
          <Button variant="quiet" onclick={() => send("payNow", "google")}><Icon name="gpay" size="small" />{words.cardForm.googlePay}</Button>
          <Button variant="quiet" onclick={() => send("card")}><Icon name="card" size="small" />{saved ? b.otherCard : b.addCard}</Button>
          <Button variant="quiet" onclick={() => send("crypto")}><Icon name="coin" size="small" />{b.crypto}</Button>
        </div>
      {:else if form}
        <CardForm now={form} wallets={false} onretry={() => send("retry")} />
      {:else if now === "declined"}
        <FieldError text={b.declined} />
      {:else if now === "offline"}
        <FieldError text={b.offline} />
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
      <p class="safe">{now.startsWith("wallet") ? b.walletSafe : b.safe}</p>
    </div>
    {#snippet actions()}
      {#if now === "choosing"}
        <Button wide onclick={() => (inApps ? send("store") : saved ? send("payNow", "saved") : send("card"))}>{b.pay(price)}</Button>
      {:else if form}
        <Button wide state={now === "ready" ? "rest" : "disabled"} onclick={() => send("pay")}>{b.pay(price)}</Button>
      {:else if now === "paying"}
        <Button wide state="busy" busyWord={b.paying}>{b.pay(price)}</Button>
      {:else if now === "declined"}
        <Button wide onclick={() => send("retry")}><Icon name="restart" size="small" />{words.common.tryAgain}</Button>
        <Button wide variant="quiet" onclick={() => send("otherCard")}>{b.otherCard}</Button>
      {:else if ended}
        <Button wide variant="quiet" onclick={() => (open = false)}>{words.common.close}</Button>
      {/if}
    {/snippet}
  </Card>
{/if}

<style>
  .buy { display: grid; gap: var(--space-3); }
  .total { display: flex; justify-content: space-between; margin: 0; padding: var(--space-3); border-radius: var(--radius-field); background: var(--felt-raised); font: var(--weight-strong) var(--text-md) / 1 var(--font-text); }
  h3 { margin: 0; font: var(--weight-strong) var(--text-md) / 1.2 var(--font-text); }
  .saved { display: flex; align-items: center; gap: var(--space-2); margin: 0; }
  .ways { display: grid; gap: var(--space-2); }
  .wait { display: flex; align-items: center; gap: var(--space-2); }
  .qr { display: grid; place-items: center; }
  .safe { color: var(--sage); font-size: var(--text-sm); }
</style>
