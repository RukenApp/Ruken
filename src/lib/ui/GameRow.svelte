<!-- A game in a list (components.md section 6): small clip, name, its state pill and one line. Studio's Your games,
     staff To check, What you own. The pill follows the Check machine (section 9), so a game's row always says where
     its check stands. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "./Icon.svelte";
  import StatePill from "./StatePill.svelte";
  import type { CheckState } from "../machines/check.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    name,
    line,
    now,
    picture,
    onclick,
  }: { name: string; line?: string; now?: CheckState; picture?: Snippet; onclick?: () => void } = $props();

  const kind = {
    draft: "notFinished",
    waiting: "waiting",
    sentBack: "sentBack",
    refused: "sentBack",
    appealAsked: "waiting",
    live: "live",
    held: "held",
    off: "retired",
  } as const;
</script>

<button type="button" class="game" data-state={now ?? "rest"} {onclick}>
  <span class="pic">{@render picture?.()}</span>
  <span class="words">
    <b>{name}</b>
    {#if now}<StatePill kind={kind[now]} word={words.check[now]} />{/if}
    {#if line}<span class="line">{line}</span>{/if}
  </span>
  <Icon name="next" size="small" />
</button>

<style>
  .game {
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
  .pic {
    flex: none;
    width: calc(var(--face) * 2);
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--radius-box);
    background: var(--felt-deep);
  }
  .pic :global(> *) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .words {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    min-width: 0;
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .line {
    flex-basis: 100%;
    color: var(--sage);
    font-weight: var(--weight-text);
    font-size: var(--text-sm);
  }
  .game > :global(.icon) {
    color: var(--sage);
  }
</style>
