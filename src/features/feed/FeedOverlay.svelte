<!-- Instagram Reels controls, kept in place while the clip changes. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { FeedClip } from "./service.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { makeFormat } from "../../lib/words/format.ts";
  import ActionRail from "../../lib/ui/ActionRail.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import ClipInfo from "./ClipInfo.svelte";

  let { item, failed, volume, press, move }: {
    item?: Pick<FeedClip, "name" | "oneLine" | "maker" | "marks">;
    failed: boolean;
    volume: Snippet;
    press: (kind: string) => void;
    move: (by: number) => void;
  } = $props();
  const words = getWords();
  const w = words.feed;
  const format = makeFormat({ language: words.locale });
</script>

{#if item}
  <div class="caption"><ClipInfo {item} {press} /></div>
  {#if !failed}
    <div class="actions">
      <ActionRail
        counts={{
          like: format.short(item.marks.likes),
          save: format.short(item.marks.saves),
          repost: format.short(item.marks.reposts),
          share: words.rail.share,
        }}
        onaction={press}
        sound={volume}
      />
    </div>
  {/if}
{/if}
<div class="steps">
  <IconButton overClip icon="up" label={w.previous} onclick={() => move(-1)} />
  {#if item && !failed}<IconButton overClip icon="down" label={w.nextClip} onclick={() => move(1)} />{/if}
</div>
<style>
  .caption,
  .actions { position: absolute; bottom: var(--feed-bottom); }
  .caption { left: var(--feed-edge); right: var(--feed-clear); }
  .actions { right: var(--feed-rail-edge); }
  .steps { display: none; }
  @media (orientation: landscape) {
    .caption { right: auto; width: min(var(--feed-info), 46%); }
  }
  @media (orientation: landscape) and (max-width: 56rem) {
    .caption { max-width: calc(100% - var(--feed-side) - 2 * var(--feed-edge)); }
  }
  @media (orientation: landscape) and (max-height: 31.25rem) {
    .caption { width: min(var(--feed-side), 45%); }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .steps { display: grid; gap: var(--space-3); position: absolute; right: var(--feed-edge); top: 50%; transform: translateY(-50%); }
  }
</style>
