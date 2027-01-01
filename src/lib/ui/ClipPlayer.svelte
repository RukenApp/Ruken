<!-- One clip, edge to edge or in a frame (components.md section 7): an upright file and a wide file, picked by how the
     screen is held; muted until one tap on Sound (owner card, 2026-12-04 22:10 UTC). The Player machine (section 9)
     follows the video: loading, ready, playing, paused, ended (Watch again), stalled, failed (Try again). A page or the
     catalogue may hold it at one state with `now`. Reference: Reels (edge to edge, sound off until asked). -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "./Button.svelte";
  import IconButton from "./IconButton.svelte";
  import Spinner from "./Spinner.svelte";
  import { playClip, player, watchPlayer, type PlayerState } from "../machines/player.ts";
  import { getWords } from "./words.ts";

  const words = getWords();

  type PlayerEvent = keyof (typeof player.table)[PlayerState];
  let {
    tall,
    wide,
    poster,
    label,
    framed = false,
    contained = false,
    fixedWide = false,
    controls = false,
    active = true,
    loop = false,
    preload = "metadata",
    sound = true,
    solidSound = false,
    onclip,
    tapToPause = true,
    failed,
    muted = $bindable(true),
    now,
    still,
    onstate,
    video = $bindable(),
  }: {
    tall?: string;
    wide?: string;
    poster?: string;
    label: string;
    framed?: boolean;
    contained?: boolean;
    fixedWide?: boolean;
    /** Pause and Play beside Sound, for the MediaViewer. */
    controls?: boolean;
    active?: boolean;
    loop?: boolean;
    preload?: "none" | "metadata" | "auto";
    sound?: boolean;
    solidSound?: boolean;
    onclip?: (event: MouseEvent) => void;
    tapToPause?: boolean;
    failed?: Snippet;
    muted?: boolean;
    /** Holds the player at one state (the catalogue, or a page that knows better than the video). */
    now?: PlayerState;
    /** What shows before the first frame, or in place of a clip that has no file yet. */
    still?: Snippet;
    onstate?: (state: PlayerState) => void;
    /** The video itself, for a page that draws how far along it is (ClipLine). */
    video?: HTMLVideoElement;
  } = $props();

  const machine = player.create();
  let live = $state<PlayerState>(machine.state);
  machine.subscribe(next => {
    live = next;
    onstate?.(next);
  });
  const shown = $derived(now ?? live);
  let upright = $state(false);

  $effect(() => {
    if (fixedWide) {
      upright = false;
      return;
    }
    const query = matchMedia("(orientation: portrait)");
    upright = query.matches;
    const turn = () => (upright = query.matches);
    query.addEventListener("change", turn);
    return () => query.removeEventListener("change", turn);
  });

  const src = $derived(upright ? (tall ?? wide) : (wide ?? tall));
  const go = (event: PlayerEvent) => {
    if (machine.can(event)) machine.send(event);
  };

  $effect(() => {
    // Only once it's the one to play: an iPhone doesn't say that a clip is ready before then, however long it waits.
    if (!now && src && active) return watchPlayer(machine);
  });

  let attempt = 0;
  function play(clip: HTMLVideoElement) {
    const id = ++attempt;
    const current = () => id === attempt && active && machine.state !== "failed";
    void playClip(clip, current, () => (muted = true)).catch(() => {
      if (current()) go("stall");
    });
  }

  $effect(() => {
    if (!video || now || !src) return;
    if (active) play(video);
    else {
      video.pause();
      if (video.currentTime > 0) video.currentTime = 0;
      if (video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) go("reset");
    }
    return () => {
      attempt++;
    };
  });

  $effect(() => {
    if (!now && live === "failed") video?.pause();
  });

  function again(): void {
    if (!video || !active) return;
    video.currentTime = 0;
    play(video);
  }

  function retry(): void {
    go("retry");
    video?.load();
    if (active && video) play(video);
  }

  function toggle(): void {
    if (!video || now || !active || live === "failed") return;
    if (video.paused) play(video);
    else {
      attempt++;
      video.pause();
    }
  }
</script>

