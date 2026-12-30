<!-- A profile's Spotify song on its banner (components.md section 7): the cover, the song and who sings it, and one
     round button: play, playing (pause), starting, or can't play here. -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import Spinner from "./Spinner.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    song,
    artist,
    cover,
    now = "rest",
    ontoggle,
  }: {
    song: string;
    artist: string;
    cover?: string;
    now?: "rest" | "starting" | "playing" | "cantPlay";
    ontoggle?: () => void;
  } = $props();
</script>

<div class="song rk-glass" data-state={now}>
  {#if cover}<img class="cover" src={cover} alt="" />{:else}<span class="cover none"></span>{/if}
  <span class="words">
    <b>{song}</b><span>{now === "cantPlay" ? words.song.cantPlay : `${artist} · ${words.song.from}`}</span>
  </span>
  <button
    type="button"
    class="go"
    aria-label={now === "playing" ? words.song.pause : now === "starting" ? words.song.starting : words.song.play}
    aria-disabled={now === "cantPlay" || now === "starting"}
    onclick={() => now !== "cantPlay" && now !== "starting" && ontoggle?.()}
  >
    {#if now === "starting"}<Spinner />{:else}<Icon name={now === "playing" ? "pause" : "play"} size="small" />{/if}
  </button>
</div>

<style>
  .song {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    max-width: 100%;
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-1);
    border-radius: var(--radius-field);
    color: var(--chalk);
  }
  .cover {
    flex: none;
    width: var(--face-small);
    height: var(--face-small);
    border-radius: var(--radius-box);
    object-fit: cover;
  }
  .none {
    background: linear-gradient(135deg, var(--coral), var(--done));
  }
  .words {
    display: grid;
    min-width: 0;
    font: var(--weight-strong) var(--text-sm) / 1.25 var(--font-text);
  }
  .words b,
  .words span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .words span {
    font-weight: var(--weight-text);
    font-size: var(--text-xs);
  }
  .go {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--target-small);
    height: var(--target-small);
    border: 0;
    border-radius: var(--radius-round);
    background: var(--wash);
    color: var(--chalk);
    cursor: pointer;
  }
  [data-state="cantPlay"] .go {
    opacity: 0.5;
    cursor: default;
  }
</style>
