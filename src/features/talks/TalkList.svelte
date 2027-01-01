<!-- Steam discussion filters on the Xbox Game Pass page. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import LoadMore from "../../lib/ui/LoadMore.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickTalkWords, type TalkWords } from "../../lib/words/talks/index.ts";
  import type { LoaderState } from "../../lib/machines/loader.ts";
  import { readPage, type List } from "./calls.browser.ts";
  import Icon from "../../lib/ui/Icon.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import TalkRow from "../../lib/ui/TalkRow.svelte";

  type Sort = keyof TalkWords["sorts"];
  let {
    name,
    list,
    sort,
    slug,
    now,
    onstart,
    onopen,
    onsort,
    phase,
    deleted,
  }: {
    name: string;
    list: List;
    sort: Sort;
    slug: string;
    now: number;
    phase?: LoaderState;
    deleted?: boolean;
    onstart: () => void;
    onopen: (id: string) => void;
    onsort: (sort: Sort) => void;
  } = $props();
  const words = getWords(),
    w = pickTalkWords(words.locale);
  const sorts = Object.keys(w.sorts) as Sort[];
  let rows = $derived(list);
  let state = $derived<LoaderState>(phase ?? (rows.total ? "ready" : "empty"));
  async function more() {
    if (!rows.next || state === "loadingMore") return;
    state = "loadingMore";
    try {
      const query = new URLSearchParams({ sort, cursor: rows.next });
      const page = await readPage<List>("/api/games/" + slug + "/talks?" + query);
      const ids = new Set(rows.talks.map(t => t.id));
      rows = { ...page, talks: [...rows.talks, ...page.talks.filter(t => !ids.has(t.id))] };
      state = page.next ? "ready" : "end";
    } catch {
      state = "moreFailed";
    }
  }
</script>

<main data-talk-list data-state={state} data-sort={sort}>
  <header class="hd">
    <small>{name}</small>
    <h1>{w.count(rows.total)}</h1>
  </header>
  <Button wide onclick={onstart}><Icon name="plus" size="small" />{w.start}</Button>
  <Chips
    label={w.sortLabel}
    chips={sorts.map(value => ({ value, label: w.sorts[value] }))}
    value={[sort]}
    onpick={id => onsort(id as Sort)}
  />
  <section>
    {#if state === "loading"}<Spinner />
    {:else if state === "failed"}<Button onclick={() => onsort(sort)}>{words.common.tryAgain}</Button>
    {:else if !rows.total}<strong>{w.empty}</strong><span>{w.tip}</span>
    {:else}
      {#each rows.talks as item (item.id)}
        {@const when = (item.lastReplyAt ? w.last : w.started)(
          w.ago(now - new Date(item.lastReplyAt ?? item.madeAt).getTime()),
        )}
        <TalkRow
          title={item.hidden === "checking" ? words.common.checking : item.title}
          who={item.writer.name}
          maker={item.writer.maker}
          replies={item.replyCount}
          pinned={!!item.pinnedAt}
          closed={item.hidden === "down" || !!item.closedAt}
          closedLabel={item.hidden === "down" ? w.hidden : w.closed}
          {when}
          onclick={() => onopen(item.id)}
        />
      {/each}
    {/if}
  </section>
  {#if rows.next || state === "end"}<LoadMore now={state} onmore={more} onretry={more} />{/if}
  {#if deleted}<Toast message={w.deleted} />{/if}
</main>

<style>
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    max-width: var(--talk-width);
    margin: auto;
    padding: var(--edge);
    color: var(--pg-text);
  }
  .hd {
    overflow-wrap: anywhere;
  }
  small {
    color: var(--pg-soft);
  }
  h1 {
    margin: 0;
    font: var(--weight-strong) var(--title-sm)/var(--line-tight) var(--font-text);
  }
  main :global(.rk-chip) {
    white-space: nowrap;
  }
  section {
    --row-bg: var(--pg-bg);
    display: grid;
    background: var(--pg-card);
    border-radius: var(--radius-tile);
    padding: var(--space-4);
  }
</style>
