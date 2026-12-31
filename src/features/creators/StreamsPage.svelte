<!-- Linktree, studio.html#c-link. The terms appear before either trip. -->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../lib/words/creators/index.ts";
  import type { Place } from "./ports.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";

  type Result = "linked" | "kept" | "said-no" | "stale" | "down" | "failed";
  type Channel = { name: string; gone: boolean };
  let {
    channels,
    adult,
    stopped = false,
    answer = null,
    sample,
    visit = (path: string) => location.assign(path),
  }: {
    channels: Record<Place, Channel | null>;
    adult: boolean;
    stopped?: boolean;
    answer?: { place: Place; result: Result } | null;
    sample?: { waiting?: Place; confirm?: Place; focus?: Place; unlinkFailed?: boolean };
    visit?: (path: string) => void;
  } = $props();

  const { places, channel: w } = pickCreatorsWords(getWords().locale);
  const order = ["twitch", "kick"] as const;
  const api = "/api/creators/streams";
  let mine = $state(untrack(() => ({ ...channels })));
  let waiting = $state<Place | null>(untrack(() => sample?.waiting ?? null));
  let confirm = $state<Place | null>(untrack(() => sample?.confirm ?? null));
  let busy = $state(false),
    failed = $state(untrack(() => sample?.unlinkFailed ?? false));
  let heading = $state<HTMLElement>(),
    question = $state<HTMLElement>(),
    notice = $state<HTMLElement>();
  let pending: AbortController | undefined;
  onDestroy(() => {
    pending?.abort();
    pending = undefined;
  });

  function returned() {
    if (!answer) return "";
    const { place, result } = answer;
    return result === "linked"
      ? w.linked(places[place])
      : w.wrong[result === "said-no" ? "said_no" : result](places[place]);
  }
  let message = $state(untrack(returned)),
    wrong = $state(untrack(() => answer?.result !== "linked"));
  const showStop = $derived(stopped && (adult || !!mine.twitch || !!mine.kick));
  let problem = $state(untrack(() => (answer?.result === "kept" ? "taken" : answer?.result === "down" ? "down" : "")));
  const channel = $derived(
    waiting
      ? "asking"
      : message && wrong && problem
        ? problem
        : showStop
          ? "stopped"
          : mine.twitch || mine.kick
            ? "linked"
            : "none",
  );

  function cancel() {
    pending?.abort();
    pending = undefined;
    waiting = null;
    confirm = null;
    failed = false;
    void giveLostFocus(() => heading);
  }

  async function link(place: Place) {
    if (waiting || busy || !adult || sample) return;
    message = "";
    problem = "";
    waiting = place;
    void giveLostFocus(() => notice);
    const request = new AbortController();
    pending = request;
    const timer = setTimeout(() => request.abort(), 15_000);
    try {
      const response = await timedFetch(api, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ place }),
        signal: request.signal,
      });
      const body = (await response.json()) as { go?: string; problem?: string };
      if (pending !== request) return;
      if (response.ok && body.go) {
        visit(body.go);
        return;
      }
      message =
        body.problem === "age"
          ? w.young
          : body.problem === "down"
            ? w.wrong.down(places[place])
            : w.wrong.failed(places[place]);
      if (body.problem === "down") problem = "down";
    } catch {
      if (pending !== request) return;
      message = w.wrong.failed(places[place]);
    } finally {
      clearTimeout(timer);
    }
    wrong = true;
    waiting = null;
    pending = undefined;
    void giveLostFocus(() => notice);
  }

  async function unlink(place: Place) {
    if (busy || sample) return;
    busy = true;
    failed = false;
    const request = new AbortController();
    pending = request;
    const timer = setTimeout(() => request.abort(), 15_000);
    try {
      const response = await timedFetch(`${api}/${place}`, { method: "DELETE", signal: request.signal });
      if (!response.ok) {
        failed = true;
        return;
      }
      mine[place] = null;
      confirm = null;
      message = w.unlinked(places[place]);
      wrong = false;
      void giveLostFocus(() => notice);
    } catch {
      failed = true;
    } finally {
      clearTimeout(timer);
      pending = undefined;
      busy = false;
    }
  }
</script>

<section
  class="rk-solid"
  data-channel={channel}
  data-state={confirm ? "confirm" : waiting ? "waiting" : !adult ? "young" : message && wrong ? "failed" : "ready"}
