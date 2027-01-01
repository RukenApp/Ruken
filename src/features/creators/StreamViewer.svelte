<!-- Instagram Reels, feed-a-reels.html#fresh.live.watch. The player owns its entire rectangle. -->
<script module lang="ts">
  let agreedThisVisit = false;
  /** What Twitch's own script gives its player, read on 2026-12-30. It can't take our page away. Kick's opens on its own page. */
  const MAY =
    "allow-modals allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-storage-access-by-user-activation";
</script>

<script lang="ts">
  import { onMount, untrack, type Snippet } from "svelte";
  import { WAIT_BUDGET_MS, waitOrLeave } from "../../lib/machines/budget.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import FollowButton from "../../lib/ui/FollowButton.svelte";
  import HintRow from "../../lib/ui/HintRow.svelte";
  import PlayButton from "../../lib/ui/PlayButton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import { shortCount } from "../../lib/words/short.ts";

  let {
    id,
    frame,
    channel,
    creator,
    photo,
    game,
    maker,
    following,
    pending,
    onfollow,
    onplay,
    onreport,
    onclose,
    notice,
    sample,
  }: {
    id: string;
    frame: string;
    channel: string;
    creator: string;
    photo: string | null;
    game: string;
    maker?: string;
    following: boolean;
    pending?: "queued" | "sending" | "failed";
    notice?: Snippet;
    sample?: "ended" | "down";
    onfollow?: () => void;
    onplay: () => void;
    onreport?: () => void;
    onclose: () => void;
  } = $props();
  const ui = getWords(),
    words = pickCreatorsWords(ui.locale),
    w = words.viewer,
    place = words.places.twitch;
  const short = shortCount(ui.locale);
  let dialog: HTMLDialogElement;
  let width = $state(0),
    height = $state(0);
  let agreed = $state(agreedThisVisit),
    loaded = $state(false);
  let status = $state<"checking" | "live" | "ended" | "down">(untrack(() => sample ?? "checking"));
  let watching = $state<number | null>(null);
  const fits = $derived(width >= 400 && height >= 300);
  const polling = $derived(agreed && status !== "ended" && status !== "down");
  const show = $derived(agreed && fits && status === "live");
  const phase = $derived(
    status === "ended" || status === "down"
      ? status
      : !fits
        ? "narrow"
        : !agreed
          ? "ask"
          : !loaded
            ? "loading"
            : "playing",
  );

  const streamState = {
    playing: "live",
    ended: "ended",
    loading: "starting",
    down: "wont-play",
    narrow: "too-narrow",
    ask: "asks-first",
  };

  onMount(() => {
    const sheet = dialog;
    sheet.showModal();
    return () => sheet.close();
  });

  $effect(() => {
    if (!polling) return;
    const post = id,
      leaving = new AbortController();
    let next: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const response = await fetch("/api/creators/stream/" + post, { signal: waitOrLeave(leaving.signal) });
        if (!response.ok) throw new Error();
        const answer = (await response.json()) as { live: boolean; watching: number | null };
        if (leaving.signal.aborted) return;
        watching = answer.watching;
        status = answer.live ? "live" : "ended";
        if (answer.live) next = setTimeout(check, 60_000);
      } catch {
        if (!leaving.signal.aborted) status = "down";
      }
    }
    void check();
    return () => {
      leaving.abort();
      clearTimeout(next);
    };
  });

  $effect(() => {
    if (!show) {
      loaded = false;
      return;
    }
    if (loaded) return;
    const timer = setTimeout(() => (status = "down"), WAIT_BUDGET_MS);
    return () => clearTimeout(timer);
  });

  function ready(player: HTMLIFrameElement) {
    // Only the local stand-in exposes its state. A cross-origin player owns its own errors.
    if (frame.startsWith("/studio/creator/streams/fake/")) {
      const result = player.contentDocument?.documentElement.dataset.state;
      if (result !== "live") {
        status = result === "ended" ? "ended" : "down";
        return;
      }
    }
    loaded = true;
  }
</script>

<dialog
  bind:this={dialog}
  aria-label={phase === "ended" ? w.over(creator) : w.title(creator)}
  data-stream-viewer
  data-state={phase}
  data-stream={streamState[phase]}
  oncancel={event => {
    event.preventDefault();
    onclose();
  }}
