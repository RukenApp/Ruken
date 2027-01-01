<!-- Xbox Game Pass pause card. Only the middle scrolls, leaving Keep playing pinned. -->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { startLoad } from "../../lib/machines/loader.ts";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickReviewWords } from "../../lib/words/reviews/index.ts";
  import ReviewForm from "./ReviewForm.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Stars from "../../lib/ui/Stars.svelte";
  import ReviewList from "./ReviewList.svelte";
  import { minimumSeconds, stateOf, type Summary } from "./calls.browser.ts";
  import { tenths } from "../../lib/words/together.ts";

  let {
    data,
    refresh,
    onall,
    onback,
    onkeep,
    startWriting = false,
  }: {
    /** For the catalogue: opens on the form. */ startWriting?: boolean;
    data?: Summary | null;
    refresh?: () => Promise<Summary>;
    onall: () => void;
    onback: () => void;
    onkeep: () => void;
  } = $props();
  const words = getWords(),
    w = pickReviewWords(words.locale);
  let current = $derived(data);
  let writing = $state(untrack(() => startWriting));
  let notice = $state("");
  let loader: ReturnType<typeof startLoad> | undefined;
  function load(message = "") {
    writing = false;
    notice = message;
    if (!refresh) return;
    current = undefined;
    loader?.stop();
    const request = refresh;
    let result: Summary;
    loader = startLoad(async () => {
      result = await request();
      return result.score.count ? "some" : "none";
    });
    loader.machine.subscribe(state => {
      if (state === "failed") current = null;
      if (state === "ready" || state === "empty") current = result;
    });
  }
  onMount(() => {
    if (refresh) load();
    return () => loader?.stop();
  });
</script>

<section
  data-reviews-glance
  data-state={current ? stateOf(current) : current === null ? "failed" : "loading"}
  data-mine={!!current?.mine}
>
  <header>
    <IconButton
      icon="back"
      size="small"
      label={words.common.back}
      onclick={() => (writing ? (writing = false) : onback())}
    />
    <h2>{writing ? (current?.mine ? w.change : w.write) : w.title}</h2>
  </header>
  {#if current && writing}<ReviewForm data={current} ondone={load} {onkeep} />
  {:else}
    <div class="middle">
      {#if current}
        {#if current.score.count}
          {@const score = current.score}
          <div class="sum">
            {#if score.mean !== null}
              <strong>{tenths(score.mean, words.locale)}</strong><Stars value={score.mean} />
              {#if score.mean >= 4.5}<b>{w.loved}</b>{/if}
            {:else}<b>{w.noScore}</b>{/if}
            <span>{w.count(score.count)}</span>
            {#if score.tellAFriend !== null}<span>{w.recommend(score.tellAFriend)}</span>{/if}
          </div>
        {/if}
        <ReviewList data={current} mode="glance" />
        {#if !current.maker && current.seconds < minimumSeconds}<p data-state="cant-yet">
            {w.wait(Math.ceil((minimumSeconds - current.seconds) / 60))}
          </p>{/if}
      {:else if current === null}<p>{w.loadFailed}</p>
        <Button onclick={() => load()}>{words.common.tryAgain}</Button>
      {:else}<Spinner />{/if}
    </div>
    {#if current}
      <div class="actions">
        <Button variant="quiet" onclick={onall}>{w.all}</Button>
        {#if !current.maker && current.seconds >= minimumSeconds}
          <Button variant="quiet" onclick={() => (writing = true)}>
            {#if current.mine}<span class="long">{w.change}</span><span class="short">
                {w.changeShort}
              </span>{:else}{w.write}{/if}
          </Button>
        {/if}
      </div>
    {/if}
    <Button wide data-pad-first="" onclick={onkeep}><Icon name="play" filled />{w.keepPlaying}</Button>
  {/if}
  {#if notice}<Toast message={notice} place="top" ongone={() => (notice = "")} />{/if}
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    overflow: hidden;
    min-height: 0;
    gap: var(--space-2);
  }
  header,
  .actions,
  section > :global(.button) {
    flex: none;
  }
  header,
  .sum,
  .actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .actions :global(button) {
    flex: 1;
    padding-inline: var(--space-2);
    font-size: var(--text-md);
  }
  .middle {
    flex: 1 1 auto;
    overflow: auto;
    min-height: 0;
    padding: var(--space-2);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-sm)/1 var(--font-display);
  }
  .sum {
    flex-wrap: wrap;
    margin-bottom: var(--space-3);
  }
  strong {
    font: var(--weight-strong) var(--title-lg)/1 var(--font-display);
  }
  /* Writing takes the whole screen on a phone and all its width sideways, so every question is there at once. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    :global(dialog[data-play-card][data-state="reviews"]:has([data-review-form])) {
      inset: 0;
      width: 100%;
      height: 100%;
      max-height: 100dvh;
      border-radius: var(--radius-none);
      padding: calc(var(--space-4) + var(--window-top)) var(--space-4) var(--space-4);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    :global(dialog[data-play-card][data-state="reviews"]:has([data-review-form])) {
      width: calc(100% - 2 * var(--gap));
    }
  }
  .short {
    display: none;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .short {
      display: inline;
    }
    .long {
      display: none;
    }
  }
</style>
