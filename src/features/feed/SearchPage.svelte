<!-- Instagram Reels search, as drawn in feed-a-reels.html. AppShell hosts GamepadKeyboard. -->
<script lang="ts">
  import { rememberPress } from "./share.ts";
  import { onDestroy, onMount } from "svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import GamepadHelpButton from "../../lib/ui/GamepadHelpButton.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import PersonRow from "../../lib/ui/PersonRow.svelte";
  import SearchField from "../../lib/ui/SearchField.svelte";
  import SignInAskCard from "../../lib/ui/SignInAskCard.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import type { Found } from "./search.ts";

  let { query, found, longest, looking = false, onback, onsearch, onaccount }: {
    query: string;
    found: Found | null;
    longest: number;
    looking?: boolean;
    onback?: () => void;
    onsearch?: (query: string) => Promise<void>;
    onaccount?: (path: "/sign-in" | "/sign-up") => void;
  } = $props();

  const words = getWords();
  const copy = words.search;
  // svelte-ignore state_referenced_locally
  let typed = $state(query);
  // svelte-ignore state_referenced_locally
  let synced = query;
  let form: HTMLFormElement;
  let ask = $state(false);
  let pending = $state(false);
  let failed = $state(false);
  let timer: ReturnType<typeof setTimeout>;
  let revision = 0;
  let inflight = 0;
  const wanted = $derived(typed.trim());
  const now = $derived(!wanted ? "blank" : pending || looking ? "looking" :
    failed || query !== wanted || !found ? "failed" : found.games.length || found.makers.length ? "results" : "nothing");

  $effect(() => {
    const incoming = query;
    if (pending || incoming === synced) return;
    synced = incoming;
    failed = false;
    if (typed.trim() !== incoming) typed = incoming;
  });

  function request(value: string, immediate = false) {
    clearTimeout(timer);
    typed = value;
    const current = ++revision;
    const term = value.trim();
    if (!value && form.contains(document.activeElement)) form.querySelector("input")?.focus();
    if (!immediate && inflight === 0 && term === query && !failed && (!term || found !== null)) {
      pending = false;
      return;
    }
    failed = false;
    pending = true;
    async function run() {
      inflight++;
      try {
        await onsearch?.(term);
      } catch {
        if (current === revision) failed = true;
      } finally {
        inflight--;
        if (current === revision) pending = false;
      }
    }
    if (immediate || !term || (inflight > 0 && term === query)) void run();
    else timer = setTimeout(() => void run(), 250);
  }

  onMount(() => { if (onsearch) form.querySelector("input")?.focus(); });
  onDestroy(() => clearTimeout(timer));
</script>

<section aria-label={words.common.search} data-state={now}>
  <div class="bar">
    {#if onback}<IconButton icon="back" data-pad-back="" label={words.common.back} onclick={onback} />{/if}
    <form bind:this={form} role="search" method="get" action="/search"
      onsubmit={(event) => { event.preventDefault(); request(typed, true); }}>
      <SearchField name="q" maxlength={longest} label={copy.label} placeholder={copy.placeholder} value={typed} oninput={request} />
    </form>
    <GamepadHelpButton />
  </div>
  <div class="body" aria-live="polite">
    {#if now === "blank"}
      <EmptyState icon="search" title={copy.title} line={copy.hint} />
    {:else if now === "looking"}
      <div class="looking"><Spinner />{words.field.looking}</div>
    {:else if now === "failed"}
      <FailedState title={copy.failed} line={copy.failedLine} onretry={() => request(typed, true)} />
    {:else if now === "nothing"}
      <EmptyState icon="search" title={words.field.nothingFound} line={copy.nothingLine} />
    {:else if found}
      <div class="groups">
        {#if found.games.length}
          <div>
            <h2>{copy.games}</h2>
            <div class="games">
              {#each found.games as game (game.slug)}
                <GameTile href={"/g/" + game.slug} name={game.name} maker={game.maker ?? undefined}>
                  {#snippet picture()}<img src={game.still} alt="" />{/snippet}
                </GameTile>
              {/each}
            </div>
          </div>
        {/if}
        {#if found.makers.length}
          <div>
            <h2>{copy.makers}</h2>
            {#each found.makers as maker (maker.handle)}
              <PersonRow plain name={maker.name} address={"@" + maker.handle} face={maker.photo ?? undefined}
                following={false} onfollow={() => { rememberPress(maker.handle, "follow", location.pathname + location.search); ask = true; }} />
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  </div>
</section>
<SignInAskCard bind:open={ask} onsignin={() => onaccount?.("/sign-in")} onmake={() => onaccount?.("/sign-up")} />

<style>
  section { display: flex; flex-direction: column; width: min(var(--reading-width), 100%); margin: 0 auto; height: 100dvh; padding: var(--feed-top) var(--feed-edge) 0; }
  .bar { position: sticky; top: 0; display: flex; align-items: center; gap: var(--space-3); background: var(--felt); }
  form { flex: 1; min-width: 0; }
  .body { overflow-y: auto; padding: var(--space-3); flex: 1; }
  .body:not(:has(.groups)), .looking { display: grid; place-items: center; gap: var(--space-3); }
  .groups, .games { display: grid; gap: var(--space-4); align-items: start; }
  .groups { grid-template-columns: minmax(0, 1fr); }
  .groups > div { min-width: 0; }
  .games { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-3); }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    .games { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    .groups:has(> div + div) { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); }
  }
  h2 { color: var(--sage); margin: 0 0 var(--space-3); font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text); }
</style>
