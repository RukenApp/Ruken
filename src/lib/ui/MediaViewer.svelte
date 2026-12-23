<!-- Full-screen pictures and videos (components.md section 7): Close, which one of how many, Share; Back one and Next
     one at the sides (and the arrow keys); a video gets Pause, Sound and Watch again from its ClipPlayer. Game page
     media, profile work viewer, talk pictures. A native modal dialog, so the gamepad keeps the ring inside it and its
     Back closes it, as Escape does. -->
<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import ClipPlayer from "./ClipPlayer.svelte";
  import IconButton from "./IconButton.svelte";
  import type { PlayerState } from "../machines/player.ts";
  import { getWords } from "./words.ts";
  import { giveFocus } from "./give-focus.ts";

  const words = getWords();

  type Item = { kind: "video" | "picture"; label: string; src?: string; poster?: string };
  let {
    open = $bindable(false),
    items,
    at = $bindable(0),
    now,
    still,
    onshare,
    onclose,
  }: {
    open?: boolean;
    items: Item[];
    at?: number;
    now?: PlayerState;
    still?: Snippet<[Item, number]>;
    onshare?: () => void;
    onclose?: () => void;
  } = $props();

  let dialog: HTMLDialogElement | undefined = $state();
  const item = $derived(items[at]);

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
    return [...dialog?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []];
  }
  function step(by: number) {
    at = Math.min(items.length - 1, Math.max(0, at + by));
    // A video control or the last Next button can disappear during this step.
    void tick().then(() => {
      if (dialog?.open && !dialog.contains(document.activeElement)) giveFocus(dialog);
    });
  }
  function keys(event: KeyboardEvent): void {
    if (event.altKey && event.key !== "Tab" || event.metaKey || event.ctrlKey) return;
    // The pad can move between the video buttons without unloading the video.
    // Up and down always leave that row, returning left/right to the gallery.
    const videoRow = !event.isTrusted && document.activeElement?.closest(".clip") &&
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
    <div class="frame">
      {#key at}
        {#if item.kind === "video"}
          {#snippet clipStill()}{@render still?.(item, at)}{/snippet}
          <ClipPlayer wide={item.src} poster={item.poster} label={item.label} {now} controls still={still ? clipStill : undefined} />
        {:else}
          <span class="picture" role="img" aria-label={item.label}>{@render still?.(item, at)}</span>
        {/if}
      {/key}
    </div>
    <header class="top">
      <IconButton overClip icon="close" label={words.common.close} onclick={() => (open = false)} />
      <span class="count rk-glass">{words.viewer.count(at + 1, items.length)}</span>
      <IconButton overClip icon="share" label={words.common.share} onclick={onshare} />
    </header>
    {#if at > 0}<span class="side back"><IconButton overClip icon="back" label={words.viewer.back} onclick={() => step(-1)} /></span>{/if}
    {#if at < items.length - 1}<span class="side next"><IconButton overClip icon="next" label={words.viewer.next} onclick={() => step(1)} /></span>{/if}
  {/if}
</dialog>

<style>
  /* The viewer itself holds the focus as it opens, so no ring shows until a key or the pad moves it (as Card). */
  .viewer:focus, .viewer:focus-visible { outline: none; }
  .viewer { width: 100vw; max-width: none; height: 100dvh; max-height: none; margin: 0; padding: 0; border: 0; background: var(--felt-deep); color: var(--chalk); }
  .viewer::backdrop { background: var(--felt-deep); }
  .frame { position: absolute; inset: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; }
  .frame > :global(.clip) { height: 100%; }
  .frame :global(video) { object-fit: contain; }
  .picture { display: block; width: 100%; height: 100%; }
  .picture :global(> *) { width: 100%; height: 100%; object-fit: contain; }
  .top { position: absolute; top: var(--space-3); right: var(--space-3); left: var(--space-3); display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
  .count { padding: var(--space-2) var(--space-3); border-radius: var(--radius-chip); font: var(--weight-strong) var(--text-sm) / 1 var(--font-text); }
  .side { position: absolute; top: 50%; transform: translateY(-50%); }
  .back { left: var(--space-3); }
  .next { right: var(--space-3); }
</style>
