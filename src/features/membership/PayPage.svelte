<!-- Xbox Game Pass checkout. Only the preview provider uses local card fields. -->
<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { waitOrLeave } from "../../lib/machines/budget.ts";
  import { payment, type PaymentState } from "../../lib/machines/payment.ts";
  import Button from "../../lib/ui/Button.svelte";
  import CardForm from "../../lib/ui/CardForm.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Note from "../../lib/ui/Note.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickJoiningWords } from "../../lib/words/joining/index.ts";
  import CryptoCard, { type CryptoState } from "./CryptoCard.svelte";
  import type { WallClip } from "./GameWall.svelte";
  import JoinFrame from "./JoinFrame.svelte";
  import MembershipSummary from "./MembershipSummary.svelte";
  import { fakeCardToken, type Method } from "./payment.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { together } from "../../lib/words/together.ts";

  type Sample =
    CryptoState | "loading" | "loadfail" | "blank" | "typing" | "bad" | "filled" | "paying" | "failed" | "offbuy";
  let {
    next,
    onback,
    clips,
    available = true,
    sample,
  }: {
    next: string;
    onback: () => void;
    clips: WallClip[];
    available?: boolean;
    sample?: Sample;
  } = $props();
  const { common, locale } = getWords(),
    w = pickJoiningWords(locale);
  const initial = untrack(() => sample);
  const complete = initial && ["filled", "paying", "failed", "offbuy"].includes(initial);
  let number = $state(complete ? "4242 4242 4242 4242" : initial === "typing" || initial === "bad" ? "4242" : "");
  let expires = $state(complete ? "08/29" : "");
  let code = $state(complete ? "737" : "");
  let name = $state(complete ? "Dana Reed" : "");
  let checked = $state(initial === "bad");
  const card = $derived(fakeCardToken(number));
  const ready = $derived(
    !!card && /^(0[1-9]|1[0-2])\s*\/?\s*\d{2}(?:\d{2})?$/.test(expires) && /^\d{3,4}$/.test(code) && !!name.trim(),
  );
  const examples: Partial<Record<Sample, PaymentState>> = {
    loading: "formLoading",
    loadfail: "formFailed",
    failed: "declined",
    offbuy: "offline",
    paying: "paying",
    crypto: "walletPick",
    cwait: "walletWaiting",
    scan: "walletScan",
    cfail: "walletNo",
  };
  let machine = $state.raw(
    payment.create(
      untrack(() => (initial ? (examples[initial] ?? "filling") : available ? "formLoading" : "formFailed")),
    ),
  );
  let loadingWallet = $state<"cloading" | "cloadfail" | null>(
    initial === "cloading" || initial === "cloadfail" ? initial : null,
  );
  const wallet = $derived<CryptoState | null>(
    loadingWallet ??
      ($machine === "walletPick"
        ? "crypto"
        : $machine === "walletWaiting"
          ? "cwait"
          : $machine === "walletScan"
            ? "scan"
            : $machine === "walletNo"
              ? "cfail"
              : null),
  );
  const busy = $derived($machine === "paying" || $machine === "paid");
  const failed = $derived($machine === "declined" || $machine === "offline");
  const bad = $derived(!!number && !card && checked);
  const drawn = $derived(
    wallet ??
      (busy
        ? "paying"
        : $machine === "formLoading"
          ? "loading"
          : $machine === "formFailed"
            ? "loadfail"
            : failed
              ? $machine === "offline"
                ? "offbuy"
                : "failed"
              : bad
                ? "bad"
                : ready
                  ? "filled"
                  : number || name || code || expires
                    ? "typing"
                    : "blank"),
  );
  let key = $state("");
  let request: AbortController | undefined;
  let previous: Method = "card";
  let previousApproval = true;
  let fields = $state<HTMLDivElement>();
  let action = $state<HTMLDivElement>();

  onMount(() => {
    key = crypto.randomUUID();
    if (!initial && available) void prepare(false);
    return () => request?.abort();
  });

  async function post(values: object) {
    request?.abort();
    const controller = (request = new AbortController());
    try {
      const response = await fetch("/api/membership/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: waitOrLeave(controller.signal),
        body: JSON.stringify({ idempotencyKey: key, next, ...values }),
      });
      if (response.status === 401) {
        location.replace("/join?next=" + encodeURIComponent(next));
        return { reason: "aborted" };
      }
      if (response.status === 503) return { reason: "unavailable" };
      return await response.json();
    } catch {
      return { reason: controller.signal.aborted ? "aborted" : "offline" };
    }
  }

  async function prepare(crypto: boolean) {
    if (!available) return location.reload();
    if (crypto) loadingWallet = "cloading";
    else machine = payment.create("formLoading");
    const result = await post({ prepare: true });
    if (result.reason === "aborted") return;
    if (crypto) {
      if (result.ok) machine = payment.create("walletPick");
      loadingWallet = result.ok ? null : "cloadfail";
    } else machine.send(result.ok ? "loaded" : "failed");
  }

  function fill() {
    request?.abort();
    loadingWallet = null;
    machine = payment.create("filling");
  }

  function another() {
    fill();
    number = expires = code = name = "";
    checked = false;
    void tick().then(() => giveFocus(fields?.querySelector("input")));
  }

  async function pay(method: Method, approved = true) {
    if (busy || (method === "card" && !ready)) return;
    previous = method;
    previousApproval = approved;
    if (method === "card") {
      machine = payment.create("filling");
      machine.send("complete");
      machine.send("pay");
    } else {
      machine = payment.create();
      machine.send("payNow");
    }
    const paymentToken =
      method === "card" ? card : method === "crypto" ? (approved ? "approved" : "cancelled") : undefined;
    const result = await post({ method, paymentToken });
    if (result.reason === "aborted") return;
    if (result.ok) {
      machine.send("paid");
      location.replace(result.location);
      return;
    }
    if (result.reason === "wallet_cancelled") machine = payment.create("walletNo");
    else if (result.reason === "unavailable") machine = payment.create("formFailed");
    else machine.send(result.reason === "declined" ? "declined" : "offline");
    await tick();
    giveFocus(action?.querySelector("button"));
  }
