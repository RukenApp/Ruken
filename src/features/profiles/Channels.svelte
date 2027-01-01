<!-- Linktree, profile.html .strms and the Streams tab. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import type { ProfileChannel } from "./ports.ts";

  let {
    channels,
    languages,
    summary = false,
    own = false,
  }: {
    channels: ProfileChannel[];
    languages?: readonly string[];
    summary?: boolean;
    own?: boolean;
  } = $props();
  const first = $derived(channels[0]?.live);
  const words = getWords();
  const w = $derived(pickCreatorsWords(languages ?? words.locale));
</script>

<div class="channels" class:summary data-state={first ? "live" : "linked"}>
  {#each channels as channel (channel.place)}
    {@const place = w.places[channel.place]}
    {#if summary}
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- The stream provider supplies the complete channel URL. -->
      <a href={channel.href} target="_blank" rel="external noopener noreferrer" data-channel="linked">
        <b>{place}</b>{channel.name}
      </a>
    {:else if channel.live}
      <div data-channel="on-air">
        <Row
          title={place + " · " + channel.name}
          line={w.feed.liveNow + " · " + w.profile.playing(channel.live.game)}
          href={resolve("/c/[post=id]", { post: channel.live.post })}
        />
      </div>
    {:else}
      <Row title={place + " · " + channel.name} line={w.profile.opens(place)} href={channel.href} external />
    {/if}
  {/each}
  {#if summary && first}
    <a class="live" data-stream="live" href={resolve("/c/[post=id]", { post: first.post })}>
      {w.feed.liveNow} · {w.profile.playing(first.game)}
    </a>
  {:else if !summary && own}
    <Row title={w.profile.own.change} line={w.profile.own.line} href={resolve("/studio/creator/streams")} />
  {/if}
</div>

<style>
  .channels {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
  .summary {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
  }
  a,
  .channels :global(.row) {
    margin: 0;
    background: var(--pg-card);
    color: var(--pg-text);
    overflow-wrap: anywhere;
  }
  .channels :global(.row .line) {
    color: var(--pg-text);
  }
  a {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: var(--target);
    padding: var(--space-2) var(--space-4);
    gap: var(--space-2);
    font-weight: var(--weight-strong);
    border-radius: var(--radius-button);
    text-decoration: none;
  }
  b {
    background: var(--pg-bg);
    border-radius: var(--radius-chip);
    padding: var(--space-1) var(--space-2);
    font-size: var(--text-sm);
  }
  .live {
    flex-basis: 100%;
    color: var(--pg-bg);
    background: var(--pg-text);
  }
  /* On a computer the details are a card, so what sits in it takes the page's colour, and starts at the left. */
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .summary {
      justify-content: start;
    }
    .summary a:not(.live) {
      background: var(--pg-bg);
    }
    .summary b {
      background: var(--pg-card);
    }
  }
</style>
