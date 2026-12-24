<!-- A game's clips and pictures on its case, in To check and in Reports. A clip plays after a press, and what still waits
     for a check is blurred until one. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import ClipThumb from "../../lib/ui/ClipThumb.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import BlurredPicture from "./BlurredPicture.svelte";
  import LockFile from "./LockFile.svelte";
  import { locksHere } from "./locks.ts";
  import type { MayLock } from "./rooms/child-safety.browser.ts";
  import type { LockAsk, Media } from "./views.ts";

  let { clips, pictures, ...lock }: Media & { lock: MayLock; room: "games" | "reports"; onlock: (ask: LockAsk) => void } = $props();
  const words = getWords(), { staff: w, studio } = pickMakerWords(words.locale);
  const { harm } = pickStaffWords(words.locale).held, locks = locksHere();
  let viewing = $state(-1);
</script>

{#if clips.length || pictures.length}
  <Tile title={words.gamePage.media}>
    {#each clips as clip, i (clip.src)}
      <LockFile file={clip.key} about={`${clip.label} · ${i + 1}`} ai={clip.ai} {...lock}>
        <small>{clip.label} · {i + 1}{clip.held ? " · " + w.pending : ""}</small>
        {#if viewing === i}
          <ClipPlayer wide={clip.src} poster={clip.poster} label={clip.label} framed contained fixedWide controls solidSound loop />
          <Button wide variant="quiet" onclick={() => viewing = -1}>{studio.stop}</Button>
        {:else}
          <ClipThumb label={clip.label} onclick={() => viewing = i}>
            {#snippet picture()}<img class:held={clip.held} src={clip.poster} alt="" />{/snippet}
          </ClipThumb>
        {/if}
      </LockFile>
    {/each}
    {#each pictures as picture, i (i)}
      <LockFile file={picture.key} about={studio.picture(i + 1)} ai={picture.ai} {...lock}>
        {#if picture.held}<b>{w.pending}</b><BlurredPicture src={picture.src} title={studio.picture(i + 1)} />
        {:else}<img src={picture.src} alt={studio.picture(i + 1)} loading="lazy" />{/if}
      </LockFile>
    {/each}
    {#if lock.lock && !locks.open}<p>{locks.owner ? harm.fileOwner : harm.file}</p>{/if}
  </Tile>
{/if}

<style>
  img { width: 100%; display: block; border-radius: var(--radius-field); }
  p { margin: 0; color: var(--coral-light); font-weight: var(--weight-strong); line-height: var(--line-tight); }
  .held { filter: var(--play-blur); transform: scale(var(--clip-blur-scale)); }
</style>
