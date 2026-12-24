<!-- Xbox Game Pass tiles, staff.html #report1.fclip. -->
<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import Button from "../../lib/ui/Button.svelte";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorDeskWords } from "../../lib/words/creatordesk/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import type { reportedCreator } from "./rooms/reports.ts";
  import StaffPage from "./StaffPage.svelte";

  let { view, poster, onback }: {
    view: Awaited<ReturnType<typeof reportedCreator>>; poster?: string; onback?: () => void;
  } = $props();
  const { locale } = getWords(), staff = pickStaffWords(locale), { report: w, streams } = pickCreatorDeskWords(locale);
  const title = $derived(w.title[view.kind](view.game));
  const reasons: Record<string, string> = w.reasons;
  let clear = $state(false), picking = $state(false), busy = $state(false), line = $state(""), failed = $state(false);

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
    } catch { failed = true; line = staff.failed; }
    finally { busy = false; }
  }
</script>

<StaffPage {onback} title={staff.reports} room="reports" back="/staff/reports" phase={busy ? "saving" : failed ? "failed" : "ready"}>
  <h1>{title}</h1>
  <p>{w.reported(view.accounts)} · {w.by(view.name, view.watched.toLocaleString(locale))}</p>
  {#if view.video}
    <div class="media" data-state={clear ? "playing" : "blurred"}>
      {#if clear}
        <ClipPlayer active contained controls fixedWide solidSound wide={view.video} label={title} />
      {:else}<img src={poster ?? view.video.replace(/\d+\.mp4$/, "poster.jpg")} alt="" />{/if}
    </div>
    {#if clear}<p>{view.caption ?? ""}</p>{:else}<p>{w.blurred}</p>{/if}
    <Button wide onclick={() => clear = !clear}>{clear ? w.hide : w.show.clip}</Button>
  {:else if view.channel}<Row icon="next" title={w.show.stream} href={view.channel} />
  {:else if view.kind === "stream" && view.state !== "live"}<p>{w.noFile}</p>{/if}
  <Tile title={staff.count(view.reports.length)}>
    {#each view.reports as report, i (i)}
      <article><b>{reasons[report.reason] ?? w.reasons.other}</b>{#if report.note}<p>{report.note}</p>{/if}</article>
    {/each}
  </Tile>
  {#snippet side()}
    <Tile title={w.found}>
      <p>{view.ai === "fine" ? w.fine : view.ai === "no" ? w.no : view.ai ? w.unsure : w.none}</p>
      <p>{w.today(view.today)} {view.same > 1 ? w.sameAddress(view.same) : ""}</p>
      {#if view.same > 1}<p>{w.sign}</p>{/if}
      <p>{w.harm.before(view.prior)}</p>
    </Tile>
    <Tile title={staff.call}>
      {#if line}<p role="status">{line}</p>{/if}
      {#if view.state === "deleted"}<p>{w.deleted}</p>
      {:else if view.state === "locked"}<p>{w.locked}</p>
      {:else if view.own}<p>{staff.own[view.own]}</p>
      {:else}
        {#if view.open}
          <Button wide state={busy ? "disabled" : "rest"} onclick={() => decide({ leaveUp: true }, staff.left)}>{staff.leave}</Button>
          <Button wide variant="plain" onclick={() => picking = !picking}>{staff.down}</Button>
          {#if picking}
            <p>{w.downLine[view.kind]}</p>
            {#each Object.entries(w.why) as [key, why] (key)}
              {#if key !== "other"}<Row title={why.label} line={why.hint} onclick={() => decide({ takeDown: key }, staff.removed)} />{/if}
            {/each}
          {/if}
          {#if view.mayLock}
            <p>{w.lockLine}</p>
            <Button wide variant="plain" onclick={() => decide({ lock: true }, w.locked)}>{w.lock}</Button>
          {/if}
        {:else if view.appealed}<Row icon="flag" title={w.lookAgain} href="/staff/reports/look-again" />
        {:else if view.state === "taken_down"}
          <Button wide onclick={() => decide({ putBack: true }, w.putBackDone[view.kind])}>{w.putBack}</Button>
        {/if}
        {#if view.stopped}
          <p>{streams.line}</p>
          <Button wide onclick={() => decide({ letOn: true }, streams.done)}>{streams.on}</Button>
        {/if}
        {#if view.account}<p>{w.strike}</p><Row icon="you" title={staff.openAccount} href={view.account} />{/if}
      {/if}
    </Tile>
  {/snippet}
</StaffPage>

<style>
  .media { position: relative; aspect-ratio: 16 / 9; overflow: hidden; border-radius: var(--radius-card); }
  img { width: 100%; height: 100%; object-fit: cover; filter: var(--play-blur); transform: scale(var(--clip-blur-scale)); }
  article { overflow-wrap: anywhere; }
</style>
