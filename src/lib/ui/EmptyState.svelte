<!-- What a list shows with nothing in it (components.md section 6): a big quiet picture, a title, one line, one
     button. "Nothing here yet". -->
<script lang="ts">
  import Button from "./Button.svelte";
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons.ts";

  let {
    icon,
    title,
    line,
    action,
    onaction,
    page = false,
  }: {
    icon: IconName;
    title: string;
    line?: string;
    action?: string;
    onaction?: () => void;
    /** It is the whole page: the title is the page's own heading and the button its main one. */
    page?: boolean;
  } = $props();
</script>

<div class="empty" data-state="empty">
  <span class="mark"><Icon name={icon} size="big" /></span>
  {#if page}<h1>{title}</h1>{:else}<h3>{title}</h3>{/if}
  {#if line}<p>{line}</p>{/if}
  {#if action}<Button variant={page ? "main" : "quiet"} onclick={onaction}>{action}</Button>{/if}
</div>

<style>
  .empty {
    display: grid;
    justify-items: center;
    gap: var(--space-3);
    padding: var(--space-6) var(--space-4);
    text-align: center;
    color: var(--chalk);
  }
  .mark {
    display: grid;
    place-items: center;
    width: var(--done-mark);
    height: var(--done-mark);
    border-radius: var(--radius-round);
    background: var(--felt);
    color: var(--sage);
  }
  h1,
  h3 {
    margin: 0;
    font: var(--weight-text) var(--title-sm) / var(--line-tight) var(--pg-font);
  }
  p {
    max-width: 28rem;
    margin: 0;
    color: var(--sage);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    text-wrap: balance;
  }
</style>
