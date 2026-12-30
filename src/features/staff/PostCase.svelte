<!-- Xbox Game Pass tiles and the solid staff.html report decision card. -->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import AIFinding from "./AIFinding.svelte";
  import { leadOf } from "./finding.ts";
  import HarmLine from "./HarmLine.svelte";
  import { lockPost } from "./lock.ts";
  import LockButton from "./LockButton.svelte";
  import PressError from "./PressError.svelte";
  import ReasonCard from "./ReasonCard.svelte";
  import { TIP_LINE } from "./rooms/child-safety.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { harmOfPost, momentOf, postAddress, visit, type ReportedPost } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Phase = "ready" | "deciding" | "decided" | "locked" | "waits" | "conflict" | "failed" | "limited";
  type Action = "take-down" | "leave-up";
  let {
    view,
    initial = "ready",
    confirmDown = false,
    confirmLock = false,
    onback,
  }: {
    view: ReportedPost;
    initial?: Phase;
    confirmDown?: boolean;
    confirmLock?: boolean;
    onback?: () => void;
  } = $props();
  const stop = $props.id();
  const { locale } = getWords();
  const w = pickStaffWords(locale);
  const choices = Object.entries(w.reasons).map(([value, title]) => ({ value, title }));
  // svelte-ignore state_referenced_locally
  let phase = $state<Phase>(initial);
  // svelte-ignore state_referenced_locally
  let taking = $state(confirmDown),
    locking = $state(confirmLock),
    language = $state(false),
    reason = $state(""),
    hidden = $state(false);
  let active = $state<Action | "lock" | undefined>();
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>(),
    opener: HTMLElement | undefined;
  const busy = $derived(phase === "deciding"),
    lead = $derived(leadOf(view.ai, view.went));
  /** A review can be only stars, and those have no words that could harm a child. */
  const says = $derived(!!(view.words || view.title)),
    warned = $derived(says && !view.locks ? stop : undefined);
  let pending: { body: string; key: string } | undefined;

  /** What went wrong is over once another card opens or closes. */
  const clearProblem = () => {
    if (phase === "failed" || phase === "limited") phase = "ready";
  };
  function openTakeDown() {
    clearProblem();
    taking = true;
  }

  function closeTakeDown() {
    taking = false;
    clearProblem();
  }

  function openLock({ currentTarget }: MouseEvent) {
    clearProblem();
    opener = currentTarget as HTMLElement;
    locking = true;
  }

  async function closeLock() {
    locking = false;
    // The page behind the card is shut away until then.
    await tick();
    giveFocus(opener);
  }

  async function lock() {
    locking = false;
    active = "lock";
    phase = "deciding";
    const result = await lockPost(view, "reports");
    active = undefined;
    phase = result === "gone" ? "conflict" : result;
    await tick();
    giveFocus(said ?? opener);
  }

  async function decide(action: Action) {
    if (busy) return;
    const payload = { action, reason: action === "take-down" ? reason : null, version: view.version };
    const body = JSON.stringify(payload);
    if (pending?.body !== body) pending = { body, key: crypto.randomUUID() };
    active = action;
    phase = "deciding";
    try {
      const response = await send(
        "/api/staff/posts/" + view.kind + "/" + view.id,
        { method: "POST", id: pending.key, body: payload },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch,
      );
      if (response.ok) hidden = (await response.json()).hidden;
      phase = response.ok ? "decided" : response.status === 409 ? "conflict" : "failed";
      if (phase !== "failed") taking = false;
    } catch {
      phase = "failed";
    } finally {
      active = undefined;
    }
    await tick();
    giveFocus(said);
  }
</script>