<div class="clip" class:framed class:upright class:contained data-state={shown} data-muted={muted ? "yes" : "no"}>
  {#if contained && poster}<img class="backdrop" src={poster} alt="" />{/if}
  {#if still}<span class="still">{@render still()}</span>{/if}
  {#if src}
    <video
      bind:this={video}
      {src}
      {poster}
      aria-label={label}
      {loop}
      {muted}
      playsinline
      {preload}
      onclick={onclip ?? (tapToPause ? toggle : undefined)}
      oncanplay={() => {
        if (live === "loading") go("canplay");
        else if (!active) go("reset");
      }}
      onplaying={() => {
        if (!active || live === "failed") video?.pause();
        else go(live === "ended" ? "again" : "play");
      }}
      onpause={() => active && !video?.ended && go("pause")}
      onended={() => !loop && go("end")}
      onwaiting={() => active && live !== "loading" && go("stall")}
      onerror={() => {
        go("stall");
        go("fail");
      }}
    ></video>
  {/if}
  {#if shown === "stalled" || (shown === "loading" && !still)}
    <span
      class="middle round"
      class:rk-glass={!solidSound}
      class:solid={solidSound}
      role="status"
      aria-label={words.common.loading}
    >
      <Spinner />
    </span>
  {:else if shown === "paused"}
    <span class="middle">
      <IconButton overClip={!solidSound} icon="play" label={words.viewer.play} onclick={toggle} />
    </span>
  {:else if shown === "ended"}
    <span class="middle"><Button overClip={!solidSound} onclick={again}>{words.clip.again}</Button></span>
  {:else if shown === "failed"}
    {#if failed}{@render failed()}{:else}
      <span class="middle failed" class:rk-glass={!solidSound} class:solid={solidSound}>
        <span>{words.clip.didntPlay}</span><Button overClip={!solidSound} onclick={retry}>
          {words.common.tryAgain}
        </Button>
      </span>
    {/if}
  {/if}
  <span class="sound">
    <!-- It stays while the clip waits for more to arrive, so the focus on it isn't lost each time. -->
    {#if controls && (shown === "playing" || shown === "paused" || shown === "stalled")}
      <IconButton
        overClip={!solidSound}
        icon={shown === "paused" ? "play" : "pause"}
        label={shown === "paused" ? words.viewer.play : words.viewer.pause}
        onclick={toggle}
      />
    {/if}
    {#if sound && !(solidSound && shown === "failed")}<IconButton
        overClip={!solidSound}
        icon={muted ? "muted" : "sound"}
        label={muted ? words.sound.turnOn : words.sound.turnOff}
        on={!muted}
        onclick={() => (muted = !muted)}
      />{/if}
  </span>
</div>

<style>
  .clip {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: calc(var(--target-big) * 3);
    overflow: hidden;
    background: var(--felt-deep);
    color: var(--chalk);
  }
  .framed {
    height: auto;
    aspect-ratio: 16 / 9;
    min-height: 0;
    border-radius: var(--radius-field);
  }
  .framed.upright {
    aspect-ratio: 9 / 16;
    max-height: 80vh;
  }
  .backdrop,
  .still,
  .clip > :global(canvas),
  video {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    /* Two taps like a clip, so they don't zoom. Two fingers still do. */
    touch-action: manipulation;
  }
  /* The clip's last frame, while its page goes or comes back (held-clips.ts). A press is still the clip's. */
  .clip > :global(canvas) {
    pointer-events: none;
  }
  /* The picture is what a clip shows while it's fetched again, so a spinner over it waits a little. */
  .clip:has(> :global(canvas)) > .round {
    animation: held-still var(--held-still) step-end;
  }
  @keyframes held-still {
    from,
    to {
      visibility: hidden;
    }
  }
  .contained > :global(canvas),
  .contained video {
    object-fit: contain;
  }
  .backdrop,
  .clip[data-state="failed"] :is(video, .still) {
    filter: var(--clip-dim);
    transform: scale(var(--clip-blur-scale));
  }
  .still :global(> *) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .middle {
    position: absolute;
    top: var(--clip-middle, 50%);
    left: 50%;
    transform: translate(-50%, -50%);
    display: grid;
    place-items: center;
  }
  .solid {
    background: var(--felt-raised);
  }
  .round {
    width: var(--target-big);
    height: var(--target-big);
    border-radius: var(--radius-round);
  }
  .failed {
    gap: var(--space-3);
    max-width: calc(100% - var(--space-6));
    padding: var(--space-4) var(--space-5);
    border-radius: var(--radius-tile);
    font: var(--weight-strong) var(--text-md) / 1.3 var(--font-text);
    text-align: center;
  }
  .sound {
    position: absolute;
    bottom: var(--space-3);
    left: var(--space-3);
    display: flex;
    gap: var(--space-2);
  }
</style>
