<!-- Xbox Game Pass tiles and the solid staff.html report decision card. -->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import AIFinding from "./AIFinding.svelte";
  import { leadOf } from "./finding.ts";
  import HarmLine from "./HarmLine.svelte";
  import StaffPage from "./StaffPage.svelte";
  import { visit, type ReportedPost } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Phase = "ready" | "deciding" | "decided" | "conflict" | "failed";
  type Action = "take-down" | "leave-up";
  let { view, initial = "ready", confirmDown = false, onback }: { view: ReportedPost; initial?: Phase; confirmDown?: boolean; onback?: () => void } = $props();
  const stop = $props.id();
  const { locale } = getWords();
  const w = pickStaffWords(locale);
  const time = new Intl.DateTimeFormat(locale, { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short", timeZone: "UTC" });
  const choices = Object.entries(w.reasons).map(([value, title]) => ({ value, title }));
  // svelte-ignore state_referenced_locally
  let phase = $state<Phase>(initial);
  // svelte-ignore state_referenced_locally
  let taking = $state(confirmDown), language = $state(false), reason = $state(""), hidden = $state(false);
  let active = $state<Action | undefined>();
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>();
  const busy = $derived(phase === "deciding"), lead = $derived(leadOf(view.ai, view.went));
  let pending: { body: string; key: string } | undefined;

  function openTakeDown() {
    if (phase === "failed") phase = "ready";
    taking = true;
  }

  function closeTakeDown() {
    taking = false;
    if (phase === "failed") phase = "ready";
  }

  async function decide(action: Action) {
    if (busy) return;
    const payload = { action, reason: action === "take-down" ? reason : null, version: view.version };
    const body = JSON.stringify(payload);
    if (pending?.body !== body) pending = { body, key: crypto.randomUUID() };
    active = action;
    phase = "deciding";
    try {
      const response = await send("/api/staff/posts/" + view.kind + "/" + view.id,
        { method: "POST", id: pending.key, body: payload },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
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

<StaffPage {onback} title={w.reports} room="reports" back="/staff/reports" {phase} blocked={taking}>
  <h1>{w.kind[view.kind]} · {view.game.name}</h1>
  <Tile title={w.by(view.writer)}>
    {#if view.stars}<b>{w.stars(view.stars)}</b>{/if}
    {#if view.title}<b>{view.title}</b>{/if}
    {#if view.words}<p class="words">{view.words}</p>{/if}
    {#if view.account}<div><Row icon="you" title={w.openAccount} href={view.account} /></div>{/if}
  </Tile>
  <Tile title={w.count(view.reports.length)}>
    {#each view.reports as report, i (i)}
      <article>
        <b>{w.reasons[report.reason]}</b>
        {#if report.note}<p>{report.note}</p>{/if}
        <small><time datetime={report.at}>{time.format(new Date(report.at))}</time></small>
      </article>
    {/each}
  </Tile>
  {#snippet side()}
    <div class="side" inert={taking}>
      <!-- With an answer from when it went up, a tile that says it hasn't looked would be wrong. -->
      {#if view.ai && (!view.went || "verdict" in view.ai)}<AIFinding view={view.ai} would="does" title={w.finding.after} />{/if}
      {#if view.went}<AIFinding view={view.went} would="looks" title={w.finding.went} />{/if}
      <Tile title={view.own ? w.notCall : w.call}>
        {#if phase === "decided" || phase === "conflict"}
          <p role="status" tabindex="-1" bind:this={said}>{phase === "conflict" ? w.conflict : hidden ? w.removed : w.left}</p>
          <Button wide onclick={() => visit("/staff/reports")}>{w.reports}</Button>
        {:else if view.own}<p>{w.own[view.own]}</p>
        {:else}
          <HarmLine id={stop} owner={view.owner} />
          {#if !taking && phase === "failed"}<FieldError text={w.failed} />{/if}
          <Button wide aria-describedby={stop} variant={lead === "leave" ? "main" : "quiet"} state={busy && active !== "take-down" ? "busy" : busy ? "disabled" : "rest"} onclick={() => decide("leave-up")}>{w.leave}</Button>
          <Button wide aria-describedby={stop} variant={lead === "down" ? "main" : "quiet"} state={busy ? "disabled" : "rest"} onclick={openTakeDown}>{w.down}</Button>
        {/if}
      </Tile>
    </div>
    {#if taking}
      <Card open scrolls look="solid" title={w.down} onlanguage={() => language = true} onclose={closeTakeDown}>
        <div class="post-reasons">
          <p>{w.reason}</p>
          <ChoiceList label={w.reason} {choices} bind:value={reason} />
        </div>
        {#snippet actions()}
          <HarmLine id="{stop}-why" owner={view.owner} />
          {#if phase === "failed"}<FieldError text={w.failed} />{/if}
          <Button wide aria-describedby="{stop}-why" variant="danger" state={busy && active === "take-down" ? "busy" : !reason || busy ? "disabled" : "rest"}
            onclick={() => decide("take-down")}>{w.down}</Button>
        {/snippet}
      </Card>
    {/if}
    {#if language}<LanguagePicker bind:open={language} />{/if}
  {/snippet}
</StaffPage>

<style>
  article { display: grid; gap: var(--space-2); padding: var(--space-4); background: var(--felt); border-radius: var(--radius-field); }
  .words { font-size: var(--text-xl); }
  .side { display: grid; gap: var(--space-4); min-width: 0; }
  .post-reasons { display: grid; gap: var(--space-2); }
</style>