>
  <div class="layout">
    <header>
      <Button variant="quiet" onclick={() => onclose()}>{w.back}</Button>
      <div class="person">
        <Face name={creator} src={photo ?? undefined} />
        <div>
          <strong>{creator}</strong>
          <small>
            {status === "ended" ? w.wasOn(place) : w.on(place)}{#if status === "live" && watching !== null}
              · {words.feed.watching(short(watching), watching)}{/if}
          </small>
        </div>
        {#if onfollow}
          <FollowButton
            {following}
            state={pending === "failed" ? "failed" : pending ? "saving" : "rest"}
            onclick={onfollow}
          />
        {/if}
      </div>
    </header>
    <div class="stage" bind:clientWidth={width} bind:clientHeight={height}>
      {#if show}
        <iframe
          data-no-pad=""
          title={w.title(creator)}
          src={frame}
          allow="autoplay; fullscreen"
          sandbox={MAY}
          onload={event => {
            if (event.currentTarget instanceof HTMLIFrameElement) ready(event.currentTarget);
          }}
        ></iframe>
      {:else}
        <div class="message" role="status">
          {#if phase === "ended"}
            <h2>{w.over(creator)}</h2>
            <p>{w.overLine(game)}</p>
          {:else if phase === "down"}
            <h2>{w.wont}</h2>
            <p>{w.wontLine}</p>
            <Button onclick={() => (status = "checking")}>{ui.common.tryAgain}</Button>
          {:else if phase === "narrow"}
            <p>{w.narrow}</p>
          {:else if phase === "ask"}
            <p>{w.first(place)}</p>
            <Button onclick={() => (agreed = agreedThisVisit = true)}>{words.feed.watch}</Button>
          {:else}
            <p>{w.loading}</p>
          {/if}
        </div>
      {/if}
    </div>
    <footer>
      <div>
        <strong>{game}</strong>{#if maker}<small>{words.clip.by(maker)}</small>{/if}
      </div>
      <PlayButton kind="play" onclick={onplay} />
      <a href={channel} target="_blank" rel="external noreferrer">
        {phase === "narrow" ? words.feed.watchOn(place) : words.feed.openOn(place)}
      </a>
      {#if onreport}<Button variant="plain" onclick={onreport}>{words.feed.report.stream}</Button>{/if}
      {@render notice?.()}
      <HintRow />
    </footer>
  </div>
</dialog>

<style>
  dialog {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100dvh;
    max-width: none;
    max-height: none;
    padding: var(--window-top) 0 0;
    border: 0;
    margin: 0;
    background: var(--felt);
    color: var(--chalk);
  }
  .layout {
    height: 100%;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
  }
  header,
  footer,
  .person {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
  }
  header,
  footer {
    padding: var(--space-3);
  }
  footer :global(.toast) {
    position: static;
    transform: none;
    margin: auto;
  }
  .person,
  footer div,
  .person div {
    flex: 1;
    min-width: 0;
  }
  .person {
    flex-basis: auto;
  }
  strong,
  small {
    display: block;
    overflow-wrap: anywhere;
  }
  small {
    color: var(--sage);
  }
  .stage {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    place-items: center;
    min-width: 0;
    container-type: size;
  }
  iframe {
    display: block;
    border: 0;
    width: min(100%, max(var(--stream-width), 177.77cqh));
    height: min(100%, max(var(--stream-height), 56.25cqw));
  }
  .message {
    max-width: 100%;
    max-height: 100%;
    overflow: auto;
    text-align: center;
    padding: var(--space-3);
    overflow-wrap: anywhere;
  }
  a {
    color: var(--pay-light);
    display: inline-flex;
    align-items: center;
    min-height: var(--target-small);
  }
  @media (orientation: landscape) and (max-height: 31.25rem) and (min-width: 38rem) {
    .layout {
      grid-template-columns: minmax(var(--stream-width), 1fr) minmax(0, 30%);
      grid-template-rows: auto minmax(0, 1fr);
    }
    .stage {
      grid-column: 1;
      grid-row: 1 / 3;
    }
    header,
    footer {
      padding: var(--space-1);
      gap: var(--space-1);
      justify-content: center;
    }
    footer {
      overflow: auto;
    }
    footer div {
      flex-basis: 100%;
      text-align: center;
    }
    .person {
      justify-content: center;
    }
    .person :global(.face) {
      display: none;
    }
  }
  @media (max-width: 37.5rem) {
    [data-state="narrow"] footer a {
      width: 100%;
      padding-inline: var(--space-4);
      min-height: var(--target);
      justify-content: center;
      text-align: center;
      background: var(--pay);
      color: var(--chalk);
      border-radius: var(--radius-button);
      font-weight: var(--weight-strong);
      text-decoration: none;
    }
    header,
    footer {
      justify-content: center;
      gap: var(--space-2);
    }
    .person {
      flex-basis: 100%;
    }
    footer div {
      flex-basis: 100%;
      text-align: center;
    }
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 22.5rem) and (max-width: 37.5rem) {
    header,
    footer,
    .message {
      padding: var(--space-1);
      gap: var(--space-1);
    }
    .person {
      flex-basis: auto;
    }
    .message p {
      margin: 0;
    }
    footer {
      max-height: 50dvh;
      overflow: auto;
    }
  }
</style>
