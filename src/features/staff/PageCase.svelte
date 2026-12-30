<!-- Xbox Game Pass tiles and the solid decision card, staff.html #report1.page. One reported page and what to do. -->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import { NOTE_LETTERS } from "../checks/checks.browser.ts";
  import AIFinding from "./AIFinding.svelte";
  import BlurredPicture from "./BlurredPicture.svelte";
  import PutUpPictures, { type Sample as LockSample } from "./PutUpPictures.svelte";
  import ReasonCard from "./ReasonCard.svelte";
  import ReportRows from "./ReportRows.svelte";
  import StaffPage from "./StaffPage.svelte";
  import type { PutUp } from "./rooms/child-safety.browser.ts";
  import { choicesOf, pageReasons, visit, type ReportedPage } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Phase = "rest" | "asking" | "saving" | "failed" | "done" | "changed";
  type Go = "leave-up" | "take-down";
  let {
    view,
    onback,
    sample,
    lock,
  }: { view: ReportedPage; onback?: () => void; sample?: { phase?: Phase; ask?: Go }; lock?: LockSample } = $props();
  const { locale } = getWords(),
    reasons = pageReasons(locale);
  const staff = pickStaffWords(locale),
    { pageCase: w, shell } = staff;
  // svelte-ignore state_referenced_locally
  let phase = $state<Phase>(sample?.phase ?? (sample?.ask ? "asking" : "rest")),
    ask = $state<Go | undefined>(sample?.ask);
  // svelte-ignore state_referenced_locally
  let decided = $state<Go | undefined>(sample?.phase === "done" ? "take-down" : undefined);
  let why = $state("");
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>();
  let opener: HTMLElement | null = null;
  /** The card that locks a picture is over the page, and which ones it locked. */
  let locking = $state(false),
    locked = $state<PutUp["kind"][]>([]);
  const saving = $derived(phase === "saving"),
    over = $derived(phase === "done" || phase === "changed");
  const byRuken = $derived(view.takenDown || (phase === "done" && decided === "take-down"));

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
    giveFocus(opener);
  }

  /** The picture is off the page now, so what was opened isn't what would be decided on. */
  function gone(kind: PutUp["kind"]) {
    locked.push(kind);
    if (!over) phase = "changed";
  }

  async function decide(go: Go, reason: string) {
    if (saving) return;
    phase = "saving";
    try {
      const { status } = await send(
        "/api/staff/reports/page/" + view.handle,
        {
          method: "POST",
          body: { do: go, version: view.version, ...(why.trim() && { why }), ...(go === "take-down" && { reason }) },
        },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch,
      );
      phase = status === 200 ? "done" : status === 409 ? "changed" : "failed";
    } catch {
      phase = "failed";
    }
    if (!over) return;
    decided = go;
    ask = undefined;
    await tick();
    giveFocus(said);
  }
</script>

<StaffPage {onback} title={staff.reports} room="reports" back="/staff/reports" {phase} blocked={!!ask || locking}>
  <h1>{shell.address(view.handle)}</h1>
  <Tile title={byRuken || !view.listed ? w.page : w.visitor}>
    {#if byRuken || !view.listed}<p>{byRuken ? w.isDown : w.ownerDown}</p>{/if}
    <!-- A reported picture can be the reason for the report, so it waits for a tap like a held one. -->
    {#if view.banner && !locked.includes("banner")}<BlurredPicture
        src={view.banner}
        title={staff.held.banner(view.name)}
      />{/if}
    <div class="who"><Face size="big" name={view.name} /><b>{view.name}</b></div>
    {#if view.photo && !locked.includes("photo")}<BlurredPicture
        src={view.photo}
        title={staff.held.photo(view.name)}
      />{/if}
    {#if view.oneLine}<p>{view.oneLine}</p>{/if}
    <!-- The address is for reading. A reported link can be a bad one, so nothing here opens it. -->
    {#each view.links as link, i (i)}<p><b>{link.title}</b><br />{link.url}</p>{/each}
    {#if view.account}<div><Row icon="you" title={staff.openAccount} href={view.account} /></div>{/if}
  </Tile>
  {#if view.reports.length}
    <Tile title={w.by(view.reports.length)}>
      <p>{w.noNames}</p>
      <ReportRows reports={view.reports} {reasons} />
    </Tile>
  {/if}
  {#snippet side()}
    <div class="side" inert={!!ask || locking}>
      {#if view.ai}<AIFinding view={view.ai} would="does" {reasons} />{/if}
      <Tile title={view.own && !over ? staff.notCall : staff.call}>
        {#if over}
          <p role="status" tabindex="-1" bind:this={said}>
            {phase === "changed" ? w.changed : decided === "take-down" ? w.downed : w.left}
          </p>
          {#if phase === "changed"}<Button wide onclick={() => location.reload()}>{staff.queue.reopen}</Button>{/if}
          <Button wide variant={phase === "changed" ? "quiet" : "main"} onclick={() => visit("/staff/reports")}>
            {staff.reports}
          </Button>
        {:else if !view.reports.length}
          <p>{w.none}</p>
          <Button wide onclick={() => visit("/staff/reports")}>{staff.reports}</Button>
        {:else if view.own}<p>{view.own === "reported" ? w.reported : staff.own[view.own]}</p>
        {:else}
          <Button wide onclick={event => open(event, "leave-up")}>{w.leave}</Button>
          <Button wide variant="quiet" onclick={event => open(event, "take-down")}>{w.down}</Button>
          <Button wide variant="plain" onclick={() => visit("/staff/reports")}>{w.skip}</Button>
        {/if}
      </Tile>
    </div>
    <PutUpPictures
      at={{ room: "reports", page: view.handle }}
      name={view.name}
      pictures={view.pictures}
      owner={view.owner}
      sample={lock}
      blocked={!!ask}
      bind:asking={locking}
      onlocked={gone}
    />
    {#if ask}
      {@const go = ask}
      {@const down = go === "take-down"}
      <ReasonCard
        title={down ? w.downing : w.leaving}
        lines={[down ? w.downLine : w.leaveLine]}
        go={down ? w.down : w.leave}
        reasons={down ? choicesOf(reasons) : undefined}
        busyWord={saving ? shell.saving : undefined}
        problem={phase === "failed" ? staff.failed : undefined}
        onclose={close}
        onpick={reason => decide(go, reason)}
      >
        {#snippet more()}<TextArea
            label={staff.standing.note}
            bind:value={why}
            most={NOTE_LETTERS}
            rows={2}
          />{/snippet}
      </ReasonCard>
    {/if}
  {/snippet}
</StaffPage>

<style>
  .side {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .who {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
  }
  b {
    min-width: 0;
    font-weight: var(--weight-strong);
  }
</style>
