<!-- Xbox Game Pass game tile, Steam discussions. -->
<script lang="ts">
  import Tile from "../../lib/ui/Tile.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import TalkRow from "../../lib/ui/TalkRow.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickTalkWords, type TalkWords } from "../../lib/words/talks/index.ts";
  import type { LoaderState } from "../../lib/machines/loader.ts";
  import type { List } from "./talks.browser.ts";

  type Sort = keyof TalkWords["sorts"];
  let {
    list,
    now,
    sort = "busy",
    phase,
    onall,
    onstart,
    onopen,
    retry,
  }: {
    list: List;
    now: number;
    sort?: Sort;
    phase?: LoaderState;
    onall?: () => void;
    onstart: () => void;
    onopen: (id: string) => void;
    retry?: () => void;
  } = $props();
  const words = getWords(),
    w = pickTalkWords(words.locale);
  const state = $derived(phase ?? (list.total ? "ready" : "empty"));
</script>

<section data-talks-tile data-sort={sort} data-state={state}>
  <Tile title={w.title} more={onall && list.total ? w.all(list.total) : undefined} onmore={onall}>
    {#if state === "loading"}<Spinner />
    {:else if state === "failed"}<Button onclick={retry}>{words.common.tryAgain}</Button>
    {:else if !list.total}<strong>{w.empty}</strong><span>{w.tip}</span>
    {:else}
      {#each list.talks as item (item.id)}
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
    {#snippet actions()}<Button onclick={onstart}>{w.start}</Button>{/snippet}
  </Tile>
</section>

<style>
  section {
    min-width: 0;
  }
  :global([data-themed="true"]) section {
    --chalk: var(--pg-text);
    --sage: var(--pg-text);
    --felt: var(--pg-bg);
    --pay-light: var(--pg-text);
  }
  :global([data-themed="true"]) section :global(.button.main),
  :global([data-themed="true"]) section :global(.maker) {
    background: var(--pg-text);
    color: var(--pg-card);
  }
</style>
