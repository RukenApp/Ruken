<!-- The big Play; also Playtest, Start playtesting, and Wishlist when the game isn't out (components.md section 4).
     Glass over a clip, solid on a page. Reference: Game Pass. -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import Spinner from "./Spinner.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    kind = "play",
    state = "rest",
    overClip = false,
    activateFirst = false,
    onclick,
  }: {
    kind?: "play" | "playtest" | "startPlaytesting" | "wishlist" | "wishlisted";
    state?: "rest" | "busy" | "failed";
    overClip?: boolean;
    activateFirst?: boolean;
    onclick?: () => void;
  } = $props();

  const word = $derived(words.play[kind]);
  const picture = $derived(
    kind === "wishlist" ? "plus" : kind === "wishlisted" ? "check" : kind === "play" ? "play" : "pad",
  );
</script>

<button
  type="button"
  class="play"
  class:rk-glass-pay={overClip}
  data-pad-first=""
  data-pad-activate={activateFirst ? "" : undefined}
  data-kind={kind}
  data-state={activateFirst || state !== "rest" ? state : kind}
  aria-busy={state === "busy"}
  onclick={() => state !== "busy" && onclick?.()}
>
  {#if state === "busy"}<Spinner />{:else}<Icon
      name={state === "failed" ? "restart" : picture}
      filled={picture === "play"}
    />{/if}
  {state === "failed" ? words.common.tryAgain : word}
</button>

<style>
  .play {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    min-height: var(--target-big);
    max-width: 100%;
    padding: 0 var(--play-pad);
    border: 0;
    border-radius: var(--radius-button);
    color: var(--chalk);
    font: var(--weight-strong) var(--play-text) / 1 var(--font-text);
    cursor: pointer;
    transition: transform var(--move-press) var(--move-ease);
  }
  .play:where(:not(:lang(en))) {
    overflow-wrap: break-word;
  }
  .play:not(.rk-glass-pay) {
    background: var(--pay);
  }
  .play:active {
    transform: scale(var(--press-scale));
  }
  .play[data-kind="wishlisted"] {
    background: var(--felt-raised);
    color: var(--pay-light);
  }
</style>
