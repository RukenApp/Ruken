<!-- Your call on an account (staff.html #acct .suspq, .liftq and .goneask): give a strike, suspend, lift, or ask to close
     it for good. Each opens one card that says what will happen first. Reference: Xbox Game Pass's one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { STEP_REASONS, STEPS, STRIKE_REASONS, SUSPEND_DAYS } from "../accounts/accounts.browser.ts";
  import { send } from "./send.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { ASK_WHY_LONGEST, askToClose } from "./rooms/asks.browser.ts";
  import type { AccountView } from "./rooms/find.browser.ts";
  import {
    LIFT_WHY_LONGEST,
    STRIKE_NOTE_LONGEST,
    type Decided,
    type Refused,
    type Standing,
  } from "./rooms/safety.browser.ts";
  import { dayOf } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Phase = "rest" | "asking" | "saving" | "failed" | "done";
  type Call = "strike" | "hold" | "lift" | "ban";
  export interface Sample {
    phase: Phase;
    call: Call;
    reason?: string;
    typed?: string;
    says?: string;
  }
  let {
    view,
    standing = $bindable(),
    sample,
    blocked,
    asking = $bindable(false),
  }: {
    view: AccountView;
    standing: Standing;
    /** For the catalogue. */ sample?: Sample;
    blocked: boolean;
    asking?: boolean;
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.standing,
    a = words.account;
  const first = untrack(() => sample);
  let phase = $state<Phase>(first?.phase ?? "rest"),
    call = $state<Call>(first?.call ?? "strike"),
    says = $state(first?.says ?? words.shell.nogo);
  let reason = $state(first?.reason ?? ""),
    days = $state("7"),
    typed = $state(first?.typed ?? ""),
    done = $state(first?.says ?? ""),
    language = $state(false);
  // The same press sent again keeps its key, so one whose answer was lost is not a second strike.
  let pending: { body: string; key: string } | undefined;
  let tile: HTMLElement,
    needed = $state<HTMLElement>();
  $effect.pre(() => {
    asking = phase === "asking" || phase === "saving" || phase === "failed";
  });

  const saving = $derived(phase === "saving"),
    hold = $derived(standing.hold),
    running = $derived(standing.holds.filter(({ state }) => state === "now"));
  /** Why nobody can decide here, or nothing when someone can. */
  const shut = $derived(
    view.own
      ? view.solo
        ? a.ownSolo
        : a.ownCall
      : !view.strikes
        ? a.notYours
        : standing.onStaff
          ? a.onStaff + ". " + a.onStaffLine
          : hold && !hold.until
            ? w.isGone
            : view.state === "leaving"
              ? standing.bans
                ? w.leavingBan
                : w.leaving
              : null,
  );
  /** Nobody else could answer, so the ask and its yes are one press here. An ask whose yes was lost is still theirs to finish. */
  const alone = $derived(standing.bans === "alone" || (!!standing.ask?.mine && standing.ask.seat === "alone"));
  const titles = $derived({
    strike: w.giving(view.name),
    hold: w.suspending(view.name),
    lift: w.lifting(running.length || 1),
    ban: w.banning(view.name),
  });
  const does = $derived({
    strike: w.give,
    hold: w.suspend,
    lift: running.length > 1 ? w.liftAll : w.lift,
    ban: alone ? w.doBan : w.askBan,
  });
  const reasons = $derived(
    (call === "strike" ? STEP_REASONS : STRIKE_REASONS).map(value => ({ value, title: w.reasons[value] })),
  );

  function open(next: Call) {
    call = next;
    phase = "asking";
  }
  /** The button that opened the card, or the next one left when the press took it away. */
  const refocus = () =>
    void tick().then(() =>
      giveFocus(tile?.querySelector<HTMLElement>(`[data-call=${call}]`) ?? tile?.querySelector("button") ?? tile, {
        preventScroll: true,
      }),
    );
  function close() {
    reason = typed = "";
    days = "7";
    phase = "rest";
    refocus();
  }

  /** Asks for the account to be closed for good, and answers it too for someone who is alone. */
  async function ban() {
    phase = "saving";
    const after = await askToClose(standing, { account: view.id, reason, why: typed.trim() }, words);
    standing = after.now;
    if (after.says) {
      says = after.says;
      phase = "failed";
      return;
    }
    done = hold && !hold.until ? w.banned : w.asked;
    close();
    phase = "done";
  }

  async function press() {
    if (saving) return;
    const missing =
      call !== "lift" && !reason
        ? words.shell.noReason
        : (call === "lift" || call === "ban") && !typed.trim() && words.shell.noWhy;
    if (missing) {
      says = missing;
      phase = "failed";
      // What is missing can be scrolled away under the button that asked for it.
      needed?.scrollIntoView({ block: "start" });
      return;
    }
    if (call === "ban") return ban();
    const order =
      call === "strike"
        ? { do: call, reason, note: typed, step: standing.next }
        : call === "hold"
          ? { do: call, reason, note: typed, days: Number(days) }
          : { do: call, holds: running.map(({ id }) => id), why: typed };
    const body = JSON.stringify(order);
    if (pending?.body !== body) pending = { body, key: crypto.randomUUID() };
    phase = "saving";
    try {
      const response = await send(
        `/api/staff/accounts/${view.id}/standing`,
        { method: "POST", id: pending.key, body: order },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch,
      );
      if (response.ok) {
        const decided = (await response.json()) as Decided,
          until = decided.until && dayOf(decided.until, locale);
        done =
          call === "lift" ? w.liftDone : call === "hold" ? w.suspended(until!) + "." : until ? w.off(until) : w.warned;
        standing = decided.standing;
        pending = undefined;
        close();
        phase = "done";
      } else {
        says = response.status === 429 ? words.shell.limited : response.status >= 500 ? words.failed : words.shell.nogo;
        // The card then shows how the account stands now, so the next press is about that.
        if (response.status === 409) ({ says, standing } = (await response.json()) as Refused);
        phase = "failed";
      }
    } catch {
      // It may have been kept, so nobody is told that nothing changed.
      says = words.failed;
      phase = "failed";
    }
  }
</script>

<div bind:this={tile} data-account-call data-state={phase} inert={blocked} tabindex="-1">
  <Tile title={words.call}>
    {#if shut}<p>{shut}</p>
    {:else}
      {#if hold?.until}
        <p>{w.suspended(dayOf(hold.until, locale))}</p>
        {#if view.lifts}<Button wide variant="quiet" data-call="lift" onclick={() => open("lift")}>{does.lift}</Button>
        {:else}<p class="hint">{w.leadsOnly}</p>{/if}
      {/if}
      {#if standing.next === "forGood"}<p class="hint">{w.last}</p>
      {:else}<Button wide variant="quiet" data-call="strike" onclick={() => open("strike")}>{w.give}</Button>{/if}
      {#if !hold}<Button wide variant="remove" data-call="hold" onclick={() => open("hold")}>{w.suspend}</Button>{/if}
    {/if}
    {#if standing.bans}<Button wide variant="remove" data-call="ban" onclick={() => open("ban")}>{w.ban}</Button>{/if}
  </Tile>
</div>
{#if asking}
  <Card
    open
    scrolls
    beside
    look="solid"
    title={titles[call]}
    busy={saving}
    holdsWords={!!typed.trim()}
    onlanguage={() => (language = true)}
    onclose={() => {
      if (phase !== "done") close();
    }}
  >
    <div class="ask" inert={saving}>
      {#if call === "hold"}
        <p>{w.suspendLine}</p>
        <section>
          <h3>{w.howLong}</h3>
          <ChoiceList
            label={w.howLong}
            choices={SUSPEND_DAYS.map(n => ({ value: String(n), title: w.days(n) }))}
            bind:value={days}
          />
        </section>
      {:else if call === "ban"}
        <p>{alone ? w.banSolo : w.banLine}</p>
      {:else if call === "lift"}
        {#each running as { id, reason, at, until } (id)}
          {#if until}<p>
              {w.strike(w.reasons[reason], dayOf(at, locale))}<br />{w.suspended(dayOf(until, locale))}
            </p>{/if}
        {/each}
        <p>{w.liftLine}</p>
      {/if}
      {#if call !== "lift"}<section bind:this={needed}>
          <h3>{w.reason}</h3>
          <ChoiceList label={w.reason} choices={reasons} bind:value={reason} />
        </section>{/if}
      {#if call === "strike"}
        <section>
          <h3>{w.next}</h3>
          <ol>
            {#each STEPS as step (step)}
              <li aria-current={step === standing.next ? "step" : undefined}>
                <b>{w.steps[step].title}</b>{#if step === standing.next}<span>{w.steps[step].line}</span>{/if}
              </li>
            {/each}
          </ol>
        </section>
        <p>{w.giveLine}</p>
      {/if}
      <div class="typed">
        <TextArea
          label={call === "lift" ? w.reason : call === "ban" ? w.banWhy : w.note}
          most={call === "lift" ? LIFT_WHY_LONGEST : call === "ban" ? ASK_WHY_LONGEST : STRIKE_NOTE_LONGEST}
          bind:value={typed}
          oninput={() => {
            if (phase === "failed") phase = "asking";
          }}
        />
      </div>
    </div>
    {#snippet actions()}
      <p class="hint">{call === "lift" ? w.liftWhy : words.shell.inRecord}</p>
      <!-- A reason picked after "Pick a reason first" answers it. -->
      {#if phase === "failed" && !(reason && says === words.shell.noReason)}<FieldError text={says} />{/if}
      <Button
        wide
        variant={call === "lift" ? "main" : "danger"}
        state={saving
          ? "busy"
          : (call === "lift" && !running.length) || (call === "ban" && !standing.bans && !alone)
            ? "disabled"
            : "rest"}
        busyWord={words.shell.saving}
        onclick={press}
      >
        {does[call]}
      </Button>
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
  [data-account-call]:focus {
    outline: none;
  }
  /* The lighter pink reads on the tile's own green. */
  [data-account-call] :global(.remove) {
    color: var(--coral-light);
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
  p,
  ol {
    margin: 0;
  }
  h3 {
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  ol {
    display: grid;
    gap: var(--space-1);
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    gap: var(--space-1);
    padding: var(--space-1) var(--space-4);
    color: var(--sage);
  }
  li b {
    font-weight: var(--weight-text);
  }
  li[aria-current] {
    padding-block: var(--space-3);
    border-radius: var(--radius-field);
    background: var(--felt-deep);
    color: var(--chalk);
  }
  li[aria-current] b {
    font-weight: var(--weight-strong);
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  /* While a keyboard is up, the box being typed in is all the card has room for. */
  :global(.typing) .ask > :not(.typed) {
    display: none;
  }
  /* On a small phone the other steps would push the box to type in far down. */
  @media (max-height: 45rem) {
    li:not([aria-current]) {
      display: none;
    }
  }
</style>
