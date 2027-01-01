<!-- Instagram Reels controls, kept in place while the clip changes. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Pending } from "./clip-actions.svelte.ts";
  import type { FeedClip } from "./service.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { shortCount } from "../../lib/words/short.ts";
  import ActionRail from "../../lib/ui/ActionRail.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import type { TabWords } from "./FeedEnd.svelte";
  import ClipInfo from "./ClipInfo.svelte";

  let {
    item,
    failed,
    volume,
    press,
    move,
    tabWords,
    removing,
    info: Info = ClipInfo,
  }: {
    info?: import("svelte").Component<{
      item: FeedClip & { pending?: Pending };
      press: (kind: string) => void;
      failed: boolean;
    }>;
    tabWords?: TabWords;
    removing?: boolean;
    item?: FeedClip & { pending?: Pending };
    failed: boolean;
    volume: Snippet;
    press: (kind: string) => void;
    move: (by: number) => void;
  } = $props();
  const words = getWords();
  const w = words.feed;
  const short = shortCount(words.locale);
  /** A nought only says that nobody has yet, so it stays unsaid. */
  const count = (number: number) => (number ? short(number) : "");
</script>

{#if item}
  {#if item.senders && !failed}
    <div
      data-senders
      role="img"
      aria-label={tabWords?.sentBy + " " + new Intl.ListFormat(words.locale).format(item.senders.map(s => s.name))}
    >
      {#each item.senders as sender (sender)}
        <Face name={sender.name} src={sender.photo ?? undefined} />
      {/each}
      <span><Icon name="share" size="small" /></span>
    </div>
  {/if}
  <div class="caption"><Info {item} {press} {failed} /></div>
  {#if !failed}
    <div class="actions">
      <ActionRail
        remove={tabWords?.removeLabel && tabWords.remove
          ? {
              label: tabWords.removeLabel,
              text: tabWords.remove,
              busy: !!removing,
              onclick: () => press("remove"),
            }
          : undefined}
        pending={item.pending}
        on={{ like: item.marks.liked, save: item.marks.saved, repost: item.marks.reposted }}
        counts={{
          like: count(item.marks.likes),
          save: count(item.marks.saves),
          repost: count(item.marks.reposts),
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
  [data-senders] {
    position: absolute;
    top: 24%;
    left: 22%;
    display: flex;
    pointer-events: none;
  }
  [data-senders] :global(.face) {
    width: var(--sender-size, var(--face));
    height: var(--sender-size, var(--face));
    box-shadow: 0 0 0 var(--ring-width) var(--chalk);
  }
  [data-senders] :global(.face + .face) {
    margin-left: calc(-1 * var(--space-2));
  }
  [data-senders] span {
    box-shadow: 0 0 0 var(--line) var(--chalk);
    position: absolute;
    right: calc(-1 * var(--space-2));
    bottom: calc(-1 * var(--space-1));
    display: grid;
    place-items: center;
    background: var(--done);
    color: var(--chalk);
    border-radius: var(--radius-round);
    padding: var(--space-1);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    [data-senders] {
      top: 22%;
      left: 26%;
      --sender-size: var(--face-small);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    [data-senders] {
      top: 30%;
      left: 24%;
      --sender-size: var(--space-7);
    }
  }
  :global([data-feed]:has(.toast)) [data-senders] {
    top: max(24%, calc(var(--toast-top) + var(--target-big) + var(--space-3)));
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    :global([data-feed]:has(.toast)) [data-senders] {
      top: 30%;
      left: var(--feed-edge);
    }
  }
  .caption {
    position: absolute;
    bottom: var(--feed-bottom);
    left: var(--feed-edge);
    right: var(--feed-clear);
    max-width: var(--feed-info);
  }
  .actions {
    position: absolute;
    bottom: var(--feed-rail-bottom);
    right: var(--feed-rail-edge);
  }
  .caption,
  .actions,
  .steps {
    pointer-events: auto;
  }
  .steps {
    display: none;
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .caption {
      width: min(var(--feed-side), 45%);
      max-width: calc(100% - var(--feed-side) - 2 * var(--feed-edge));
    }
  }
  @media (max-height: 31.25rem) and (orientation: landscape) and (max-width: 26rem) {
    .caption {
      width: auto;
      max-width: none;
      right: var(--feed-edge);
      bottom: calc(var(--feed-bottom) + var(--target-small) + var(--space-7));
    }
    .caption :global(.play) {
      display: none;
    }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .caption {
      /* It starts beside the menu, as every page does, and ends clear of the buttons. */
      left: var(--rail-clear);
      width: min(var(--feed-info), calc(46% + var(--feed-edge) - var(--rail-clear)));
    }
    .steps {
      display: grid;
      gap: var(--space-3);
      position: absolute;
      right: var(--feed-edge);
      top: 50%;
      transform: translateY(-50%);
    }
  }
</style>
