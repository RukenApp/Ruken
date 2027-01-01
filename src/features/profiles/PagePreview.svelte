<!-- Linktree's editor: the page as others will see it, beside what is being changed and before it is saved. It is drawn
     small from the same colours as MakerPageScreen.svelte, and nothing in it can be pressed. -->
<script lang="ts">
  import Face from "../../lib/ui/Face.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import PageColours, { type PageLook } from "../../lib/ui/PageColours.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickProfileWords } from "../../lib/words/profiles/index.ts";
  import type { EditorPage, PreviewGame } from "./ports.ts";

  let {
    profile,
    look,
    game,
    crop,
  }: {
    profile: EditorPage;
    look: PageLook | null;
    /** The game at the top of the page. */
    game?: PreviewGame | null;
    /** The picture they are placing, where CropBox has it now. */
    crop?: { kind: "photo" | "banner"; src: string; size: number; x: number; y: number };
  } = $props();
  const words = getWords();
  const { pageEditor: w } = pickProfileWords(words.locale);
  /** "ruken.io/", which a phone leaves out to keep the address whole. */
  const site = w.address("").slice(0, -1);
  const placed = $derived(crop && `transform: translate(${crop.x}%, ${crop.y}%) scale(${crop.size})`);
  const banner = $derived(crop?.kind === "banner" ? crop.src : profile.banner);
  const top = $derived(profile.sections.includes("games") ? game : null);
</script>

<PageColours {look}>
  <div
    class="preview"
    role="img"
    aria-label={profile.studio ? w.studio.title : w.title}
    data-page-preview
    data-themed={!!look}
    class:placing={!!crop}
  >
    {#if banner}
      <div class="banner"><img src={banner} alt="" style={crop?.kind === "banner" ? placed : undefined} /></div>
    {/if}
    <div class="who">
      <span class="photo">
        {#if crop?.kind === "photo"}<img src={crop.src} alt="" style={placed} />
        {:else}<Face src={profile.photo ?? undefined} name="" />{/if}
      </span>
      <span class="names">
        <span class="name">{profile.name}</span>
        <span class="address"><span class="site">{site}</span>{"@" + profile.handle}</span>
      </span>
      {#if profile.oneLine}<span class="line">{profile.oneLine}</span>{/if}
      <span class="follow">{words.follow.follow}</span>
    </div>
    {#if top}
      <div class="game">
        {#if top.poster}<img src={top.poster} alt="" />{/if}
        <b>{top.name}</b>
        <span class="play"><Icon name="play" size="small" filled /></span>
      </div>
    {/if}
  </div>
</PageColours>

<style>
  .preview {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    padding: var(--space-3);
    border: var(--thin-line) solid var(--wash);
    border-radius: var(--radius-tile);
    background: var(--pg-bg);
    color: var(--pg-text);
    font: var(--weight-text) var(--text-sm) / var(--line-text) var(--font-text);
    overflow-wrap: anywhere;
  }
  /* A saved banner is three times as wide as it is tall, as in CropBox. */
  .banner {
    aspect-ratio: 3;
    overflow: hidden;
    border-radius: var(--radius-field);
  }
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .who {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    gap: var(--space-1);
    text-align: center;
  }
  .photo {
    position: relative;
    width: var(--target-big);
    height: var(--target-big);
    overflow: hidden;
    border: var(--line) solid var(--pg-text);
    border-radius: var(--radius-box);
    background: var(--pg-bg);
  }
  .photo :global(.face) {
    display: block;
    width: 100%;
    height: 100%;
  }
  .banner + .who .photo {
    margin-top: calc(var(--target-big) * -0.6 - var(--space-3));
  }
  .names {
    display: grid;
    min-width: 0;
  }
  .name {
    font: var(--pg-title-weight) var(--title-sm) / var(--line-tight) var(--pg-font);
  }
  .address {
    color: var(--pg-soft);
  }
  .follow {
    display: grid;
    place-items: center;
    width: 100%;
    margin-top: var(--space-2);
    padding: var(--space-2);
    border-radius: var(--radius-field);
    background: var(--pg-main);
    font-weight: var(--weight-strong);
  }
  [data-themed="true"] .follow {
    color: var(--pg-bg);
  }
  .game {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-2);
    border-radius: var(--radius-field);
    background: var(--pg-card);
  }
  .game img {
    flex: none;
    width: var(--face-small);
    height: var(--face-small);
    border-radius: var(--radius-box);
  }
  .game b {
    flex: 1;
    min-width: 0;
  }
  .play {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--face-small);
    height: var(--face-small);
    border-radius: var(--radius-box);
    background: var(--pg-main);
  }
  [data-themed="true"] .play {
    background: var(--pg-text);
    color: var(--pg-card);
  }

  /* A phone, either way up, needs the room for what is being picked. Each name keeps to one line, so the longest one makes it no
     taller than EditorForm.svelte leaves room for. */
  @media (orientation: portrait) and (max-width: 37.5rem), (max-height: 30rem) {
    .preview {
      gap: var(--space-2);
      padding: var(--space-2);
    }
    .preview:not(.placing) .banner {
      aspect-ratio: 5;
    }
    .who {
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      column-gap: var(--space-3);
      text-align: left;
    }
    .photo,
    .banner + .who .photo {
      width: var(--face);
      height: var(--face);
      margin-top: 0;
    }
    .name {
      font-size: var(--text-lg);
    }
    .line,
    .site {
      display: none;
    }
    .name,
    .address,
    .game b,
    .follow {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .follow {
      width: auto;
      margin-top: 0;
      padding: var(--space-2) var(--space-3);
    }
  }
</style>
