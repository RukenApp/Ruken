<!-- A whole page in place of one that cannot show (components.md section 6): a big quiet mark, a title, one line, one
     button. A game that has gone or was never there, a profile that is gone. A page that had a picture may show it
     greyed above. It sits inside the page's own main area (the app's frame holds the one <main>), so it is a section. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "./Button.svelte";
  import Icon from "./Icon.svelte";
  import type { IconName } from "./icons.ts";

  let {
    icon,
    title,
    line,
    action,
    actionIcon,
    onaction,
    more,
    picture,
  }: {
    icon: IconName;
    title: string;
    line: string;
    action: string;
    actionIcon?: IconName;
    onaction?: () => void;
    /** A second, quieter way on. */
    more?: { label: string; onclick: () => void };
    picture?: Snippet;
  } = $props();
</script>

<section class="page" data-state="message">
  {#if picture}<span class="pic">{@render picture()}</span>{:else}<span class="mark">
      <Icon name={icon} size="big" />
    </span>{/if}
  <h1>{title}</h1>
  <p>{line}</p>
  <Button onclick={onaction} data-pad-first="">
    {#if actionIcon}<Icon name={actionIcon} />{/if}{action}
  </Button>
  {#if more}<Button variant="quiet" onclick={more.onclick}>{more.label}</Button>{/if}
</section>

<style>
  .page {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: var(--space-4);
    min-height: 100vh;
    padding: var(--space-5);
    text-align: center;
    color: var(--chalk);
    background: var(--pg-bg);
  }
  .mark {
    display: grid;
    place-items: center;
    width: calc(var(--done-mark) * 1.15);
    height: calc(var(--done-mark) * 1.15);
    border-radius: var(--radius-round);
    background: var(--pg-card);
    color: var(--pg-accent);
  }
  .pic {
    position: relative;
    display: block;
    width: min(22rem, 80vw);
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--radius-field);
    filter: grayscale(0.8) brightness(0.7);
  }
  .pic :global(> *) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  h1 {
    max-width: 35rem;
    margin: 0;
    font: var(--weight-text) var(--title-lg) / var(--line-tight) var(--pg-font);
  }
  p {
    max-width: 29rem;
    margin: 0;
    color: var(--pg-soft);
    font: var(--weight-text) var(--text-lg) / var(--line-text) var(--font-text);
  }
  @media (max-width: 30rem) {
    h1 {
      font-size: var(--title-md);
    }
  }
</style>