>
  <h1 bind:this={heading} tabindex="-1">{w.title}</h1>
  {#if adult}
    <p>{w.line}</p>
    <p class="hint">{w.sees}</p>
  {:else}
    <p>{w.young}</p>
  {/if}
  {#if showStop}<p class="note">{w.off}</p>{/if}
  {#if waiting}
    <p class="note" role="status" tabindex="-1" bind:this={notice}><Spinner />{w.asking(places[waiting])}</p>
    <Button variant="plain" onclick={cancel}>{w.cancel}</Button>
  {:else if confirm}
    {@const place = confirm}
    <div class="confirm">
      <h2 tabindex="-1" bind:this={question}>{w.unlink.ask(places[place])}</h2>
      <p>{w.unlink.line}</p>
      <p class="hint">{w.unlink.keeps}</p>
      {#if failed}<p role="alert" class="wrong">{w.unlink.failed(places[place])}</p>{/if}
      <Button variant="danger" state={busy ? "busy" : "rest"} onclick={() => unlink(place)}>{w.unlink.go}</Button>
      <Button variant="plain" state={busy ? "disabled" : "rest"} onclick={cancel}>{w.unlink.stay}</Button>
    </div>
  {:else}
    {#if message}
      <p class="note" class:wrong role={wrong ? "alert" : "status"} tabindex="-1" bind:this={notice}>{message}</p>
    {/if}
    {#each order as place (place)}
      {@const name = places[place]}
      {@const one = mine[place]}
      {#if one}
        <div class="row" data-place={place} data-channel={stopped ? "stopped" : "linked"}>
          <span class="pill">{name}</span>
          <span>
            <bdi>{one.name}</bdi><small>{one.gone ? w.gone(name) : stopped ? w.is.stopped : w.is.linked}</small>
          </span>
          {#if !one.gone}<Icon name="check" />{/if}
        </div>
        {#if one.gone && adult}<Button onclick={() => link(place)}>{w.link(name)}</Button>{/if}
        <Button
          variant="plain"
          aria-label={w.unlink.ask(name)}
          onclick={() => {
            confirm = place;
            void giveLostFocus(() => question);
          }}
        >
          {w.unlink.go}
        </Button>
      {:else if adult}
        <Button
          variant="quiet"
          wide
          data-place={place}
          shown={sample?.focus === place ? "focus" : undefined}
          onclick={() => link(place)}
        >
          <span class="row">
            <span class="pill">{name}</span><span>{w.link(name)}<small>{w.opens(name)}</small></span><Icon
              name="next"
            />
          </span>
        </Button>
      {/if}
    {/each}
  {/if}
</section>

<style>
  section,
  .confirm {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    overflow-wrap: anywhere;
  }
  section {
    width: min(100%, var(--room-width) + 2 * var(--space-3));
    margin: 0 auto;
    padding: var(--space-3) var(--space-3) var(--target);
    color: var(--chalk);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  .note {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  @media (min-width: 37.5625rem) and (max-width: 68.6875rem) and (orientation: portrait) {
    section {
      width: min(100%, var(--room-width-tablet) + 2 * var(--space-3));
    }
  }
  h1,
  h2,
  p {
    margin: 0;
  }
  h1 {
    font: var(--weight-text) var(--title-room) / var(--line-tight) var(--font-display);
    text-wrap: balance;
  }
  .hint,
  small {
    color: var(--sage);
  }
  .note,
  .confirm {
    padding: var(--space-4);
    background: var(--wash);
    border-radius: var(--radius-tile);
  }
  .wrong {
    color: var(--coral-light);
  }
  section :global(.button.quiet),
  div.row {
    padding: var(--space-4);
    border-radius: var(--radius-tile);
    background: var(--felt-raised);
  }
  .row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    width: 100%;
    gap: var(--space-3);
    text-align: start;
    font-weight: var(--weight-strong);
    line-height: var(--line-tight);
  }
  .pill {
    padding: var(--space-2) var(--space-3);
    background: var(--felt);
    border-radius: var(--radius-chip);
    font-size: var(--text-sm);
  }
  small {
    display: block;
    margin-top: var(--space-1);
    font-size: var(--text-sm);
    font-weight: var(--weight-text);
    line-height: var(--line-text);
  }
</style>
