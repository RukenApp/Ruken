<!-- Instagram Reels controls, kept in place while the clip changes. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Pending } from "./clip-actions.svelte.ts";
  import type { FeedClip } from "./service.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { shortCount } from "../../lib/words/short.ts";
  import ActionRail from "../../lib/ui/ActionRail.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import ClipInfo from "./ClipInfo.svelte";

  let { item, failed, volume, press, move }: {
    item?: FeedClip & { pending?: Pending };
    failed: boolean;
    volume: Snippet;
    press: (kind: string) => void;
    move: (by: number) => void;
  } = $props();
  const words = getWords();
  const w = words.feed;
  const short = shortCount(words.locale);
</script>

{#if item}
  <div class="caption"><ClipInfo {item} {press} {failed} /></div>
  {#if !failed}
    <div class="actions">
      <ActionRail
        pending={item.pending}
        on={{ like: item.marks.liked, save: item.marks.saved, repost: item.marks.reposted }}
        counts={{
          like: short(item.marks.likes),
          save: short(item.marks.saves),
          repost: short(item.marks.reposts),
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
  .caption { position: absolute; bottom: var(--feed-bottom); left: var(--feed-edge); right: var(--feed-clear); max-width: var(--feed-info); }
  .actions { position: absolute; bottom: var(--feed-rail-bottom); right: var(--feed-rail-edge); }
  .steps { display: none; }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    .caption { width: min(var(--feed-side), 45%); max-width: calc(100% - var(--feed-side) - 2 * var(--feed-edge)); }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .caption { width: min(var(--feed-info), 46%); }
    .steps { display: grid; gap: var(--space-3); position: absolute; right: var(--feed-edge); top: 50%; transform: translateY(-50%); }
  }
</style>
