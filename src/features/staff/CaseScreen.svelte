<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { reasonsFor } from "../checks/checks.browser.ts";
  import AIFinding from "./AIFinding.svelte";
  import BlurredPicture from "./BlurredPicture.svelte";
  import GameStore, { type Sample as StoreSample } from "./GameStore.svelte";
  import GameMedia from "./GameMedia.svelte";
  import LockCard from "./LockCard.svelte";
  import LockFile from "./LockFile.svelte";
  import PlayItYourself from "./PlayItYourself.svelte";
  import StaffPage from "./StaffPage.svelte";
  import YourCall from "./YourCall.svelte";
  import type { LockAsk, Review } from "./views.ts";
  let { onback, view, initial, store }: { onback?: () => void; view: Review; initial?: "accept" | "send-back" | "take-down"; /** For the catalogue. */ store?: StoreSample } = $props();
  const words = getWords();
  const { staff: w, gameFiles } = pickMakerWords(words.locale);
  const reasons = Object.fromEntries(reasonsFor("files").map(({ code, staff }) => [code, staff]));
  // svelte-ignore state_referenced_locally
  let action = $state<"accept" | "send-back" | "take-down" | "leave-up" | undefined>(initial);
  let phase = $state("ready"), expanded = $state(false), storing = $state(false), asking = $state<LockAsk>();
  const opened = () => { if (phase === "failed") phase = "ready"; };
  const lock = $derived({ room: "games", lock: view.lock, locks: view.locks, onlock: (ask: LockAsk) => { asking = ask; } } as const);
</script>

<StaffPage {onback} blocked={!!action || !!asking || storing} title={w.queue} room="games" back="/staff/games" {phase}>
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
        <LockFile file={key} about={update.title} {ai} {...lock}>
          {#if update.held}<b>{w.pending}</b><BlurredPicture {src} title={update.title} />{:else}<img {src} alt={update.title} />{/if}
        </LockFile>
      {/if}
    {/each}
  </Tile>
  <GameMedia clips={view.clips} pictures={view.pictures} {...lock} />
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
      <PlayItYourself title={view.name} address={"/api/staff/games/" + view.slug} version={view.version} blocked={!!action || storing} onopened={opened} />
    {/if}
    <div inert={storing}><YourCall {view} bind:action bind:phase /></div>
    {#if view.store}<GameStore {view} store={view.store} sample={store} blocked={!!action} bind:asking={storing} />{/if}
    </div>
  {/snippet}
</StaffPage>
<LockCard bind:ask={asking} lock={view.lock} />

<style>
  .side { display: grid; gap: var(--space-4); min-width: 0; }
  .asked { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  img { width: 100%; display: block; border-radius: var(--radius-field); }
  .file { display: flex; gap: var(--space-3); justify-content: space-between; align-items: center; }
  .file small { flex: none; }
</style>
