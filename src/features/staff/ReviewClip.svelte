<!-- Instagram Reels player for staff. No video or sound before a press. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorDeskWords } from "../../lib/words/creatordesk/index.ts";

  let {
    video,
    caption,
    title,
    poster,
    active = true,
    clear = $bindable(false),
  }: {
    video: string;
    caption: string | null;
    title: string;
    poster?: string;
    active?: boolean;
    clear?: boolean;
  } = $props();
  const { report: w } = pickCreatorDeskWords(getWords().locale);
</script>

<div class="media" data-state={clear ? "playing" : "blurred"}>
  {#if clear}
    <ClipPlayer {active} contained controls fixedWide solidSound wide={video} label={title} />
  {:else}<img src={poster ?? video.replace(/\d+\.mp4$/, "poster.jpg")} alt="" />{/if}
</div>
{#if clear}<p>{caption ?? ""}</p>{:else}<p>{w.blurred}</p>{/if}
<Button wide variant={clear ? "quiet" : "main"} onclick={() => (clear = !clear)}>{clear ? w.hide : w.show.clip}</Button>

<style>
  .media {
    position: relative;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    border-radius: var(--radius-card);
  }
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: var(--play-blur);
    transform: scale(var(--clip-blur-scale));
  }
</style>
