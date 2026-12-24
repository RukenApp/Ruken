<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { reasonsFor } from "../checks/checks.browser.ts";
  import { GameFrame } from "../play/play.browser.ts";
  import AIFinding from "./AIFinding.svelte";
  import BlurredPicture from "./BlurredPicture.svelte";
  import GameMedia from "./GameMedia.svelte";
  import LockCard from "./LockCard.svelte";
  import LockFile from "./LockFile.svelte";
  import StaffPage from "./StaffPage.svelte";
  import YourCall from "./YourCall.svelte";
  import type { LockAsk, Review } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  let { onback, view, initial }: { onback?: () => void; view: Review; initial?: "accept" | "send-back" | "take-down" } = $props();
  const words = getWords();
  const { staff: w, gameFiles } = pickMakerWords(words.locale);
  const reasons = Object.fromEntries(reasonsFor("files").map(({ code, staff }) => [code, staff]));
  // svelte-ignore state_referenced_locally
  let action = $state<"accept" | "send-back" | "take-down" | "leave-up" | undefined>(initial);
  let phase = $state("ready"), expanded = $state(false), asking = $state<LockAsk>();
  const lock = { room: "games", onlock: (ask: LockAsk) => { asking = ask; } } as const;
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

<StaffPage {onback} blocked={!!action || !!asking} title={w.queue} room="games" back="/staff/games" {phase}>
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
      {#if update.picture}
        {@const { key, src, ai } = update.picture}
        <LockFile file={key} about={update.title} {ai} lock={view.lock} {...lock}>
          {#if update.held}<b>{w.pending}</b><BlurredPicture {src} title={update.title} />{:else}<img {src} alt={update.title} />{/if}
        </LockFile>
      {/if}
    {/each}
  </Tile>
  <GameMedia clips={view.clips} pictures={view.pictures} lock={view.lock} {...lock} />
  {#if view.size}
    <Tile title={w.files}>
      <b>{view.size}</b><p>{view.sites}</p>
      <b>{!view.findings ? w.noScan : view.findings.length ? gameFiles.flagged : w.clean}</b>
      {#if view.outside?.length}<p>{w.outside(view.outside.join(", "))}</p>{/if}
      <!-- While there is a call to make, what was flagged is over its buttons. -->
      {#if !view.waiting || view.own}{#each view.findings ?? [] as finding (finding)}<p>{finding}</p>{/each}{/if}
      <Button variant="quiet" wide aria-expanded={expanded} onclick={() => expanded = !expanded}>{w.list}</Button>
      {#if expanded}
        {#each view.files as file (file.path)}
          <div class="file"><span>{file.path}</span><small>{w.bytes(file.bytes)}</small></div>
        {/each}
      {/if}
    </Tile>
  {/if}
  {#snippet side()}
    <div class="side" inert={!!asking}>
    {#if view.asked}<div data-asked><Tile title={w.asked}>{#if view.asked.byAi}<p class="asked">{w.aiSent}</p>{/if}<p class="asked">{view.asked.words}</p></Tile></div>{/if}
    {#if view.ai}<AIFinding view={view.ai} would="game" {reasons} />{/if}
    <Tile title={w.maker}>
      <b>{view.maker}</b><p>{w.admitted(view.admitted)}</p>
      <small>{w.kind[view.kind]}</small>
      {#if view.changes.length}<b>{w.changes}</b><p>{view.changes.join(" · ")}</p>{/if}
    </Tile>
    {#if view.canPlay && !view.own}
      <div bind:this={player} inert={!!action} data-state={playState}>
        {#if playState === "failed"}<p role="alert">{w.failed}</p>{/if}
        <Button variant="quiet" wide state={playState === "loading" ? "busy" : "rest"} onclick={play}>{w.play}</Button>
        <small>{w.playing}</small>
      </div>
    {/if}
    <YourCall {view} bind:action bind:phase />
    </div>
  {/snippet}
</StaffPage>
<LockCard bind:ask={asking} lock={view.lock} />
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
