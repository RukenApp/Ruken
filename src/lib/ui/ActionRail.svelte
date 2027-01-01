<!-- Like, Save, Repost, Share and More with their counts, down the right of a clip (components.md section 4). Each
     is on or off; a tap that didn't save goes back. Reference: Reels. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons.ts";
  import { getWords } from "./words.ts";
  import { hides } from "./hides.ts";

  const words = getWords();

  type Action = "like" | "save" | "repost" | "share" | "more";
  let {
    remove,
    on = {},
    pending = {},
    counts = {},
    failed,
    sound,
    onaction,
  }: {
    remove?: { label: string; text: string; busy: boolean; onclick: () => void };
    sound?: Snippet;
    pending?: Partial<Record<Action, "queued" | "sending" | "failed">>;
    on?: Partial<Record<Action, boolean>>;
    /** An empty one keeps its room and says nothing. */
    counts?: Partial<Record<Action, string>>;
    failed?: Action;
    onaction?: (action: Action) => void;
  } = $props();

  /** More only reports a game while nothing in it changes the feed, so it is one button of its own. */
  const tunes = $derived(!!sound && !hides("taste"));
  const all: { action: Action; icon: IconName }[] = [
    { action: "like", icon: "heart" },
    { action: "save", icon: "save" },
    { action: "repost", icon: "repost" },
    { action: "share", icon: "share" },
    { action: "more", icon: "more" },
  ];
  const items = $derived(all.filter(({ action }) => action !== "repost" || !hides("reposts")));
</script>

<div class="rail over-clip" data-state={failed ? `failed-${failed}` : "rest"}>
  {#if remove}
    <button
      type="button"
      class="item extra"
      data-action="remove"
      aria-label={remove.label}
      aria-busy={remove.busy}
      aria-disabled={remove.busy}
      onclick={remove.onclick}
    >
      <span class="round rk-glass"><Icon name="close" /></span><span class="count">{remove.text}</span>
    </button>
  {/if}
  {#each items as item (item.action)}
    {@const label = words.rail[item.action]}
    {@const count = counts[item.action]}
    {@const named = !!sound && !tunes && item.action === "more"}
    <button
      type="button"
      class="item"
      class:more={tunes && item.action === "more"}
      class:on={on[item.action]}
      data-action={item.action}
      data-state={pending[item.action] ?? (on[item.action] ? "on" : "off")}
      aria-busy={pending[item.action] === "queued" || pending[item.action] === "sending"}
      class:failed={failed === item.action || pending[item.action] === "failed"}
      aria-pressed={item.action === "share" || item.action === "more" ? undefined : (on[item.action] ?? false)}
      aria-label={count && count !== label ? label + " " + count : label}
      onclick={() => onaction?.(item.action)}
    >
      <span class="round rk-glass"><Icon name={item.icon} filled={on[item.action] ?? false} /></span>
      {#if count !== undefined || named}<span class="count" class:named class:none={!count && !named}>
          {count || (named ? label : "0")}
        </span>{/if}
    </button>
  {/each}
  {#if tunes}
    <button
      class="item extra"
      type="button"
      aria-label={words.feed.settings + " · " + words.feed.taste}
      onclick={() => onaction?.("more")}
    >
      <span class="round rk-glass"><Icon name="taste" /></span><span class="count">{words.feed.settings}</span>
    </button>
  {/if}
  {#if sound}
    <span class="item extra">{@render sound()}<span class="count">{words.feed.sound}</span></span>
  {/if}
</div>

<style>
  @media (orientation: landscape) and (31.25rem < height <= 35rem) {
    .rail:has([data-action="remove"]) {
      --feed-round: var(--feed-round-compact);
      --feed-rail-gap: var(--thin-line);
    }
  }
  .rail {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    align-items: center;
  }
  .item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-1);
    padding: 0;
    border: 0;
    background: none;
    color: var(--chalk);
    cursor: pointer;
  }
  .round {
    display: grid;
    place-items: center;
    width: var(--target);
    height: var(--target);
    border-radius: var(--radius-round);
  }
  .on[data-action="like"] .round {
    color: var(--pip);
  }
  .on[data-action="repost"] {
    color: var(--pay-light);
  }
  .item[aria-busy="true"] .round {
    opacity: 0.65;
  }
  .count {
    background: var(--count-fill);
    padding: var(--thin-line) var(--space-1);
    border-radius: var(--radius-small);
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
    text-shadow: var(--glass-ink);
  }
  /* A longer word reaches past its button on both sides, so the rail stays as wide as its buttons. */
  .count:not(:lang(en)) {
    margin-inline: calc(-1 * var(--space-3));
  }
  /* Its room is kept, so the first like moves nothing. */
  .none {
    visibility: hidden;
  }
  .failed .round {
    box-shadow: inset 0 0 0 var(--line) var(--coral);
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape),
    (min-width: 68.75rem) and (min-height: 37.5rem) {
    .rail {
      flex-direction: row;
      align-items: flex-end;
    }
    /* Level with the others, which have a count under them. */
    [data-action="more"] {
      align-self: flex-start;
    }
    .count:not(:lang(en)) {
      margin-inline: 0;
    }
  }
  .more {
    display: none;
  }
  .rail:has(.extra) {
    gap: var(--feed-rail-gap);
  }
  .rail:has(.extra) :global(.round) {
    width: var(--feed-round);
    height: var(--feed-round);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .more {
      display: flex;
    }
    .extra,
    .named {
      display: none;
    }
  }
  @media (max-height: 45rem) {
    .count {
      font-size: var(--text-xs);
    }
  }
  @media (max-height: 38rem) {
    .item {
      gap: var(--thin-line);
    }
  }
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .item {
      gap: var(--space-1);
    }
    .count {
      font-size: var(--text-sm);
    }
  }
</style>
