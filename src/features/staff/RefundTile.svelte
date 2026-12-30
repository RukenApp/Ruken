<!-- A member's payments on their account (staff.html #acct .refundq, .refunded, .refundask and .askedm). One card gives the
     last payment back, or asks Money to. Reference: Xbox Game Pass's one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import type { AccountView } from "./rooms/find.browser.ts";
  import { REFUND_REASONS, type RefundView } from "./rooms/refunds.browser.ts";
  import { dayOf, dollars } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Phase = "rest" | "asking" | "saving" | "failed" | "done";
  export interface Sample {
    phase: Phase;
    reason?: string;
    says?: string;
  }
  let {
    view,
    refund = $bindable(),
    sample,
    blocked,
    asking = $bindable(false),
  }: {
    view: AccountView;
    /** Its payments, as the last press left them. */ refund: RefundView;
    /** For the catalogue. */ sample?: Sample;
    blocked: boolean;
    asking?: boolean;
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.refund,
    choices = REFUND_REASONS.map(value => ({ value, title: w.reasons[value] }));
  const first = untrack(() => sample);
  let phase = $state<Phase>(first?.phase ?? "rest"),
    reason = $state(first?.reason ?? ""),
    says = $state(first?.says ?? words.failed);
  let done = $state(first?.says ?? ""),
    language = $state(false);
  // The same press sent again keeps its key, so one whose answer was lost is not a second refund. One that was refused is over.
  let pending: { body: string; key: string } | undefined;
  let tile: HTMLElement,
    needed = $state<HTMLElement>();
  $effect.pre(() => {
    asking = phase === "asking" || phase === "saving" || phase === "failed";
  });

  const saving = $derived(phase === "saving"),
    last = $derived(refund.last),
    asks = $derived(refund.step === "ask");
  /** Somebody else asked, and this person can answer. */
  const yours = $derived(
    !!refund.waits && !refund.waits.mine && (refund.waits.seat === "second" || refund.waits.seat === "alone"),
  );
  const amount = $derived(last ? dollars(last.cents, locale) : "");

  function close() {
    reason = "";
    phase = "rest";
    // The button goes with the last payment, or while Money has the ask.
    void tick().then(() => giveFocus(tile?.querySelector("button") ?? tile, { preventScroll: true }));
  }

  async function press() {
    if (saving || !last) return;
    if (!reason) {
      says = words.shell.noReason;
      phase = "failed";
      // The list can be scrolled away under the button that asked for it.
      needed?.scrollIntoView({ block: "start" });
      return;
    }
    const order = { payment: last.id, reason, step: refund.step },
      body = JSON.stringify(order);
    if (pending?.body !== body) pending = { body, key: crypto.randomUUID() };
    phase = "saving";
    try {
      const response = await send(
        `/api/staff/accounts/${view.id}/refund`,
        { method: "POST", id: pending.key, body: order },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch,
      );
      if (response.ok) {
        const now = (await response.json()) as RefundView;
        done = asks ? w.asked : w.done(amount);
        refund = now;
        pending = undefined;
        close();
        phase = "done";
      } else {
        if (response.status === 409) pending = undefined;
        says =
          response.status === 429
            ? words.shell.limited
            : response.status === 409
              ? ((await response.json()) as { says: string }).says
              : response.status >= 500
                ? words.failed
                : words.shell.nogo;
        phase = "failed";
      }
    } catch {
      // It may have been kept, so nobody is told that nothing changed.
      says = words.failed;
      phase = "failed";
    }
  }
</script>

<div bind:this={tile} data-refund data-state={phase} inert={blocked} tabindex="-1">
  <Tile title={w.title}>
    {#if !refund.open}<p>{w.off}</p>
    {:else if !refund.may}<p>{w.notYours}</p>
    {:else}
      <p>{last ? w.paid(dayOf(last.at, locale), amount) : w.none}</p>
      {#if refund.given}<p class="hint">{w.given(dayOf(refund.given, locale))}</p>{/if}
      {#if refund.ask?.state === "waiting"}<p>{yours ? w.yours(refund.waits!.by ?? words.shell.left) : w.asked}</p>
      {:else if refund.ask?.state === "refused"}<p>
          {refund.step === "refund" || refund.step === "alone" ? w.failed : w.refused}
        </p>
      {:else if refund.ask}<p>{words.secondYes.no(refund.ask.by ?? words.shell.left)}</p>
        {#if refund.ask.why}<p>{words.secondYes.reason(refund.ask.why)}</p>{/if}{/if}
      {#if refund.step}<Button wide variant="quiet" onclick={() => (phase = "asking")}>{w.last}</Button>{/if}
    {/if}
  </Tile>
</div>
{#if asking && last}
  <Card
    open
    scrolls
    beside
    look="solid"
    title={asks ? w.askTitle(view.name) : w.question(amount, view.name)}
    busy={saving}
    onlanguage={() => (language = true)}
    onclose={() => {
      if (phase !== "done") close();
    }}
  >
    <div class="ask" inert={saving}>
      <p>{asks ? w.askLine : w.line}</p>
      {#if refund.step === "alone"}<p>{words.secondYes.solo}</p>{/if}
      <section bind:this={needed}>
        <h3>{words.standing.reason}</h3>
        <ChoiceList label={words.standing.reason} {choices} bind:value={reason} />
      </section>
    </div>
    {#snippet actions()}
      <p class="hint">{asks ? w.askHint : words.shell.inRecord}</p>
      <!-- A reason picked after "Pick a reason first" answers it. -->
      {#if phase === "failed" && !(reason && says === words.shell.noReason)}<FieldError text={says} />{/if}
      <Button wide state={saving ? "busy" : "rest"} busyWord={words.shell.saving} onclick={press}>
        {asks ? w.ask : w.go(amount)}
      </Button>
      <Button wide variant="quiet" state={saving ? "disabled" : "rest"} onclick={close}>{w.no}</Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}
{#if phase === "done"}<Toast
    message={done}
    stays={!!sample}
    ongone={() => {
      if (phase === "done") phase = "rest";
    }}
  />{/if}

<style>
  [data-refund]:focus {
    outline: none;
  }
  .ask,
  section {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  section {
    gap: var(--space-2);
  }
  h3,
  p {
    margin: 0;
  }
  h3 {
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
