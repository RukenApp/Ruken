<!-- Linktree, profile.html#player. Each list keeps its place when the other opens. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { SvelteMap } from "svelte/reactivity";
  import { resolve } from "$app/paths";
  import { timedFetch } from "../../lib/machines/budget.ts";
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
  import type { FanClips, OwnTabs, ProfileChannel, PersonItem, PersonTab, PersonList } from "./ports.ts";
  import Channels from "./Channels.svelte";
  import ClipGrid from "./ClipGrid.svelte";

  let {
    handle,
    name,
    copy,
    tabs,
    value = $bindable(),
    fanClips,
    channels,
    mine,
    own = false,
    languages,
    read = request,
  }: {
    /** Your own page only: Library first, then Saved and Liked after the ones others see. */
    mine?: OwnTabs;
    fanClips?: FanClips;
    channels?: ProfileChannel[];
    own?: boolean;
    languages?: readonly string[];
    tabs: PersonTab[];
    handle: string;
    name: string;
    copy: PeopleWordsShape["page"];
    value?: string;
    read?: (tab: PersonTab, offset: number) => Promise<PersonList>;
  } = $props();

  async function request(tab: PersonTab, offset: number): Promise<PersonList> {
    const response = await timedFetch(
      resolve("/api/pages/[handle]/items", { handle }) + "?tab=" + tab + "&offset=" + offset,
    );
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
    return {
      load,
      get now() {
        return now;
      },
      get items() {
        return items;
      },
      get next() {
        return next;
      },
    };
  }

  const lists = { reposts: list("reposts"), reviews: list("reviews") };
  const words = getWords();
  const creators = $derived((fanClips || channels) && pickCreatorsWords(languages ?? words.locale));
  const choices = $derived([
    ...(fanClips && creators ? [{ value: "clips", label: creators.profile.clips }] : []),
    ...(channels && creators
      ? [
          {
            value: "streams",
            label: creators.profile.streams,
            ...(channels[0]?.live
              ? { unseen: true, ariaLabel: creators.profile.streams + ", " + creators.feed.liveNow }
              : {}),
          },
        ]
      : []),
    ...(mine?.library ? [{ value: "library", label: mine.library.label }] : []),
    ...tabs.map(value => ({ value, label: copy[value] })),
    ...(mine ? (["saved", "liked"] as const).map(value => ({ value, label: mine[value].label })) : []),
  ]);
  const shown = $derived(choices.some(choice => choice.value === value) ? value : choices[0]?.value);
  onMount(() => {
    for (const tab of tabs) void lists[tab].load();
  });
</script>

{#snippet none(tab: PersonTab)}
  {#if tab === "reposts"}
    <EmptyState icon="repost" title={copy.noReposts} line={copy.repostsHint} />
  {:else}
    <EmptyState icon="star" title={copy.noReviews} line={copy.reviewsHint} />
  {/if}
{/snippet}

<section class="person" class:with-clips={choices.length >= 3}>
  <Tabs manual label={name} value={shown ?? ""} onchange={next => (value = next)} tabs={choices} />
  {#if fanClips && creators}
    <div hidden={shown !== "clips"} data-person-tab="clips" data-state="ready">
      {#if shown === "clips"}<ClipGrid {fanClips} {languages} />{/if}
    </div>
  {/if}
  {#if channels}
    <div hidden={shown !== "streams"} data-person-tab="streams" data-state="ready">
      {#if shown === "streams"}<Channels {channels} {languages} {own} />{/if}
    </div>
  {/if}
  {#if mine}
    {#each ["library", "saved", "liked"] as const as tab (tab)}
      {#if mine[tab]}<div hidden={shown !== tab} data-person-tab={tab} data-state="ready">
          {#if shown === tab}{@render mine[tab].list()}{/if}
        </div>{/if}
    {/each}
  {/if}
  {#each tabs as tab (tab)}
    {@const list = tab === "reposts" ? lists.reposts : lists.reviews}
    <div
      hidden={shown !== tab}
      data-person-tab={tab}
      data-state={list.now === "loadingMore" ? "more" : list.now === "moreFailed" ? "more-failed" : list.now}
    >
      {#if shown === tab}
        {#if list.now === "loading"}
          <!-- As tall as a list with nothing in it, or what is below would move from under a finger when that comes. Three shapes would be taller. -->
          <div class="coming">
            <Skeleton shape={tab === "reposts" ? "tile" : "row"} count={2} />
            <div class="room" aria-hidden="true">{@render none(tab)}</div>
          </div>
        {:else if list.now === "failed"}
          <FailedState title={copy.failed} line="" onretry={list.load} />
        {:else if list.now === "empty"}
          {@render none(tab)}
        {:else}
          <div class:games={tab === "reposts"} class="items">
            {#each list.items as item (item.slug)}
              {@const href = resolve("/g/[slug]", { slug: item.slug })}
              {#if item.review}
                <a {href}>
                  <ReviewCard compact name={item.name} stars={item.review.stars} text={item.review.text} when={name} />
                </a>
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
  .person {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
  }
  .person > :global(* > .rk-tabs) {
    max-width: none;
  }
  .person > :global(* > .rk-tabs .rk-tab) {
    min-height: var(--target);
  }
  /* The picked list is white here (profile.html .seg). */
  .person > :global(* > .rk-tabs .rk-tab[data-state="active"]) {
    background: var(--chalk);
    color: var(--felt-deep);
  }
  .person > :global(* > .rk-tabs .rk-tab .icon) {
    display: none;
  }
  :global([data-themed="true"]) .person > :global(* > .rk-tabs .rk-tab[data-state="active"]) {
    background: var(--pg-text);
    color: var(--pg-bg);
    --chalk: var(--pg-bg);
    --felt-raised: var(--pg-text);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    /* A creator has up to six lists. One that doesn't fit goes to a second row. */
    .with-clips > :global(* > .rk-tabs) {
      display: flex;
      flex-wrap: wrap;
    }
    .with-clips > :global(* > .rk-tabs .rk-tab) {
      flex: 1 1 auto;
      padding-inline: var(--space-1);
      font-size: var(--text-xs);
    }
  }
  .coming {
    display: grid;
    align-items: start;
  }
  .coming > :global(*) {
    grid-area: 1 / 1;
  }
  .room {
    visibility: hidden;
  }
  .items {
    display: grid;
    gap: var(--space-3);
  }
  .games {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .games {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .games {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  a {
    text-decoration: none;
    color: inherit;
  }
</style>
