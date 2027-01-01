<!-- Instagram Reels search, as drawn in feed-a-reels.html. AppShell hosts GamepadKeyboard. -->
<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import GamepadHelpButton from "../../lib/ui/GamepadHelpButton.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import PersonRow from "../../lib/ui/PersonRow.svelte";
  import SearchField from "../../lib/ui/SearchField.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import type { Browse, Found } from "./ports.ts";

  let {
    query,
    found,
    browse,
    played = [],
    longest,
    looking = false,
    signIn,
    madeGames,
    follows,
    onperson,
    onback,
    onsearch,
  }: {
    query: string;
    found: Found | null;
    /** What is shown before anything is typed. */
    browse?: Browse | null;
    /** The games they played last. */
    played?: { name: string; slug: string; poster: string | null }[];
    longest: number;
    looking?: boolean;
    signIn?: string;
    /** "4 games", under a maker's name. */
    madeGames?: (count: number) => string;
    follows?: Map<string, { on: boolean; phase: "rest" | "saving"; tap(): void }>;
    onperson?: (handle: string) => void;
    onback?: () => void;
    onsearch?: (query: string) => Promise<void>;
  } = $props();

  const words = getWords();
  const copy = words.search;
  // svelte-ignore state_referenced_locally
  let typed = $state(query);
  // svelte-ignore state_referenced_locally
  let synced = query;
  let form: HTMLFormElement;
  let pending = $state(false);
  let failed = $state(false);
  let timer: ReturnType<typeof setTimeout>;
  let revision = 0;
  let inflight = 0;
  const wanted = $derived(typed.trim());
  const now = $derived(
    !wanted
      ? "blank"
      : pending || looking
        ? "looking"
        : failed || query !== wanted || !found
          ? "failed"
          : found.games.length || found.makers.length || found.members.length
            ? "results"
            : "nothing",
  );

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

  /** The kinds go when one is picked. A key or the gamepad goes on from the field, and a finger opens no keyboard. */
  function pickKind(kind: string) {
    request(kind, true);
    const { pad, way } = document.documentElement.dataset;
    if (pad === "on" || way === "keys") void giveLostFocus(() => form.querySelector("input"));
  }

  onMount(() => {
    if (onsearch) form.querySelector("input")?.focus();
  });
  onDestroy(() => clearTimeout(timer));
</script>

