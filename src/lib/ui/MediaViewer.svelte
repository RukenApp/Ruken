<!-- Full-screen pictures and videos on a plain dark page (components.md section 7, game.html #viewing): Share and Close;
     Back one and Next one at the sides (and the arrow keys); a strip of them all to jump between; a video gets Pause,
     how far along it is, Sound and Watch again. Game page
     media, profile work viewer, talk pictures. A native modal dialog, so the gamepad keeps the ring inside it and its
     Back closes it, as Escape does. -->
<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import ClipLine from "./ClipLine.svelte";
  import ClipPlayer from "./ClipPlayer.svelte";
  import ClipThumb from "./ClipThumb.svelte";
  import IconButton from "./IconButton.svelte";
  import type { PlayerState } from "../machines/player.ts";
  import { getWords } from "./words.ts";
  import { isShown } from "../is-shown.ts";
  import { giveFocus } from "./give-focus.ts";

  const words = getWords();

  type Item = { kind: "video" | "picture"; label: string; src?: string; poster?: string; length?: string };
  let {
    open = $bindable(false),
    items,
    at = $bindable(0),
    onat,
    now,
    still,
    onshare,
    onclose,
  }: {
    open?: boolean;
    items: Item[];
    at?: number;
    /** For a page that brings the viewer late and so can't bind `at`. */
    onat?: (at: number) => void;
    now?: PlayerState;
    still?: Snippet<[Item, number]>;
    onshare?: () => void;
    onclose?: () => void;
  } = $props();

  let dialog: HTMLDialogElement | undefined = $state();
  const item = $derived(items[at]);
  let video: HTMLVideoElement | undefined = $state();
  let strip: HTMLElement | undefined = $state();
  let phase = $state<PlayerState>("loading");
  const lined = $derived(!["loading", "failed"].includes(now ?? phase));
  // Until the video says its shape, it is the usual wide one.
  let ratio = $state(16 / 9);
  $effect(() => {
    const clip = video;
    ratio = 16 / 9;
    if (!clip) return;
    const measure = () => {
      if (clip.videoHeight) ratio = clip.videoWidth / clip.videoHeight;
    };
    measure();
    clip.addEventListener("loadedmetadata", measure);
    return () => clip.removeEventListener("loadedmetadata", measure);
  });
  $effect(() => {
    const thumb = strip?.children[at];
    if (!strip || !(thumb instanceof HTMLElement)) return;
    strip.scrollLeft = thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2;
  });

  let opener: HTMLElement | null;
  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) {
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      dialog.focus();
    } else if (!open && dialog.open) dialog.close();
  });

  function controls() {
    return [...(dialog?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])].filter(button =>
      isShown(button),
    );
  }
  function step(by: number) {
    at = Math.min(items.length - 1, Math.max(0, at + by));
    onat?.(at);
    // A video control or the last Next button can disappear during this step.
    void tick().then(() => {
      if (dialog?.open && !dialog.contains(document.activeElement)) giveFocus(dialog);
    });
  }
  function keys(event: KeyboardEvent): void {
    if ((event.altKey && event.key !== "Tab") || event.metaKey || event.ctrlKey) return;
    // The pad can move between the video buttons without unloading the video.
    // Up and down always leave that row, returning left/right to the gallery.
    const videoRow =
      !event.isTrusted &&
      document.activeElement?.closest(".clip") &&
      (event.key === "ArrowLeft" || event.key === "ArrowRight");
    if (videoRow) {
      const row = controls().filter(button => button.closest(".clip"));
      const from = row.findIndex(button => button === document.activeElement);
      row[(from + (event.key === "ArrowLeft" ? -1 : 1) + row.length) % row.length]?.focus({ focusVisible: true });
    } else if (event.key === "ArrowLeft") step(-1);
    else if (event.key === "ArrowRight") step(1);
    else if (event.key === "Tab" || event.key === "ArrowDown" || event.key === "ArrowUp") {
      const buttons = controls();
      const from = buttons.findIndex(button => button === document.activeElement);
      const backwards = event.shiftKey || event.key === "ArrowUp";
      const next = from < 0 ? (backwards ? buttons.length - 1 : 0) : from + (backwards ? -1 : 1);
      buttons[(next + buttons.length) % buttons.length]?.focus({ focusVisible: true });
    } else return;
    event.preventDefault();
  }
</script>

<dialog
  bind:this={dialog}
  class="viewer"
  aria-label={words.viewer.label}
  tabindex="-1"
  data-state={open ? (item?.kind ?? "picture") : "closed"}
  onkeydown={keys}
  onclose={() => {
    open = false;
    giveFocus(opener, { preventScroll: true });
    onclose?.();
  }}
