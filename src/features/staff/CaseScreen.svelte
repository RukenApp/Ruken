<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import ClipThumb from "../../lib/ui/ClipThumb.svelte";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { reasonsFor } from "../checks/checks.browser.ts";
  import { GameFrame } from "../play/play.browser.ts";
  import AIFinding from "./AIFinding.svelte";
  import GameStore, { type Sample as StoreSample } from "./GameStore.svelte";
  import StaffPage from "./StaffPage.svelte";
  import YourCall from "./YourCall.svelte";
  import type { Review } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  let { onback, view, initial, store }: { onback?: () => void; view: Review; initial?: "send-back" | "take-down"; /** For the catalogue. */ store?: StoreSample } = $props();
  const words = getWords();
  const { staff: w, gameFiles, studio } = pickMakerWords(words.locale);
  const reasons = Object.fromEntries(reasonsFor("files").map(({ code, staff }) => [code, staff]));
  // svelte-ignore state_referenced_locally
  let action = $state<"send-back" | "take-down" | "leave-up" | undefined>(initial);
  let phase = $state("ready"), expanded = $state(false), viewing = $state(-1), storing = $state(false);
  let frameUrl = $state(""), playState = $state("rest");
  /** The game covers the whole screen, so what is behind it, the room list too, is shut away while it plays. */
  const covering = (dialog: HTMLDialogElement) => dialog.showModal();
  let session = $state<HTMLDialogElement>(), player = $state<HTMLElement>();
  /** Back to the button that opened the game. A browser that gives a pressed button no focus has none to give back. */
  async function leave(next: "rest" | "failed") {
    const played = session;
    playState = next;
    played?.close();
    frameUrl = "";
    await tick();
    if (played) giveFocus(player?.querySelector("button"));
  }
  const stop = () => leave("rest"), failed = () => leave("failed");
  async function play() {
    playState = "loading";
    try {
      const result = await fetch("/api/staff/games/" + view.slug, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ do: "look", version: view.version }), signal: AbortSignal.timeout(WAIT_BUDGET_MS) });
      if (!result.ok) return failed();
      frameUrl = (await result.json()).look;
    } catch { failed(); }
  }
</script>

<StaffPage {onback} blocked={!!action || storing} title={w.queue} room="games" back="/staff/games" {phase}>
  <h1>{view.name}</h1>
  <Tile title={w.answers}>
    {#each view.rows as row (row.title)}
      {#if row.value || row.before}
        <div><small>{row.title}</small>
          {#if row.before}<p><small>{w.live} · {row.before}</small></p>{/if}
          <p>{row.value || words.gamePage.dash}</p>
        </div>
      {/if}
    {/each}
    {#each view.updates as update, i (i)}
      <b>{update.title}</b><p>{update.body}</p>
      {#if update.picture}<img src={update.picture} alt={update.title} />{/if}
    {/each}
  </Tile>
  {#if view.clips.length || view.pictures.length}
    <Tile title={words.gamePage.media}>
      {#each view.clips as clip, i (clip.src)}
        <small>{clip.label} · {i + 1}{clip.held ? " · " + w.pending : ""}</small>
        {#if viewing === i}
          <ClipPlayer wide={clip.src} poster={clip.poster} label={clip.label} framed contained fixedWide controls solidSound loop />
          <Button wide variant="quiet" onclick={() => viewing = -1}>{studio.stop}</Button>
        {:else}
          <ClipThumb label={clip.label} onclick={() => viewing = i}>
            {#snippet picture()}<img src={clip.poster} alt="" />{/snippet}
          </ClipThumb>
        {/if}
      {/each}
      {#each view.pictures as picture, i (i)}
        {#if picture.held}<b>{w.pending}</b>{/if}
        <img src={picture.src} alt={studio.picture(i + 1)} loading="lazy" />
      {/each}
    </Tile>
  {/if}
  {#if view.size}
    <Tile title={w.files}>
      <b>{view.size}</b><p>{view.sites}</p>
      <b>{!view.findings ? w.noScan : view.findings.length ? gameFiles.flagged : w.clean}</b>
      {#if view.outside?.length}<p>{w.outside(view.outside.join(", "))}</p>{/if}
      {#each view.findings ?? [] as finding (finding)}<p>{finding}</p>{/each}
      <Button variant="quiet" wide aria-expanded={expanded} onclick={() => expanded = !expanded}>{w.list}</Button>
      {#if expanded}
        {#each view.files as file (file.path)}
          <div class="file"><span>{file.path}</span><small>{w.bytes(file.bytes)}</small></div>
        {/each}
      {/if}
    </Tile>
  {/if}
  {#snippet side()}
    <div class="side">
    {#if view.asked}<div data-asked><Tile title={w.asked}>{#if view.asked.byAi}<p class="asked">{w.aiSent}</p>{/if}<p class="asked">{view.asked.words}</p></Tile></div>{/if}
    {#if view.ai}<AIFinding view={view.ai} would="game" {reasons} />{/if}
    <Tile title={w.maker}>
      <b>{view.maker}</b><p>{w.admitted(view.admitted)}</p>
      <small>{w.kind[view.kind]}</small>
      {#if view.changes.length}<b>{w.changes}</b><p>{view.changes.join(" · ")}</p>{/if}
    </Tile>
    {#if view.canPlay && !view.own}
      <div bind:this={player} inert={!!action || storing} data-state={playState}>
        {#if playState === "failed"}<p role="alert">{w.failed}</p>{/if}
        <Button variant="quiet" wide state={playState === "loading" ? "busy" : "rest"} onclick={play}>{w.play}</Button>
        <small>{w.playing}</small>
      </div>
    {/if}
    <div inert={storing}><YourCall {view} bind:action bind:phase /></div>
    {#if view.store}<GameStore {view} store={view.store} sample={store} blocked={!!action} bind:asking={storing} />{/if}
    </div>
  {/snippet}
</StaffPage>
{#if frameUrl}
  <dialog bind:this={session} {@attach covering} class="session rk-solid" aria-label={w.playing} data-state={playState} oncancel={event => { event.preventDefault(); void stop(); }}>
    <header><b>{w.playing}</b><Button variant="quiet" onclick={stop}>{w.stop}</Button></header>
    <div class="frame"><GameFrame {frameUrl} title={view.name} paused={false} onloaded={() => playState = "ready"}
      onready={() => playState = "ready"} onfailed={failed} /></div>
  </dialog>
{/if}

<style>
  .side { display: grid; gap: var(--space-4); min-width: 0; }
  .asked { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  img { width: 100%; display: block; border-radius: var(--radius-field); }
  .file, header { display: flex; gap: var(--space-3); justify-content: space-between; align-items: center; }
  .file small, header :global(button) { flex: none; }
  header { padding: var(--space-3); }
  .session { position: fixed; inset: 0; display: grid; grid-template-rows: auto 1fr; width: 100%; max-width: none; height: 100%; max-height: none; margin: 0; padding: 0; border: 0; background: var(--felt); color: var(--chalk); }
  .frame { position: relative; }
</style>