<StaffPage {onback} title={w.reports} room="reports" back="/staff/reports" {phase} blocked={taking || locking}>
  <h1>{w.kind[view.kind]} · {view.game.name}</h1>
  <Tile title={w.by(view.writer)}>
    {#if view.stars}<b>{w.stars(view.stars)}</b>{/if}
    {#if view.title}<b>{view.title}</b>{/if}
    {#if view.words}<p class="words">{view.words}</p>{/if}
    {#if view.account}<div><Row icon="you" title={w.openAccount} href={view.account} /></div>{/if}
  </Tile>
  {#if view.reports.length}
    <Tile title={w.count(view.reports.length)}>
      {#each view.reports as report, i (i)}
        <article>
          <b>{w.reasons[report.reason]}</b>
          {#if report.note}<p>{report.note}</p>{/if}
          <small><time datetime={report.at}>{momentOf(report.at, locale)}</time></small>
        </article>
      {/each}
    </Tile>
  {/if}
  {#snippet side()}
    <div class="side" inert={taking || locking}>
      <!-- With an answer from when it went up, a tile that says it hasn't looked would be wrong. -->
      {#if view.ai && (!view.went || "verdict" in view.ai)}<AIFinding
          view={view.ai}
          would="does"
          title={w.finding.after}
        />{/if}
      {#if view.went}<AIFinding view={view.went} would="looks" title={w.finding.went} />{/if}
      <Tile title={view.down ? w.held.harm.downTitle : view.own ? w.notCall : w.call}>
        {#if phase === "decided" || phase === "locked" || phase === "waits" || phase === "conflict"}
          <p role="status" tabindex="-1" bind:this={said}>
            {phase === "conflict"
              ? w.conflict
              : phase === "locked"
                ? view.owner
                  ? w.held.lockedOwner
                  : w.held.locked
                : phase === "waits"
                  ? view.owner
                    ? w.held.lockWaitsOwner
                    : w.held.lockWaits
                  : hidden
                    ? w.removed
                    : w.left}
          </p>
          <!-- Its page says which it is by now: locked, or deleted by its writer. -->
          {#if view.down && phase === "conflict"}<Button wide onclick={() => visit(postAddress(view))}>
              {w.again}
            </Button>
          {:else}<Button wide onclick={() => visit("/staff/reports")}>{w.reports}</Button>{/if}
        {:else if view.down && !view.locks}
          <p>{w.held.harm.down}</p>
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The tip line's own site. -->
          <a href={TIP_LINE.address} target="_blank" rel="noopener noreferrer">{w.childSafety.go}</a>
          <small>{w.childSafety.newTab}</small>
        {:else if view.own}<p>{w.own[view.own]}</p>
        {:else if view.down && !says}<p>{w.held.harm.downStars}</p>
        {:else}
          {#if view.down}<p>{view.owner ? w.held.harm.downLockOwner : w.held.harm.downLock}</p>{/if}
          {#if warned}<HarmLine id={warned} owner={view.owner} beside="post" address={postAddress(view)} />{/if}
          {#if (!taking && phase === "failed") || phase === "limited"}<PressError
              text={phase === "limited" ? w.shell.limited : w.failed}
            />{/if}
          {#if says && view.locks}<LockButton
              state={!busy ? "rest" : active === "lock" ? "busy" : "disabled"}
              onclick={openLock}
            />{/if}
          {#if !view.down}
            <Button
              wide
              aria-describedby={warned}
              variant={lead === "leave" ? "main" : "quiet"}
              state={!busy ? "rest" : active === "take-down" || active === "lock" ? "disabled" : "busy"}
              onclick={() => decide("leave-up")}
            >
              {w.leave}
            </Button>
            <Button
              wide
              aria-describedby={warned}
              variant={lead === "down" ? "main" : "quiet"}
              state={busy ? "disabled" : "rest"}
              onclick={openTakeDown}
            >
              {w.down}
            </Button>
          {/if}
        {/if}
      </Tile>
    </div>
    {#if taking}
      <Card open scrolls look="solid" title={w.down} onlanguage={() => (language = true)} onclose={closeTakeDown}>
        <div class="post-reasons">
          <p>{w.reason}</p>
          <ChoiceList label={w.reason} {choices} bind:value={reason} />
        </div>
        {#snippet actions()}
          {#if says}<p class="harm" id="{stop}-why">
              {view.locks ? w.held.harm.post : harmOfPost(w.held.harm, view)}
            </p>{/if}
          {#if phase === "failed"}<PressError text={w.failed} />{/if}
          <Button
            wide
            aria-describedby={says ? stop + "-why" : undefined}
            variant="danger"
            state={busy && active === "take-down" ? "busy" : !reason || busy ? "disabled" : "rest"}
            onclick={() => decide("take-down")}
          >
            {w.down}
          </Button>
        {/snippet}
      </Card>
    {/if}
    {#if locking}
      <ReasonCard
        title={w.held.locking}
        lines={[
          w.held.post(view.writer),
          view.down ? w.held.lockDown : w.held.lockPost,
          view.owner ? w.held.lockNextOwner : w.held.lockNext,
        ]}
        go={w.held.lockYes}
        onpick={lock}
        onclose={closeLock}
      />
    {/if}
    {#if language}<LanguagePicker bind:open={language} />{/if}
  {/snippet}
</StaffPage>

<style>
  article {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4);
    background: var(--felt);
    border-radius: var(--radius-field);
  }
  .words {
    font-size: var(--text-xl);
  }
  a {
    display: grid;
    align-items: center;
    min-height: var(--target);
    color: var(--pay-light);
  }
  .side {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .post-reasons {
    display: grid;
    gap: var(--space-2);
  }
  .harm {
    margin: 0;
    color: var(--coral-light);
    font-weight: var(--weight-strong);
    line-height: var(--line-tight);
  }
</style>
