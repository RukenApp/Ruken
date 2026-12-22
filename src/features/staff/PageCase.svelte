<!-- Xbox Game Pass tiles and the solid decision card, staff.html #report1.page. One reported page and what to do. -->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import { NOTE_LETTERS } from "../checks/checks.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import ReportRows from "./ReportRows.svelte";
  import StaffPage from "./StaffPage.svelte";
  import { pageReasons, visit, type ReportedPage } from "./views.ts";

  type Phase = "rest" | "asking" | "saving" | "failed" | "done" | "changed";
  type Go = "leave-up" | "take-down";
  let { view, onback, sample }: { view: ReportedPage; onback?: () => void; sample?: { phase?: Phase; ask?: Go } } = $props();
  const { locale, moderation } = getWords();
  const staff = pickStaffWords(locale), { pageCase: w, shell } = staff;
  // svelte-ignore state_referenced_locally
  let phase = $state<Phase>(sample?.phase ?? (sample?.ask ? "asking" : "rest")), ask = $state<Go | undefined>(sample?.ask);
  // svelte-ignore state_referenced_locally
  let decided = $state<Go | undefined>(sample?.phase === "done" ? "take-down" : undefined);
  let reason = $state(""), why = $state(""), language = $state(false);
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>();
  let opener: HTMLElement | null = null;
  const saving = $derived(phase === "saving"), over = $derived(phase === "done" || phase === "changed");

  /** WebKit gives a clicked button no focus, so the one pressed is remembered and not the one focused. */
  function open(event: MouseEvent, go: Go) {
    opener = event.currentTarget as HTMLElement;
    ask = go;
    phase = "asking";
  }
  async function close() {
    ask = undefined;
    phase = "rest";
    // The page behind the card is shut away until then.
    await tick();
    opener?.focus();
  }

  async function decide(go: Go) {
    if (saving) return;
    phase = "saving";
    try {
      const { status } = await send("/api/staff/reports/page/" + view.handle,
        { method: "POST", body: { do: go, version: view.version, ...why.trim() && { why }, ...go === "take-down" && { reason } } },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch);
      phase = status === 200 ? "done" : status === 409 ? "changed" : "failed";
    } catch { phase = "failed"; }
    if (!over) return;
    decided = go;
    ask = undefined;
    await tick();
    said?.focus();
  }
</script>

<StaffPage {onback} title={staff.reports} room="reports" back="/staff/reports" {phase} blocked={!!ask}>
  <h1>{shell.address(view.handle)}</h1>
  <Tile title={w.visitor}>
    {#if view.banner}<img src={view.banner} alt="" />{/if}
    <div class="who"><Face size="big" src={view.photo ?? undefined} name={view.name} /><b>{view.name}</b></div>
    {#if view.oneLine}<p>{view.oneLine}</p>{/if}
    <!-- The address is for reading. A reported link can be a bad one, so nothing here opens it. -->
    {#each view.links as link, i (i)}<p><b>{link.title}</b><br />{link.url}</p>{/each}
  </Tile>
  {#if view.reports.length}
    <Tile title={w.by(view.reports.length)}>
      <p>{w.noNames}</p>
      <ReportRows reports={view.reports} />
    </Tile>
  {/if}
  {#snippet side()}
    <div inert={!!ask}>
      <Tile title={view.own && !over ? staff.notCall : staff.call}>
        {#if over}
          <p role="status" tabindex="-1" bind:this={said}>{phase === "changed" ? staff.queue.again : decided === "take-down" ? w.downed : w.left}</p>
          {#if phase === "changed"}<Button wide onclick={() => location.reload()}>{staff.queue.reopen}</Button>{/if}
          <Button wide variant={phase === "changed" ? "quiet" : "main"} onclick={() => visit("/staff/reports")}>{staff.reports}</Button>
        {:else if !view.reports.length}
          <p>{view.takenDown ? w.isDown : w.none}</p>
          <Button wide onclick={() => visit("/staff/reports")}>{staff.reports}</Button>
        {:else if view.own}<p>{staff.own[view.own]}</p>
        {:else}
          <Button wide onclick={event => open(event, "leave-up")}>{w.leave}</Button>
          <Button wide variant="quiet" onclick={event => open(event, "take-down")}>{w.down}</Button>
          <Button wide variant="plain" onclick={() => visit("/staff/reports")}>{w.skip}</Button>
        {/if}
      </Tile>
    </div>
    {#if ask}
      {@const down = ask === "take-down"}
      <Card open scrolls beside={down} look="solid" busy={saving} title={down ? w.downing : w.leaving} onclose={close} onlanguage={() => language = true}>
        <div class="ask">
          <p>{down ? w.downLine : w.leaveLine}</p>
          {#if down}<ChoiceList label={w.why} choices={pageReasons(moderation.reasons)} bind:value={reason} />{/if}
          <TextArea label={staff.standing.note} bind:value={why} most={NOTE_LETTERS} rows={2} />
        </div>
        {#snippet actions()}
          {#if phase === "failed"}<p role="alert">{staff.failed}</p>{/if}
          <Button wide variant={down ? "danger" : "main"} state={saving ? "busy" : down && !reason ? "disabled" : "rest"} busyWord={shell.saving}
            onclick={() => decide(ask!)}>{down ? w.down : w.leave}</Button>
        {/snippet}
      </Card>
    {/if}
    {#if language}<LanguagePicker bind:open={language} />{/if}
  {/snippet}
</StaffPage>

<style>
  .who { display: flex; align-items: center; gap: var(--space-3); min-width: 0; }
  b { min-width: 0; font-weight: var(--weight-strong); }
  img { display: block; width: 100%; max-height: 12rem; object-fit: contain; border-radius: var(--radius-field); }
  .ask { display: grid; gap: var(--space-3); }
</style>
