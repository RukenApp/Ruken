<!-- Xbox Game Pass tiles, staff.html #report1.fclip. -->
<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import Button from "../../lib/ui/Button.svelte";
  import ReviewClip from "./ReviewClip.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorDeskWords } from "../../lib/words/creatordesk/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "./send.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import type { ReportedCreator } from "./views.ts";
  import StaffPage from "./StaffPage.svelte";

  let {
    view,
    poster,
    onback,
  }: {
    view: ReportedCreator;
    poster?: string;
    onback?: () => void;
  } = $props();
  const { locale } = getWords(),
    staff = pickStaffWords(locale),
    { report: w, streams } = pickCreatorDeskWords(locale);
  const { places } = pickCreatorsWords(locale);
  const title = $derived(w.title[view.kind](view.game));
  const reasons: Record<string, string> = w.reasons;
  let clear = $state(false),
    picking = $state(false),
    busy = $state(false),
    line = $state(""),
    failed = $state(false);

  async function decide(body: object, done: string) {
    if (busy) return;
    busy = true;
    failed = false;
    try {
      const response = await send("/api/staff/creators/posts/" + view.id, { method: "PUT", body });
      if (!response.ok) {
        failed = true;
        line = response.status === 429 ? staff.shell.limited : w.changed;
        return;
      }
      clear = picking = false;
      line = "letOn" in body && (await response.json()).result === "others" ? streams.others : done;
      await invalidateAll();
    } catch {
      failed = true;
      line = staff.failed;
    } finally {
      busy = false;
    }
  }
</script>

<StaffPage
  {onback}
  title={staff.reports}
  room="reports"
  back="/staff/reports"
  phase={busy ? "saving" : failed ? "failed" : "ready"}
>
  <h1>{title}</h1>
  <p>
    {w.reported(view.accounts)} · {view.kind === "stream" && view.place
      ? w.streamBy(view.name, places[view.place])
      : w.by(view.name, view.watched.toLocaleString(locale))}
  </p>
  {#if view.video}
    <ReviewClip bind:clear {poster} {title} video={view.video} caption={view.caption} />
  {:else if view.channel}<a href={view.channel} target="_blank" rel="external noopener noreferrer">{w.show.stream}</a>
  {:else if view.kind === "stream" && view.state !== "live"}<p>{w.noFile}</p>{/if}
  <Tile title={staff.count(view.reports.length)}>
    {#each view.reports as report, i (i)}
      <article>
        <b>{reasons[report.reason] ?? w.reasons.other}</b>{#if report.note}<p>{report.note}</p>{/if}
      </article>
    {/each}
  </Tile>
  {#snippet side()}
    <Tile title={w.found}>
      <p>{view.ai === "fine" ? w.fine : view.ai === "no" ? w.no : view.ai ? w.unsure : w.none}</p>
      <p>{w.today(view.today)} {view.same > 1 ? w.sameAddress(view.same) : ""}</p>
      {#if view.same > 1}<p>{w.sign}</p>{/if}
      {#if view.hiding}<p>{w.harm[view.kind]}</p>{/if}
      {#if view.open && view.reports.some(row => row.reason === "child")}<p>{w.harm.before(view.prior)}</p>{/if}
    </Tile>
    <Tile title={staff.call}>
      {#if line}<p role="status">{line}</p>{/if}
      {#if view.state === "deleted"}<p>{w.deleted}</p>
      {:else if view.state === "locked"}<p>{w.locked}</p>
      {:else if view.own}<p>{staff.own[view.own]}</p>
      {:else}
        {#if view.open}
          <Button wide state={busy ? "disabled" : "rest"} onclick={() => decide({ leaveUp: true }, staff.left)}>
            {staff.leave}
          </Button>
          <Button wide variant="plain" state={busy ? "disabled" : "rest"} onclick={() => (picking = !picking)}>
            {staff.down}
          </Button>
          {#if picking && !busy}
            <p>{w.downLine[view.kind]}</p>
            {#each Object.entries(w.why) as [key, why] (key)}
              {#if key !== "other"}<Row
                  title={why.label}
                  line={why.hint}
                  onclick={() => decide({ takeDown: key }, staff.removed)}
                />{/if}
            {/each}
          {/if}
          {#if view.mayLock}
            <p>{w.lockLine}</p>
            <Button
              wide
              variant="plain"
              state={busy ? "disabled" : "rest"}
              onclick={() => decide({ lock: true, round: view.round }, w.locked)}
            >
              {w.lock}
            </Button>
          {/if}
        {:else if view.appealed}<Row icon="flag" title={w.lookAgain} href="/staff/reports/look-again" />
        {:else if view.state === "taken_down"}
          <Button
            wide
            state={busy ? "disabled" : "rest"}
            onclick={() => decide({ putBack: true }, w.putBackDone[view.kind])}
          >
            {w.putBack}
          </Button>
        {/if}
        {#if view.stopped}
          <p>{streams.line}</p>
          <Button wide state={busy ? "disabled" : "rest"} onclick={() => decide({ letOn: true }, streams.done)}>
            {streams.on}
          </Button>
        {/if}
        {#if view.account}<p>{w.strike}</p>
          <Row icon="you" title={staff.openAccount} href={view.account} />{/if}
      {/if}
    </Tile>
  {/snippet}
</StaffPage>

<style>
  article {
    overflow-wrap: anywhere;
  }
  a {
    display: flex;
    align-items: center;
    min-height: var(--target-big);
    color: var(--pay-light);
  }
</style>
