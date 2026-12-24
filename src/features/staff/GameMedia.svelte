<!-- A game's clips and pictures on its case, in To check and in Reports. A clip plays after a press, and what still waits
     for a check is blurred until one. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import ClipThumb from "../../lib/ui/ClipThumb.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import BlurredPicture from "./BlurredPicture.svelte";
  import type { Media } from "./views.ts";

  let { clips, pictures }: Media = $props();
  const words = getWords(), { staff: w, studio } = pickMakerWords(words.locale);
  let viewing = $state(-1);
</script>

{#if clips.length || pictures.length}
  <Tile title={words.gamePage.media}>
    {#each clips as clip, i (clip.src)}
      <small>{clip.label} · {i + 1}{clip.held ? " · " + w.pending : ""}</small>
      {#if viewing === i}
        <ClipPlayer wide={clip.src} poster={clip.poster} label={clip.label} framed contained fixedWide controls solidSound loop />
        <Button wide variant="quiet" onclick={() => viewing = -1}>{studio.stop}</Button>
      {:else}
        <ClipThumb label={clip.label} onclick={() => viewing = i}>
          {#snippet picture()}<img class:held={clip.held} src={clip.poster} alt="" />{/snippet}
        </ClipThumb>
      {/if}
    {/each}
    {#each pictures as picture, i (i)}
      {#if picture.held}<b>{w.pending}</b><BlurredPicture src={picture.src} title={studio.picture(i + 1)} />
      {:else}<img src={picture.src} alt={studio.picture(i + 1)} loading="lazy" />{/if}
    {/each}
  </Tile>
{/if}

<style>
  img { width: 100%; display: block; border-radius: var(--radius-field); }
  .held { filter: var(--play-blur); transform: scale(var(--clip-blur-scale)); }
</style>
