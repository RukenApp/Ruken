<!-- Xbox Game Pass launch and retry, over the game's Reels clip. -->
<script module lang="ts">
  export type Loading = "getting-ready" | "failed" | "failed-again" | "told-maker";
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import HintRow from "../../lib/ui/HintRow.svelte";
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { WAIT_BUDGET_MS, waitOrLeave } from "../../lib/machines/budget.ts";
  import type { GamePreview } from "./ports.ts";

  let {
    game,
    now,
    slow = false,
    onback,
    onretry,
    ontold,
  }: {
    game: GamePreview;
    now: Loading;
    slow?: boolean;
    onback: () => void;
    onretry: () => void;
    ontold: () => void;
  } = $props();
  const words = getWords(),
    w = words.gameLoading;
  let wide = $state(false);
  const clip = $derived(game.clips.find(c => c.shape === (wide ? "wide" : "upright")) ?? game.clips[0]);
  /** Its picture stands there until the page is in: a slow clip must not keep the browser loading (WebKit can stall on one). */
  let plays = $state(false);
  let progress = $state(0);
  let sending = $state<"rest" | "busy" | "failed">("rest");
  const cancel = new AbortController();
  onMount(() => {
    wide = innerWidth > innerHeight;
    const begin = () => (plays = true);
    if (document.readyState === "complete") begin();
    else addEventListener("load", begin, { once: true, signal: cancel.signal });
    return () => cancel.abort();
  });
  $effect(() => {
    if (now !== "getting-ready") return;
    const start = performance.now();
    const timer = setInterval(
      () => (progress = 0.96 * (1 - Math.exp((-3 * (performance.now() - start)) / WAIT_BUDGET_MS))),
      100,
    );
    return () => clearInterval(timer);
  });
  async function tell() {
    sending = "busy";
    const response = await fetch("/api/play/load-failed", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ gameId: game.id }),
      signal: waitOrLeave(cancel.signal),
    }).catch(() => null);
    if (cancel.signal.aborted) return;
    if (response?.ok) ontold();
    else sending = "failed";
  }
</script>

<svelte:window onresize={() => (wide = innerWidth > innerHeight)} />
<div class="loading" data-game-loading="" data-state={now}>
  {#if clip}
    <video muted autoplay playsinline loop aria-hidden="true" src={plays ? clip.src : undefined} poster={clip.poster}
    ></video>
  {/if}
  {#if now === "getting-ready"}
    <div class="back">
      <IconButton icon="back" overClip data-pad-back="" label={words.common.back} onclick={onback} />
    </div>
  {/if}
  <section class="rk-solid" aria-live="polite">
    {#if now === "getting-ready"}
      <h1>{game.name}</h1>
      <strong><Face name={game.maker} src={game.makerPhoto ?? undefined} size="small" />{game.maker}</strong>
      <ProgressBar value={progress} label={w.gettingReady} />
      <p>{slow ? w.slow : w.gettingReady}</p>
    {:else if now === "told-maker"}
      <h1><span><Icon name="check" /></span>{w.told(game.maker)}</h1>
      <p>{w.sent}</p>
      <Button wide data-pad-first="" data-pad-back="" onclick={onback}>{w.back}</Button>
    {:else}
      <h1>{now === "failed" ? w.failed(game.name) : w.again(game.name)}</h1>
      <p>{now === "failed" ? w.check : w.help}</p>
      {#if sending === "failed"}<p role="alert">{words.report.didntSend}</p>{/if}
      <div class="actions">
        <Button wide data-pad-first="" onclick={onretry}>{words.common.tryAgain}</Button>
        {#if now === "failed-again"}
          <Button variant="link" state={sending === "busy" ? "busy" : "rest"} onclick={tell}>{w.tell}</Button>
        {/if}
        <Button variant="link" data-pad-back="" onclick={onback}>{w.back}</Button>
      </div>
    {/if}
    <HintRow close={false} />
  </section>
</div>

<style>
  .loading {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding-top: var(--window-top);
    background: var(--felt);
    overflow: hidden;
  }
  video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: var(--play-blur);
    transform: scale(var(--clip-blur-scale));
  }
  .back {
    position: absolute;
    left: var(--space-4);
    top: calc(var(--space-4) + var(--window-top));
  }
  section {
    position: relative;
    width: min(var(--card-width-upright), 100% - 2 * var(--space-4));
    max-height: calc(100dvh - 2 * var(--space-3) - var(--window-top));
    overflow: auto;
    background: var(--felt);
    border-radius: var(--radius-card);
    box-shadow: var(--play-shadow);
    display: grid;
    gap: var(--space-4);
    padding: var(--space-6);
    overflow-wrap: anywhere;
  }
  h1,
  strong {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    margin: 0;
  }
  h1 {
    font: var(--weight-text) var(--play-title)/1.1 var(--font-display);
  }
  span {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--target-small);
    aspect-ratio: 1;
    border-radius: var(--radius-round);
    background: var(--done);
  }
  p {
    margin: 0;
    color: var(--sage);
    font-size: var(--text-md);
  }
  section :global(.main) {
    min-height: var(--play-action);
    font-size: var(--play-action-text);
  }
  section :global(.link) {
    text-decoration: none;
    font-size: var(--text-md);
  }
  .actions {
    display: grid;
    gap: var(--space-1);
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    section {
      padding: var(--space-5);
      gap: var(--space-3);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    section {
      padding-block: var(--space-4);
      width: min(var(--card-width-sideways), 100% - 4 * var(--target-small));
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-evenly;
    }
  }
</style>
