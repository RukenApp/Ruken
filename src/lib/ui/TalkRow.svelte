<!-- A talk in a game's list (components.md section 6): its name, who started it, how many replies, and whether it is
     pinned or closed. Game page, Studio. -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    title,
    who,
    when,
    closedLabel = words.talk.closed,
    replies,
    maker = false,
    pinned = false,
    closed = false,
    onclick,
  }: {
    title: string;
    who: string;
    when?: string;
    closedLabel?: string;
    replies: number;
    maker?: boolean;
    pinned?: boolean;
    closed?: boolean;
    onclick?: () => void;
  } = $props();
</script>

<button type="button" class="talk" data-state={closed ? "closed" : pinned ? "pinned" : "rest"} {onclick}>
  <span class="words">
    <b>
      {#if pinned}<span class="tag">{words.talk.pinned}</span>{/if}{#if closed}<span class="tag">
          {closedLabel}
        </span>{/if}{title}
    </b>
    <span class="line">
      {who}{#if maker}<span class="maker">{words.talk.maker}</span>{/if}{#if when}{" · " + when}{/if}{" · " +
        words.talk.replies(replies)}
    </span>
  </span>
  <Icon name="next" size="small" />
</button>

<style>
  .talk {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--target-big);
    padding: var(--space-3) var(--space-2);
    border: 0;
    border-top: var(--thin-line) solid var(--wash);
    border-radius: var(--radius-field);
    background: none;
    color: var(--chalk);
    text-align: left;
    cursor: pointer;
  }
  .words {
    display: grid;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
  }
  b {
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    overflow-wrap: anywhere;
  }
  .tag {
    display: inline-block;
    margin-right: var(--space-2);
    padding: var(--space-1) var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--felt);
    color: var(--pay-light);
    font-size: var(--text-xs);
    vertical-align: middle;
  }
  .line {
    overflow-wrap: anywhere;
    color: var(--sage);
    font: var(--weight-text) var(--text-sm) / 1.3 var(--font-text);
  }
  .maker {
    margin-left: var(--space-2);
    padding: 0 var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--pay);
    color: var(--chalk);
    font-size: var(--text-xs);
  }
  .talk > :global(.icon) {
    color: var(--sage);
  }
</style>
