<!-- A game's clips and pictures on its case, in To check and in Reports, and after them the pictures in its store. A clip plays after
     a press, and what still waits for a check is blurred until one. A case that opens with the first one asks for that and the rest apart. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import ClipPlayer from "../../lib/ui/ClipPlayer.svelte";
  import ClipThumb from "../../lib/ui/ClipThumb.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import BlurredPicture from "./BlurredPicture.svelte";
  import LockFile from "./LockFile.svelte";
  import type { MayLock } from "./rooms/child-safety.browser.ts";
  import type { LockAsk, Media } from "./views.ts";

  let {
    clips,
    pictures,
    part = "all",
    viewing = $bindable(-1),
    ...lock
  }: Media & {
    /** The clip that plays, so that the two parts of one case never play two. */ viewing?: number;
    part?: "all" | "first" | "rest";
    lock: MayLock;
    locks: boolean;
    room: "games" | "reports";
    onlock: (ask: LockAsk) => void;
  } = $props();
  const words = getWords(),
    { staff: w, studio } = pickMakerWords(words.locale);
  const { harm } = pickStaffWords(words.locale).held,
    { store } = pickSellingWords(words.locale);
  /** Each keeps the number it has among them all. */
  const all = $derived([...clips.map((clip, i) => ({ clip, i })), ...pictures.map((picture, i) => ({ picture, i }))]);
  const items = $derived(part === "first" ? all.slice(0, 1) : part === "rest" ? all.slice(1) : all);
</script>

{#snippet shown()}
  {#each items as item (("clip" in item ? "clip" : "picture") + item.i)}
    {#if "clip" in item}
      {@const { clip, i } = item}
      <LockFile file={clip.key} about={`${clip.label} · ${i + 1}`} ai={clip.ai} {...lock}>
        <small>{clip.label} · {i + 1}{clip.held ? " · " + w.pending : ""}</small>
        {#if viewing === i}
          <ClipPlayer
            wide={clip.src}
            poster={clip.poster}
            label={clip.label}
            framed
            contained
            fixedWide
            controls
            solidSound
            loop
          />
          <Button wide variant="quiet" onclick={() => (viewing = -1)}>{studio.stop}</Button>
        {:else}
          <ClipThumb label={clip.label} onclick={() => (viewing = i)}>
            {#snippet picture()}<img class:held={clip.held} src={clip.poster} alt="" />{/snippet}
          </ClipThumb>
        {/if}
      </LockFile>
    {:else}
      {@const { picture, i } = item}
      {@const title = picture.extra === undefined ? studio.picture(i + 1) : store.title + " · " + picture.extra}
      <LockFile file={picture.key} about={title} ai={picture.ai} {...lock}>
        {#if picture.extra !== undefined}<small>{title}</small>{/if}
        {#if picture.held}<b>{w.pending}</b><BlurredPicture src={picture.src} {title} />
        {:else}<img src={picture.src} alt={title} loading={part === "first" ? "eager" : "lazy"} />{/if}
      </LockFile>
    {/if}
  {/each}
  {#if part !== "rest" && lock.lock && !lock.locks}<p>{lock.lock === "owner" ? harm.fileOwner : harm.file}</p>{/if}
{/snippet}

{#if items.length}
  {#if part === "first"}<div class="first" data-first>{@render shown()}</div>{:else}<Tile title={words.gamePage.media}>
      {@render shown()}
    </Tile>{/if}
{/if}

<style>
  .first {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
  img {
    width: 100%;
    display: block;
    border-radius: var(--radius-field);
  }
  p {
    margin: 0;
    color: var(--coral-light);
    font-weight: var(--weight-strong);
    line-height: var(--line-tight);
  }
  .held {
    filter: var(--play-blur);
    transform: scale(var(--clip-blur-scale));
  }
</style>
