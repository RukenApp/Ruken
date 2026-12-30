<!-- One message in a help thread (components.md section 6): who (you, a studio, Ruken's helper, a person at Ruken),
     the words, when. Yours sits paler with "You" at the right; anyone else's carries their face and name. Inbox,
     Studio help, staff chat, the apps. `badge` says the helper is an AI, and what comes with the words (a page it
     answered from, a second look) goes inside. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Face from "./Face.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    who,
    name,
    face,
    text,
    when,
    at,
    badge,
    from,
    children,
  }: {
    who: "you" | "studio" | "helper" | "staff";
    name?: string;
    face?: string;
    text?: string;
    when: string;
    at?: string;
    badge?: string;
    from?: string;
    children?: Snippet;
  } = $props();
</script>

{#snippet time()}{#if at}<time datetime={at}>{when}</time>{:else}{when}{/if}{/snippet}

<article class="bubble {who}" data-state={who} data-from={from}>
  <header>
    {#if who === "you"}
      <span class="when">{words.chat.you} · {@render time()}</span>
    {:else}
      {#if who === "helper"}<span class="mark" aria-hidden="true">{name?.slice(0, 1)}</span>{:else}<Face
          src={face}
          name={name ?? ""}
          size="small"
        />{/if}
      <b>
        {name}{#if badge}<span class="badge">{badge}</span>{/if}
      </b><span class="when">{@render time()}</span>
    {/if}
  </header>
  {#if text !== undefined}<p>{text}</p>{/if}
  {@render children?.()}
</article>

<style>
  .bubble {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    color: var(--chalk);
  }
  .you {
    background: var(--wash);
  }
  .mark {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--face-small);
    height: var(--face-small);
    border-radius: var(--radius-chip);
    background: var(--felt);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-display);
  }
  .badge {
    margin-left: var(--space-2);
    padding: 0 var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--wash);
    font-size: var(--text-xs);
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
  }
  b {
    flex: 1;
    min-width: 0;
    font: var(--weight-strong) var(--text-md) / 1.2 var(--font-text);
  }
  .when {
    margin-left: auto;
    color: var(--sage);
    font: var(--weight-text) var(--text-sm) / 1.2 var(--font-text);
    white-space: nowrap;
  }
  p {
    margin: 0;
    white-space: pre-wrap;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    overflow-wrap: anywhere;
  }
</style>
