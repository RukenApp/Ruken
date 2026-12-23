<!-- A person's own membership in Settings (profile.html #smemp and #cancelqp): what they have, cancel, keep it, join again.
     Reference: Xbox Game Pass's own membership page, one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStoreWords } from "../../lib/words/store/index.ts";
  import type { Mine, Press } from "./mine.ts";

  let { membership, onback, onclose, onlanguage, onjoin, sample }: {
    membership: Mine; onback: () => void; onclose: () => void; onlanguage: () => void; onjoin: () => void;
    /** For the catalogue. */ sample?: { asking?: boolean; phase?: "busy" | "failed" };
  } = $props();
  const { locale, gettingIn } = getWords();
  const w = pickStoreWords(locale).membership;
  const first = untrack(() => sample);
  // What the last press left, until the page is read again.
  let mine = $derived(membership);
  let asking = $state(!!first?.asking), phase = $state<"rest" | "busy" | "failed">(first?.phase ?? "rest");
  let pressed = $state<Press>(first?.asking ? "cancel" : "keep"), failure = $state(w.cancel.failed);
  let panel = $state<HTMLElement>(), said = $state<HTMLElement>();
  const busy = $derived(phase === "busy");

  // The person's own time zone, because the day they read has to be the day it ends where they are.
  const day = (at: string) => new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(at));
  const price = (cents: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }).format(cents / 100);
  const says = $derived.by((): { over?: string; title: string; lines: string[] } => {
    switch (mine.state) {
      case "free": return { over: w.member, title: w.free, lines: [w.freeLine] };
      case "paid": return { ...mine.cents ? { over: w.member, title: w.paid(price(mine.cents)) } : { title: w.member },
        lines: [mine.renews ? w.next(day(mine.until)) : w.until(day(mine.until))] };
      case "canceling": return { over: w.cancelled, title: w.until(day(mine.until)), lines: [w.untilLine] };
      case "none": return { over: w.not, title: w.none, lines: [w.free, w.freeLine] };
    }
  });
  const question = $derived(mine.state === "paid" ? [w.cancel.paid(day(mine.until)), w.cancel.paidLine] : [w.cancel.free]);
  const stateOf = (press: Press) => pressed === press ? phase : busy ? "disabled" : "rest";

  async function back() {
    if (busy) return;
    // The answer that never came can still have cancelled it, so what this page knew may be old. Settings reads it again.
    if (phase === "failed") return onback();
    asking = false;
    await tick();
    giveFocus(panel?.querySelector("button"));
  }

  async function press(event: MouseEvent, what: Press) {
    // The second click of a double one can land on a button that came after the first: Keep where Cancel was.
    if (busy || event.detail > 1) return;
    if (what === "keep" && asking && phase === "rest") return back();
    pressed = what;
    phase = "busy";
    // No answer, or one that broke on the way, can still have landed.
    failure = w.cancel.unsure;
    try {
      const response = await fetch("/api/membership/" + what, {
        method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: "{}", signal: AbortSignal.timeout(WAIT_BUDGET_MS),
      });
      if (response.status === 401) return location.replace("/settings/membership");
      if (!response.ok) {
        if (response.status < 500) failure = response.status === 429 ? gettingIn.many : w.cancel.failed;
        throw new Error("Membership unavailable");
      }
      mine = await response.json() as Mine;
    } catch {
      phase = "failed";
      return;
    }
    asking = false;
    phase = "rest";
    // The words take the focus, not the next button: a press too many must not undo this one.
    await tick();
    giveFocus(said);
  }
</script>

{#snippet keep(variant: "main" | "quiet")}
  <Button wide {variant} data-pad-first="" state={stateOf("keep")} onclick={event => press(event, "keep")}>{w.cancel.keep}</Button>
{/snippet}

{#if asking}
  <Card open look="solid" title={w.cancel.ask} {busy} onback={back} onclose={back} {onlanguage}>
    <div data-membership data-state={phase === "rest" ? "asking-cancel" : phase} class="list">
      {#each question as line (line)}<p>{line}</p>{/each}
    </div>
    {#snippet actions()}
      {#if phase === "failed"}<FieldError text={failure} />{/if}
      <Button wide state={stateOf("cancel")} busyWord={w.cancel.sending} onclick={event => press(event, "cancel")}>{w.cancel.go}</Button>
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
        <div class="box cancel"><Row icon="close" title={w.cancel.go} onclick={() => asking = true} /></div>
      {/if}
    </div>
    {#snippet actions()}
      {#if mine.state === "canceling"}
        {#if phase === "failed"}<FieldError text={failure} />{/if}
        {@render keep("main")}
      {:else if mine.state === "none"}
        <Button wide data-pad-first="" onclick={onjoin}>{mine.before ? w.again : w.join}</Button>
      {/if}
    {/snippet}
  </Card>
{/if}

<style>
  .list { display: grid; gap: var(--space-3); }
  .box { background: var(--felt-raised); border-radius: var(--radius-box); }
  .has { display: grid; gap: var(--space-2); padding: var(--space-4); outline: none; }
  span { color: var(--pay-light); font-weight: var(--weight-strong); font-size: var(--text-sm); }
  strong { font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--font-display); text-wrap: balance; }
  .cancel :global(.row) { border-top: 0; }
  .cancel :global(:is(.title, .mark)) { color: var(--coral-light); }
</style>
