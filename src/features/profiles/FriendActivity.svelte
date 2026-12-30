<!-- Linktree game links, profile.html#player.friend -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Icon from "../../lib/ui/Icon.svelte";
  import type { PeopleWordsShape } from "../../lib/words/people/index.ts";
  import type { ActivityLine } from "./ports.ts";

  let { lines, copy }: { lines: ActivityLine[]; copy: PeopleWordsShape["activity"] } = $props();
</script>

<section aria-label={copy.title}>
  {#each lines as item (item.kind + item.slug)}
    <a href={resolve(item.kind === "earned" ? "/g/[slug]/achievements" : "/g/[slug]", { slug: item.slug })}>
      <span class="poster">
        {#if item.poster}<img src={item.poster} alt="" loading="lazy" />{/if}
      </span>
      <span class="words">
        <small class:playing={item.kind === "playing"}>{copy[item.kind]}</small>
        <b>{item.kind === "earned" ? copy.award(item.title, item.name) : item.name}</b>
      </span>
      <Icon name="next" size="small" />
    </a>
  {/each}
</section>

<style>
  section {
    width: min(100%, var(--reading-width));
    display: grid;
    gap: var(--space-2);
  }
  a {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2) var(--space-4) var(--space-2) var(--space-2);
    border-radius: var(--radius-small);
    background: var(--pg-card);
    color: var(--pg-text);
    text-decoration: none;
  }
  .poster {
    flex: none;
    width: var(--target-big);
    height: var(--face);
    overflow: hidden;
    border-radius: var(--radius-box);
    background: var(--pg-bg);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .words {
    min-width: 0;
    flex: 1;
    display: grid;
    gap: var(--space-1);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  small {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .playing::before {
    content: "";
    display: inline-block;
    width: var(--space-2);
    height: var(--space-2);
    background: var(--pg-accent);
    margin-right: var(--space-2);
    border-radius: var(--radius-round);
  }
</style>
