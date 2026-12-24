<!-- Linktree, profile.html#player. Each list keeps its place when the other opens. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { SvelteMap } from "svelte/reactivity";
  import { resolve } from "$app/paths";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { loader, type LoaderState } from "../../lib/machines/loader.ts";
  import Tabs from "../../lib/ui/Tabs.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import FailedState from "../../lib/ui/FailedState.svelte";
  import GameTile from "../../lib/ui/GameTile.svelte";
  import LoadMore from "../../lib/ui/LoadMore.svelte";
  import ReviewCard from "../../lib/ui/ReviewCard.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import type { PeopleWordsShape } from "../../lib/words/people/index.ts";
  import type { FanClips, ProfileChannel, PersonItem, PersonTab, PersonList } from "./ports.ts";
  import Channels from "./Channels.svelte";
  import ClipGrid from "./ClipGrid.svelte";

  let { handle, name, copy, tabs, initial, fanClips, channels, own = false, languages, read = request }: {
    fanClips?: FanClips;
    channels?: ProfileChannel[];
    own?: boolean;
    languages?: readonly string[];
    tabs: PersonTab[]; handle: string; name: string; copy: PeopleWordsShape["page"]; initial?: PersonTab;
    read?: (tab: PersonTab, offset: number) => Promise<PersonList>;
  } = $props();

  async function request(tab: PersonTab, offset: number): Promise<PersonList> {
    const response = await fetch(resolve("/api/pages/[handle]/items", { handle }) + "?tab=" + tab + "&offset=" + offset,
      { signal: AbortSignal.timeout(WAIT_BUDGET_MS) });
    if (!response.ok) throw new Error();
    return response.json();
  }

  function list(tab: PersonTab) {
    const machine = loader.create();
    let now = $state<LoaderState>("loading");
    let items = $state<PersonItem[]>([]);
    let next = $state<number | null>(0);
    async function load() {
      if (machine.can("retry")) now = machine.send("retry");
      else if (machine.can("more")) now = machine.send("more");
      try {
        const result = await read(tab, next ?? 0);
        const bySlug = new SvelteMap(items.map(item => [item.slug, item]));
        for (const item of result.items) bySlug.set(item.slug, item);
        items = [...bySlug.values()];
        next = result.next;
        now = machine.send(items.length ? "loaded" : "nothing");
      } catch {
        now = machine.send("failed");
      }
    }
    return { load, get now() { return now; }, get items() { return items; }, get next() { return next; } };
  }

  const lists = { reposts: list("reposts"), reviews: list("reviews") };
  const words = getWords();
  const creators = $derived((fanClips || channels) && pickCreatorsWords(languages ?? words.locale));
  const choices = $derived([
    ...fanClips && creators ? [{ value: "clips", label: creators.profile.clips }] : [],
    ...channels && creators ? [{ value: "streams", label: creators.profile.streams,
      ...channels[0]?.live ? { unseen: true, ariaLabel: creators.profile.streams + ", " + creators.feed.liveNow } : {} }] : [],
    ...tabs.map(value => ({ value, label: copy[value] })),
  ]);
  // svelte-ignore state_referenced_locally
  let value = $state<string>(initial && tabs.includes(initial) ? initial : choices[0]!.value);
  onMount(() => {
    for (const tab of tabs) void lists[tab].load();
  });
</script>

<section class="person" class:with-clips={choices.length >= 3} class:four-tabs={choices.length >= 4}>
  <Tabs manual label={name} bind:value tabs={choices} />
  {#if fanClips && creators}
    <div hidden={value !== "clips"} data-person-tab="clips" data-state="ready">
      {#if value === "clips"}<ClipGrid {fanClips} {languages} />{/if}
    </div>
  {/if}
  {#if channels}
    <div hidden={value !== "streams"} data-person-tab="streams" data-state="ready">
      {#if value === "streams"}<Channels {channels} {languages} {own} />{/if}
    </div>
  {/if}
  {#each tabs as tab (tab)}
    {@const list = tab === "reposts" ? lists.reposts : lists.reviews}
    <div hidden={value !== tab} data-person-tab={tab}
      data-state={list.now === "loadingMore" ? "more" : list.now === "moreFailed" ? "more-failed" : list.now}>
      {#if value === tab}
        {#if list.now === "loading"}
          <Skeleton shape={tab === "reposts" ? "tile" : "row"} />
        {:else if list.now === "failed"}
          <FailedState title={copy.failed} line="" onretry={list.load} />
        {:else if list.now === "empty"}
          {#if tab === "reposts"}
            <EmptyState icon="repost" title={copy.noReposts} line={copy.repostsHint} />
          {:else}
            <EmptyState icon="star" title={copy.noReviews} line={copy.reviewsHint} />
          {/if}
        {:else}
          <div class:games={tab === "reposts"} class="items">
            {#each list.items as item (item.slug)}
              {@const href = resolve("/g/[slug]", { slug: item.slug })}
              {#if item.review}
                <a {href}><ReviewCard compact name={item.name} stars={item.review.stars} text={item.review.text} when={name} /></a>
              {:else}
                <GameTile shape="tall" name={item.name} {href}>
                  {#snippet picture()}{#if item.poster}<img src={item.poster} alt="" loading="lazy" />{/if}{/snippet}
                </GameTile>
              {/if}
            {/each}
          </div>
          {#if list.next !== null}<LoadMore now={list.now} onmore={list.load} onretry={list.load} />{/if}
        {/if}
      {/if}
    </div>
  {/each}
</section>

<style>
  .person { width: min(100%, var(--reading-width)); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); }
  .person :global(.rk-tabs) { justify-self: center; }
  :global([data-themed="true"]) .person :global(.rk-tab[data-state="active"]) { background: var(--pg-text); color: var(--pg-bg); --chalk: var(--pg-bg); --felt-raised: var(--pg-text); }
  @media (max-width: 37.5rem) and (orientation: portrait) {
    .with-clips :global(.rk-tabs) { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: auto; }
    .with-clips :global(.rk-tab) { padding-inline: var(--space-1); font-size: var(--text-xs); }
    .four-tabs :global(.rk-tab .icon) { display: none; }
  }
  .items { display: grid; gap: var(--space-3); }
  .games { grid-template-columns: repeat(auto-fit, min(var(--game-tile), (100% - var(--space-3)) / 2)); justify-content: center; }
  a { text-decoration: none; color: inherit; }
</style>