>
  {#if open && item}
    <div class="frame" class:video={item.kind === "video"} style:--ratio={ratio}>
      {#key at}
        {#if item.kind === "video"}
          <div class="media">
            <ClipPlayer
              bind:video
              wide={item.src}
              poster={item.poster}
              label={item.label}
              {now}
              controls
              solidSound
              onstate={state => (phase = state)}
            />
            {#if lined}<span class="along"><ClipLine {video} time /></span>{/if}
          </div>
        {:else}
          <span class="picture" role="img" aria-label={item.label}>{@render still?.(item, at)}</span>
        {/if}
      {/key}
    </div>
    <header class="top">
      <span class="dots" aria-hidden="true">
        {#each items.keys() as i (i)}<i class:on={i === at}></i>{/each}
      </span>
      <span class="count" role="status">{words.viewer.count(at + 1, items.length)}</span>
      <IconButton icon="share" label={words.common.share} onclick={onshare} />
      <IconButton icon="close" label={words.common.close} onclick={() => (open = false)} />
    </header>
    {#if at > 0}<span class="side back">
        <IconButton icon="back" label={words.viewer.back} onclick={() => step(-1)} />
      </span>{/if}
    {#if at < items.length - 1}<span class="side next">
        <IconButton icon="next" label={words.viewer.next} onclick={() => step(1)} />
      </span>{/if}
    <div class="strip" bind:this={strip}>
      {#each items as each, i (i)}
        <ClipThumb kind={each.kind} length={each.length} label={each.label} on={i === at} onclick={() => step(i - at)}>
          {#snippet picture()}{@render still?.(each, i)}{/snippet}
        </ClipThumb>
      {/each}
    </div>
  {/if}
</dialog>

<style>
  /* The viewer itself holds the focus as it opens, so no ring shows until a key or the pad moves it (as Card). */
  .viewer:focus,
  .viewer:focus-visible {
    outline: none;
  }
  .viewer {
    width: 100vw;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: var(--window-top) 0 0;
    border: 0;
    overflow: hidden;
    background: var(--felt-deep);
    color: var(--chalk);
  }
  .viewer[open] {
    display: grid;
    grid-template: auto minmax(0, 1fr) auto / minmax(0, 1fr);
  }
  .viewer::backdrop {
    background: var(--felt-deep);
  }
  .top {
    grid-area: 1 / 1;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
  }
  .count {
    position: absolute;
    width: var(--thin-line);
    height: var(--thin-line);
    overflow: hidden;
    clip-path: inset(50%);
  }
  .dots {
    display: none;
  }
  .frame {
    grid-area: 2 / 1;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    margin-inline: var(--space-4);
  }
  .picture {
    display: block;
    width: 100%;
    height: 100%;
  }
  .picture :global(> *) {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  /* A video's box is as big as its own shape can be there, so its buttons and its line sit on the picture. */
  .video {
    --under: 0rem;
    container-type: size;
  }
  /* An upright video is too narrow for its buttons, line and time, so their row is as wide as the screen lets it be there. */
  .media {
    --row: max(100% - 2 * var(--space-3), min(100cqw - 2 * var(--space-3), var(--viewer-row)));
    position: relative;
    width: min(100cqw, (100cqh - 2 * var(--under)) * var(--ratio));
    aspect-ratio: var(--ratio);
  }
  .media > :global(.clip) {
    min-height: 0;
    overflow: visible;
    background: none;
  }
  .media :global(video) {
    object-fit: contain;
    border-radius: var(--viewer-radius);
  }
  .media :global(.sound),
  .along {
    position: absolute;
    right: calc((100% - var(--row)) / 2);
    bottom: calc(var(--space-3) - var(--under));
    left: calc((100% - var(--row)) / 2);
  }
  .media :global(.sound > :last-child) {
    margin-left: auto;
  }
  .along {
    display: grid;
    align-items: center;
    height: var(--target);
    margin-inline: calc(var(--target) + var(--space-3));
    pointer-events: none;
  }
  .side {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
  }
  .back {
    left: var(--space-6);
  }
  .next {
    right: var(--space-6);
  }
  .strip {
    grid-area: 3 / 1;
    display: flex;
    justify-content: safe center;
    gap: var(--space-2);
    overflow-x: auto;
    padding: var(--space-3) var(--space-4) var(--space-4);
    scrollbar-width: none;
  }
  .strip :global(.thumb) {
    flex: none;
    width: var(--viewer-thumb);
    --pg-accent: var(--pay-light);
  }
  .strip :global(.thumb:not(.on, :focus-visible)) {
    opacity: 0.55;
  }
  /* On an upright phone the picture goes from edge to edge, its buttons stand under it and the strip does the moving. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .frame {
      margin-inline: 0;
    }
    .video {
      --under: 5rem;
    }
    .side {
      display: none;
    }
    .strip {
      justify-content: flex-start;
    }
  }
  /* A computer has room for the arrows beside the picture. */
  @media (min-width: 68.75rem) and (min-height: 37.5rem) {
    .frame {
      margin-inline: calc(var(--target) + var(--space-6));
    }
    .back {
      left: var(--space-3);
    }
    .next {
      right: var(--space-3);
    }
  }
  /* Sideways there is no room for the strip: dots say where you are, and the arrows stand beside the picture. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .top {
      padding-block: var(--space-2);
    }
    .frame {
      margin: 0 var(--target-big) var(--space-2);
    }
    .strip {
      display: none;
    }
    .back {
      left: var(--space-2);
    }
    .next {
      right: var(--space-2);
    }
    .dots {
      position: absolute;
      left: 50%;
      display: flex;
      gap: var(--space-2);
      transform: translateX(-50%);
    }
    .dots i {
      width: var(--dot-small);
      height: var(--dot-small);
      border-radius: var(--radius-round);
      background: var(--quiet-line);
    }
    .dots .on {
      background: var(--pay-light);
    }
  }
</style>
