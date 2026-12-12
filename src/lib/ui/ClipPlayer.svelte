<!-- One clip, edge to edge or in a frame (components.md section 7): an upright file and a wide file, picked by how the
     screen is held; muted until one tap on Sound (owner card, 2026-12-04 22:10 UTC). The Player machine (section 9)
     follows the video: loading, playing, paused, ended (Watch again), stalled, failed (Try again). A page or the
     catalogue may hold it at one state with `now`. Reference: Reels (edge to edge, sound off until asked). -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "./Button.svelte";
  import IconButton from "./IconButton.svelte";
  import Spinner from "./Spinner.svelte";
  import { player, type PlayerState } from "../machines/player.ts";
  import { words } from "../words/en.ts";

  type PlayerEvent = keyof (typeof player.table)[PlayerState];
  let {
    tall,
    wide,
    poster,
    label,
    framed = false,
    controls = false,
    muted = $bindable(true),
    now,
    still,
    onstate,
  }: {
    tall?: string;
    wide?: string;
    poster?: string;
    label: string;
    framed?: boolean;
    /** Pause and Play beside Sound, for the MediaViewer. */
    controls?: boolean;
    muted?: boolean;
    /** Holds the player at one state (the catalogue, or a page that knows better than the video). */
    now?: PlayerState;
    /** What shows before the first frame, or in place of a clip that has no file yet. */
    still?: Snippet;
    onstate?: (state: PlayerState) => void;
  } = $props();

  const machine = player.create();
  let live = $state<PlayerState>(machine.state);
  machine.subscribe((next) => {
    live = next;
    onstate?.(next);
  });
  const shown = $derived(now ?? live);
  let video: HTMLVideoElement | undefined = $state();
  let upright = $state(false);

  $effect(() => {
    const query = matchMedia("(orientation: portrait)");
    upright = query.matches;
    const turn = () => (upright = query.matches);
    query.addEventListener("change", turn);
    return () => query.removeEventListener("change", turn);
  });

  const src = $derived(upright ? (tall ?? wide) : (wide ?? tall));
  const go = (event: PlayerEvent) => {
    if (machine.can(event as never)) machine.send(event as never);
  };

  function again(): void {
    if (!video) return;
    video.currentTime = 0;
    void video.play().catch(() => go("stall"));
  }

  function retry(): void {
    go("retry");
    video?.load();
  }

  function toggle(): void {
    if (!video || now) return;
    if (video.paused) void video.play().catch(() => go("stall"));
    else video.pause();
  }
</script>

<div class="clip" class:framed class:upright data-state={shown} data-muted={muted ? "yes" : "no"}>
  {#if still}<span class="still">{@render still()}</span>{/if}
  {#if src}
    <!-- svelte-ignore a11y_media_has_caption -- game clips carry no speech; makers add words in the clip itself -->
    <video
      bind:this={video}
      {src}
      {poster}
      aria-label={label}
      autoplay={!now}
      {muted}
      playsinline
      preload="metadata"
      onclick={toggle}
      onplaying={() => go("play")}
      onpause={() => !video?.ended && go("pause")}
      onended={() => go("end")}
      onwaiting={() => go("stall")}
      onerror={() => {
        go("stall");
        go("fail");
      }}
    ></video>
  {/if}
  {#if shown === "stalled" || (shown === "loading" && !still)}
    <span class="middle rk-glass round" role="status" aria-label={words.common.loading}><Spinner /></span>
  {:else if shown === "paused"}
    <span class="middle"><IconButton overClip icon="play" label={words.viewer.play} onclick={toggle} /></span>
  {:else if shown === "ended"}
    <span class="middle"><Button overClip onclick={again}>{words.clip.again}</Button></span>
  {:else if shown === "failed"}
    <span class="middle failed rk-glass"><span>{words.clip.didntPlay}</span><Button overClip onclick={retry}>{words.common.tryAgain}</Button></span>
  {/if}
  <span class="sound">
    {#if controls && (shown === "playing" || shown === "paused")}
      <IconButton overClip icon={shown === "playing" ? "pause" : "play"} label={shown === "playing" ? words.viewer.pause : words.viewer.play} onclick={toggle} />
    {/if}
    <IconButton overClip icon={muted ? "muted" : "sound"} label={muted ? words.sound.turnOn : words.sound.turnOff} on={!muted} onclick={() => (muted = !muted)} />
  </span>
</div>

<style>
  .clip { position: relative; width: 100%; height: 100%; min-height: calc(var(--target-big) * 3); overflow: hidden; background: var(--felt-deep); color: var(--chalk); }
  .framed { height: auto; aspect-ratio: 16 / 9; min-height: 0; border-radius: var(--radius-field); }
  .framed.upright { aspect-ratio: 9 / 16; max-height: 80vh; }
  .still, video { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
  .still :global(> *) { width: 100%; height: 100%; object-fit: cover; }
  .middle { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); display: grid; place-items: center; }
  .round { width: var(--target-big); height: var(--target-big); border-radius: var(--radius-round); }
  .failed { gap: var(--space-3); max-width: calc(100% - var(--space-6)); padding: var(--space-4) var(--space-5); border-radius: var(--radius-tile); font: var(--weight-strong) var(--text-md) / 1.3 var(--font-text); text-align: center; }
  .sound { position: absolute; bottom: var(--space-3); left: var(--space-3); display: flex; gap: var(--space-2); }
</style>