</script>

<JoinFrame onback={busy ? undefined : onback} busy={busy || !!wallet}>
  <main data-join data-state={drawn}>
    <h1>{w.free}</h1>
    <MembershipSummary {clips} />
    <Tile title={w.how}>
      {#if busy}
        <div class="wait" role="status"><Spinner />{w.joining}</div>
      {:else if drawn === "loadfail"}
        <FieldError text={w.loadfail} />
        <p>{w.retry}</p>
        <Button onclick={() => prepare(false)}>{common.tryAgain}</Button>
      {:else if drawn === "loading"}
        <CardForm now="loading" wallets={false} />
      {:else}
        <Note>{together(common.sentence(w.zero + " · " + w.noCharge), w.test)}</Note>
        <div
          bind:this={fields}
          onfocusout={event => {
            if (event.target instanceof HTMLInputElement && event.target.autocomplete === "cc-number") checked = true;
          }}
          oninput={() => {
            if (failed) fill();
          }}
        >
          <CardForm
            bind:number
            bind:expires
            bind:code
            bind:name
            now={bad ? "wrong" : ready ? "filled" : "blank"}
            onwallet={choice =>
              choice === "crypto" ? prepare(true) : pay(choice === "apple" ? "apple_pay" : "google_pay")}
          />
        </div>
        <div class="actions" bind:this={action}>
          {#if failed}
            <FieldError text={drawn === "offbuy" ? w.offline : w.failed} />
            <Button wide onclick={() => pay(previous, previousApproval)}>{common.tryAgain}</Button>
            <Button wide variant="quiet" onclick={another}>{w.another}</Button>
          {:else}
            <Button wide state={ready ? "rest" : "disabled"} onclick={() => pay("card")}>{w.free}</Button>
          {/if}
        </div>
      {/if}
    </Tile>
  </main>
</JoinFrame>

{#if wallet}
  <CryptoCard
    state={wallet}
    code={"ruken-preview:" + key}
    close={fill}
    back={() => (machine = payment.create("walletPick"))}
    choose={scan => {
      machine = payment.create("walletPick");
      machine.send(scan ? "otherPhone" : "thisDevice");
    }}
    retry={() => prepare(true)}
    respond={yes => pay("crypto", yes)}
  />
{/if}

<style>
  h1 {
    grid-column: 1 / -1;
  }
  main {
    grid-template-columns: minmax(0, 1fr);
  }
  .actions,
  .wait {
    display: grid;
    gap: var(--space-2);
  }
  .actions :global(button.quiet) {
    background: var(--felt);
  }
  .wait {
    min-height: var(--list-height);
    place-content: center;
    justify-items: center;
  }
  main :global(.wallets) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  main :global(.wallets button.button.quiet) {
    background: var(--chalk);
    color: var(--felt-deep);
    padding-inline: var(--space-1);
    font-size: var(--text-md);
    gap: var(--space-1);
    border-radius: var(--radius-field);
  }
  main :global(.wallets button:last-child) {
    grid-column: 1 / -1;
  }
  @media (min-width: 62.5rem) and (orientation: landscape) {
    main {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
    }
  }
  @media (max-height: 31.25rem) {
    main {
      max-width: var(--card-width-sideways);
    }
    main :global(.wallets) {
      grid-template-columns: 1fr 1fr 1.4fr;
    }
    main :global(.wallets button:last-child) {
      grid-column: auto;
    }
    main :global(.wallets button.button.quiet) {
      min-height: var(--target-small);
    }
    .actions {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .actions :global(p),
    .actions :global(button:only-child) {
      grid-column: 1 / -1;
    }
    h1 {
      display: none;
    }
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    main :global(aside) {
      order: 2;
    }
    main :global(.tile:has(.pay)) {
      padding-top: var(--space-3);
    }
    .actions {
      position: sticky;
      bottom: 0;
      padding-block: var(--space-2);
      background: var(--pg-card);
    }
    main:has(:global(input:focus)) .actions {
      position: static;
    }
  }
  @media (max-width: 37.5rem) {
    main :global(.wallets button.button.quiet) {
      font-size: var(--text-xs);
    }
  }
</style>
