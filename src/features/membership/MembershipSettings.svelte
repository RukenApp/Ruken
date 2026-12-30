<!-- A person's own membership in Settings (profile.html #smemp, #cancelqp and #refundqp): what they have, cancel, keep it, get this
     month's money back, join again. Reference: Xbox Game Pass's own membership page, one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { watchInputWay } from "../../lib/pad/input-way.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStoreWords } from "../../lib/words/store/index.ts";
  import type { Mine, Press } from "./mine.ts";

  type Ask = "cancel" | "refund";
  let {
    membership,
    onback,
    onclose,
    onlanguage,
    onjoin,
    sample,
  }: {
    membership: Mine;
    onback: () => void;
    onclose: () => void;
    onlanguage: () => void;
    onjoin: () => void;
    /** For the catalogue. */ sample?: { asking?: Ask; phase?: "busy" | "failed" };
  } = $props();
  const { locale, gettingIn } = getWords();
  const w = pickStoreWords(locale).membership;
  const first = untrack(() => sample);
  // WebKit counts a focus given back after a press as a key's, so the ring asks which it was.
  watchInputWay();
  // What the last press left, until the page is read again.
  let mine = $derived(membership);
  let asking = $state<Ask | null>(first?.asking ?? null),
    phase = $state<"rest" | "busy" | "failed">(first?.phase ?? "rest");
  let pressed = $state<Press | "refund">(first?.asking ?? "keep"),
    failure = $state(w.cancel.failed);
  let panel = $state<HTMLElement>(),
    said = $state<HTMLElement>();
  const busy = $derived(phase === "busy");

  // The person's own time zone, because the day they read has to be the day it ends where they are.
  const day = (at: string) => new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(at));
  const price = (cents: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(cents / 100);
  const says = $derived.by((): { over?: string; title: string; lines: string[] } => {
    switch (mine.state) {
      case "free":
        return { over: w.member, title: w.free, lines: [w.freeLine] };
      case "paid":
        return {
          ...(mine.cents ? { over: w.member, title: w.paid(price(mine.cents)) } : { title: w.member }),
          lines: [mine.started ? w.refund.started : mine.renews ? w.next(day(mine.until)) : w.until(day(mine.until))],
        };
      case "canceling":
        return {
          over: w.cancelled,
          title: mine.started ? w.refund.started : w.until(day(mine.until)),
          lines: [w.untilLine],
        };
      case "none":
        return { over: w.not, title: w.none, lines: [w.free, w.freeLine] };
      case "refunded":
        return {
          over: w.refund.title,
          title: w.refund.done(price(mine.cents)),
          lines: [mine.stays ? w.refund.stays : w.refund.doneLine],
        };
    }
  });
  /** What they can have back by themselves now, or 0. */
  const money = $derived(mine.state === "paid" ? mine.back : 0);
  const question = $derived(
    mine.state !== "paid"
      ? [w.cancel.free]
      : asking === "refund"
        ? [mine.stays ? w.refund.lineStays : w.refund.line]
        : [mine.started ? w.refund.started : w.cancel.paid(day(mine.until)), w.cancel.paidLine],
  );
  const stateOf = (press: Press | "refund") => (pressed === press ? phase : busy ? "disabled" : "rest");

  async function back() {
    if (busy) return;
    // The answer that never came can still have cancelled it, so what this page knew may be old. Settings reads it again.
    if (phase === "failed") return onback();
    const left = asking;
    asking = null;
    await tick();
    giveFocus(panel?.querySelector(`[data-ask=${left}] button`));
  }

  async function press(event: MouseEvent, what: Press | "refund") {
    // The second click of a double one can land on a button that came after the first: Keep where Cancel was.
    if (busy || event.detail > 1) return;
    // Keep takes back a cancel that may have landed. Nothing takes a refund back.
    if (what === "keep" && (asking === "refund" || (asking && phase === "rest"))) return back();
    const own = w[what === "refund" ? "refund" : "cancel"];
    pressed = what;
    phase = "busy";
    // No answer, or one that broke on the way, can still have landed.
    failure = own.unsure;
    try {
      const response = await fetch("/api/membership/" + what, {
        method: "POST",
        headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: "{}",
        signal: AbortSignal.timeout(WAIT_BUDGET_MS),
      });
      if (response.status === 401) return location.replace("/settings/membership");
      if (!response.ok) {
        if (response.status < 500)
          failure =
            response.status === 429
              ? gettingIn.many
              : what === "refund" && response.status === 409
                ? w.refund.refused
                : own.failed;
        throw new Error("Membership unavailable");
      }
      mine = (await response.json()) as Mine;
    } catch {
      phase = "failed";
      return;
    }
    asking = null;
    phase = "rest";
    // The words take the focus, not the next button: a press too many must not undo this one.
    await tick();
    giveFocus(said);
  }

  /** The answer can come between the two clicks of a double one. The second must not take the focus from the words. */
  function keepSaid(event: MouseEvent) {
    if (event.detail > 1 && said && document.activeElement === said) event.preventDefault();
  }
</script>

<svelte:window onmousedown={keepSaid} />

<!-- Once the money was asked for, this button can't promise to keep anything. It only goes back. -->
{#snippet keep(variant: "main" | "quiet")}
  <Button wide {variant} data-pad-first="" state={stateOf("keep")} onclick={event => press(event, "keep")}>
    {asking === "refund" && phase !== "rest" ? w.refund.back : w.cancel.keep}
  </Button>
{/snippet}

{#if asking}
  <Card
    open
    look="solid"
    title={asking === "refund" ? w.refund.ask(price(money)) : w.cancel.ask}
    {busy}
    onback={back}
    onclose={back}
    {onlanguage}
  >
    <div data-membership data-state={phase === "rest" ? "asking-" + asking : phase} class="list">
      {#each question as line (line)}<p>{line}</p>{/each}
    </div>
    {#snippet actions()}
      {#if phase === "failed"}<FieldError text={failure} />{/if}
      {#if asking === "refund"}<Button
          wide
          state={stateOf("refund")}
          busyWord={w.refund.sending}
          onclick={event => press(event, "refund")}
        >
          {w.refund.yes(price(money))}
        </Button>
      {:else}<Button
          wide
          state={stateOf("cancel")}
          busyWord={w.cancel.sending}
          onclick={event => press(event, "cancel")}
        >
          {w.cancel.go}
        </Button>{/if}
      {@render keep("quiet")}
    {/snippet}
  </Card>
{:else}
  <Card open look="solid" title={w.title} {busy} {onback} {onclose} {onlanguage}>
    <div data-membership data-state={phase === "rest" ? mine.state : phase} class="list" bind:this={panel}>
      <div class="box has" role="status" tabindex="-1" bind:this={said}>
        {#if says.over}<span>{says.over}</span>{/if}
        <strong>{says.title}</strong>
        {#each says.lines as line (line)}<p>{line}</p>{/each}
      </div>
      {#if mine.state === "free" || mine.state === "paid"}
        <div class="box rows">
          {#if money}<div data-ask="refund">
              <Row icon="coin" title={w.refund.go} onclick={() => (asking = "refund")} />
            </div>{/if}
          <div class="cancel" data-ask="cancel">
            <Row icon="close" title={w.cancel.go} onclick={() => (asking = "cancel")} />
          </div>
        </div>
        {#if money}<p class="only">{w.refund.only}</p>{/if}
      {/if}
    </div>
    {#snippet actions()}
      {#if mine.state === "canceling"}
        {#if phase === "failed"}<FieldError text={failure} />{/if}
        {@render keep("main")}
      {:else if mine.state === "none" || (mine.state === "refunded" && !mine.stays)}
        <Button wide data-pad-first="" onclick={onjoin}>
          {mine.state === "none" && !mine.before ? w.join : w.again}
        </Button>
      {/if}
    {/snippet}
  </Card>
{/if}

<style>
  .list {
    display: grid;
    gap: var(--space-3);
  }
  .box {
    background: var(--felt-raised);
    border-radius: var(--radius-box);
  }
  .has {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4);
    outline: none;
  }
  span {
    color: var(--pay-light);
    font-weight: var(--weight-strong);
    font-size: var(--text-sm);
  }
  strong {
    font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--font-display);
    text-wrap: balance;
  }
  .only {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .rows > :first-child :global(.row) {
    border-top: 0;
  }
  .cancel :global(:is(.title, .mark)) {
    color: var(--coral-light);
  }
</style>