{#snippet tiles(games: { slug: string; name: string; maker?: string | null; still: string | null }[], to = "/g/")}
  <div class="games">
    {#each games as game (game.slug)}
      <GameTile href={to + game.slug} name={game.name} maker={game.maker ?? undefined}>
        {#snippet picture()}{#if game.still}<img src={game.still} alt="" />{/if}{/snippet}
      </GameTile>
    {/each}
  </div>
{/snippet}

<section aria-label={words.common.search} data-state={now}>
  <div class="bar">
    {#if onback}<IconButton icon="back" data-pad-back="" label={words.common.back} onclick={onback} />{/if}
    <form
      bind:this={form}
      role="search"
      method="get"
      action="/search"
      onsubmit={event => {
        event.preventDefault();
        request(typed, true);
      }}
    >
      <SearchField
        name="q"
        maxlength={longest}
        label={copy.label}
        placeholder={copy.placeholder}
        value={typed}
        oninput={request}
      />
    </form>
    <GamepadHelpButton />
  </div>
  <div class="body" aria-live="polite">
    {#if now === "blank" && (played.length || browse?.games.length)}
      <div class="groups">
        {#if played.length}
          <div>
            <h2>{words.playCard.keep}</h2>
            {@render tiles(
              played.map(({ poster, ...game }) => ({ ...game, still: poster })),
              "/play/",
            )}
          </div>
        {/if}
        {#if browse?.kinds.length}
          <div>
            <h2>{copy.kinds}</h2>
            <Chips
              label={copy.kinds}
              value={[]}
              chips={browse.kinds.map(word => ({ value: word, label: word }))}
              onpick={pickKind}
            />
          </div>
        {/if}
        {#if browse?.games.length}
          <div>
            <h2>{copy.fresh}</h2>
            {@render tiles(browse.games)}
          </div>
        {/if}
      </div>
    {:else if now === "blank"}
      <EmptyState page icon="search" title={copy.title} line={copy.hint} />
    {:else if now === "looking"}
      <div class="looking"><Spinner />{words.field.looking}</div>
    {:else if now === "failed"}
      <div role="alert">
        <EmptyState
          page
          icon="close"
          title={copy.failed}
          line={copy.failedLine}
          action={words.common.tryAgain}
          onaction={() => request(typed, true)}
        />
      </div>
    {:else if now === "nothing"}
      <div data-members={found?.memberState}>
        <EmptyState page icon="search" title={words.field.nothingFound} line={copy.nothingLine} />
        {#if found?.memberState === "signed-out"}<p>{signIn}</p>{/if}
      </div>
    {:else if found}
      <h1 class="aloud">{copy.title}</h1>
      <div class="groups">
        {#if found.games.length}
          <div>
            <h2>{copy.games}</h2>
            {@render tiles(found.games)}
          </div>
        {/if}
        <div class="people">
          {#if found.makers.length}
            <div>
              <h2>{copy.makers}</h2>
              {#each found.makers as maker (maker.handle)}
                {@const follow = follows?.get(maker.handle)}
                <PersonRow
                  name={maker.name}
                  address={madeGames?.(maker.games) ?? "@" + maker.handle}
                  face={maker.photo ?? undefined}
                  onclick={() => onperson?.(maker.handle)}
                  following={follow?.on ?? maker.following}
                  state={follow?.phase}
                  onfollow={follow?.tap}
                />
              {/each}
            </div>
          {/if}
          <div data-members={found.memberState}>
            {#if found.memberState === "signed-out"}
              <p>{signIn}</p>
            {:else if found.members.length}
              <h2>{copy.members}</h2>
              {#each found.members as member (member.handle)}
                {@const follow = follows?.get(member.handle)}
                <PersonRow
                  name={member.name}
                  address={"@" + member.handle}
                  face={member.photo ?? undefined}
                  initial
                  onclick={() => onperson?.(member.handle)}
                  following={follow?.on ?? member.following}
                  state={follow?.phase}
                  onfollow={follow?.tap}
                />
              {/each}
            {/if}
          </div>
        </div>
      </div>
    {/if}
  </div>
</section>

<style>
  .aloud {
    position: absolute;
    width: var(--thin-line);
    height: var(--thin-line);
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
  }
  section {
    display: flex;
    flex-direction: column;
    width: min(var(--search-width), 100%);
    margin: 0 auto;
    height: 100dvh;
    padding: calc(var(--feed-top) + var(--window-top)) var(--feed-edge) 0;
  }
  .bar :global(.clear) {
    background: var(--wash);
    border-radius: var(--radius-box);
  }
  .bar {
    position: sticky;
    top: var(--window-top);
    display: flex;
    align-items: center;
    gap: var(--space-3);
    background: var(--felt);
  }
  form {
    flex: 1;
    min-width: 0;
  }
  /* The room at its sides is for a focus ring; what is in it lines up with the box above. */
  .body {
    overflow-y: auto;
    margin: 0 calc(-1 * var(--space-3));
    padding: var(--space-3);
    flex: 1;
  }
  .body:not(:has(.groups)),
  .looking {
    display: grid;
    place-items: start center;
    align-content: start;
    gap: var(--space-3);
  }
  .body:not(:has(.groups)) {
    padding-top: 10vh;
  }
  .body :global(.empty) {
    gap: var(--space-4);
    padding-block: 0;
  }
  .body :global(.mark) {
    background: var(--felt-raised);
    corner-shape: var(--corner-round);
    color: var(--pay-light);
  }
  .body :global(.empty h1) {
    font-size: var(--search-title);
    text-wrap: balance;
  }
  .body :global(.empty p) {
    color: var(--chalk);
  }
  .body :global(.empty .button) {
    min-width: var(--search-again);
    min-height: var(--play-action);
    font-size: var(--play-action-text);
  }
  .people {
    display: grid;
    gap: var(--space-4);
    grid-template-columns: minmax(0, 1fr);
  }
  /* Each person on a card of their own, with Follow beside the name unless a word of it would have to break. */
  .people :global(.person) {
    padding: var(--space-2) var(--space-3);
    border: 0;
    border-radius: var(--radius-tile);
    background: var(--felt-raised);
  }
  .people :global(.person + .person) {
    margin-top: var(--space-2);
  }
  .people :global(.who) {
    flex: 1 1 min-content;
  }
  .people :global(.words) {
    display: flex;
    flex: 1;
    flex-direction: column;
  }
  .people :global(.words b),
  .people :global(.words span) {
    overflow-wrap: break-word;
  }
  .people :global(.follow) {
    flex: none;
    padding-inline: var(--space-3);
    background: var(--pay);
    box-shadow: none;
  }
  .people :global(.follow.on) {
    background: var(--felt);
  }
  .people:not(:has(h2, p)),
  .people > div:empty {
    display: none;
  }
  p {
    color: var(--sage);
    text-align: center;
  }
  .groups,
  .games {
    display: grid;
    gap: var(--space-4);
    align-items: start;
  }
  .groups {
    grid-template-columns: minmax(0, 1fr);
  }
  .groups > div {
    min-width: 0;
  }
  .games {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-3);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .people :global(.follow .icon) {
      display: none;
    }
    .games {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .body:not(:has(.groups)) {
      padding-top: var(--space-3);
    }
    .body :global(.empty) {
      gap: var(--space-2);
    }
    .body :global(.mark) {
      width: var(--target);
      height: var(--target);
    }
    .body :global(.mark .icon) {
      width: var(--icon);
      height: var(--icon);
    }
    .people :global(.person) {
      min-height: var(--target);
      padding-block: var(--space-1);
    }
    .groups:has(> div + .people h2, > div + .people p) {
      grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
    }
  }
  h2 {
    color: var(--sage);
    margin: 0 0 var(--space-3);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
</style>
