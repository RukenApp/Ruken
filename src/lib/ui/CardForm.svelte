<!-- The card form (components.md section 5): Apple Pay, Google Pay and Pay with crypto above it, then the card's number,
     expiry, code and name in our colours. In the product the four boxes are Coinflow's own, inside our page; until the
     Payment slice wires Coinflow in, this block draws its frame and states with our fields standing in, so the screens
     can be built. States: loading, didn't load, blank, filled, wrong number. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import FieldError from "./FieldError.svelte";
  import Icon from "./Icon.svelte";
  import Spinner from "./Spinner.svelte";
  import TextField from "./TextField.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    now = "blank",
    number = $bindable(""),
    expires = $bindable(""),
    code = $bindable(""),
    name = $bindable(""),
    onretry,
    onwallet,
    wallets = true,
  }: {
    now?: "loading" | "failed" | "blank" | "filled" | "wrong";
    number?: string;
    expires?: string;
    code?: string;
    name?: string;
    onretry?: () => void;
    onwallet?: (wallet: "apple" | "google" | "crypto") => void;
    /** False where the way to pay was already picked (the Buy card's choosing step), so only the card shows. */
    wallets?: boolean;
  } = $props();
</script>

<div class="pay" data-state={now}>
  {#if wallets}
    <div class="wallets">
      <Button variant="quiet" wide onclick={() => onwallet?.("apple")}>
        <Icon name="apple" size="small" />{words.cardForm.applePay}
      </Button>
      <Button variant="quiet" wide onclick={() => onwallet?.("google")}>
        <Icon name="gpay" size="small" />{words.cardForm.googlePay}
      </Button>
      <Button variant="quiet" wide onclick={() => onwallet?.("crypto")}>
        <Icon name="coin" size="small" />{words.cardForm.crypto}
      </Button>
    </div>
    <p class="or">{words.cardForm.orCard}</p>
  {/if}
  {#if now === "loading"}
    <p class="wait" role="status"><Spinner />{words.cardForm.loading}</p>
  {:else if now === "failed"}
    <FieldError text={words.cardForm.failed} />
    <Button variant="quiet" onclick={onretry}><Icon name="restart" size="small" />{words.common.tryAgain}</Button>
  {:else}
    <div class="boxes rk-light-fields">
      <span class="whole">
        <TextField
          label={words.cardForm.number}
          bind:value={number}
          autocomplete="cc-number"
          inputmode="numeric"
          error={now === "wrong" ? words.cardForm.wrongNumber : undefined}
        />
      </span>
      <TextField label={words.cardForm.expires} bind:value={expires} autocomplete="cc-exp" inputmode="numeric" />
      <TextField label={words.cardForm.code} bind:value={code} autocomplete="cc-csc" inputmode="numeric" />
      <span class="whole"><TextField label={words.cardForm.name} bind:value={name} autocomplete="cc-name" /></span>
    </div>
  {/if}
</div>

<style>
  .pay {
    display: grid;
    gap: var(--space-3);
    width: 100%;
  }
  .wallets {
    display: grid;
    gap: var(--space-2);
  }
  .or {
    margin: var(--space-1) 0 0;
    text-align: center;
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
    color: var(--sage);
  }
  .wait {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-height: var(--list-height);
    margin: 0;
    color: var(--sage);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
  }
  .boxes {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }
  .whole {
    grid-column: 1 / -1;
  }
</style>
