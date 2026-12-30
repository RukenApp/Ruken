<!-- Steam's score breakdown in an Xbox Game Pass tile. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Stars from "../../lib/ui/Stars.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickReviewWords } from "../../lib/words/reviews/index.ts";
  import ReviewList from "./ReviewList.svelte";
  import { minimumSeconds, stateOf, type Summary } from "./reviews.browser.ts";
  import { tenths } from "../../lib/words/together.ts";

  let {
    data,
    full = false,
    soon,
    onall,
    onwrite,
    onsignin,
    ondeleted,
    retry,
  }: {
    data: Summary | null | undefined;
    full?: boolean;
    soon?: boolean;
    onall?: () => void;
    onwrite?: () => void;
    onsignin?: () => void;
    ondeleted?: () => void;
    retry?: () => void;
  } = $props();
  const words = getWords(),
    w = pickReviewWords(words.locale);
</script>

<div
  data-reviews-tile
  data-state={data ? stateOf(data) : data === null ? "failed" : "loading"}
  data-mine={!!data?.mine}
>
  {#snippet content()}
    {#if data}
      {@const score = data.score}
      <div class="score">
        <div>
          {#if score.mean !== null}
            <strong>{tenths(score.mean, words.locale)}</strong>
            <Stars value={score.mean} />
            {#if score.mean >= 4.5}<b>{w.loved}</b>{/if}
            {#if soon && score.playtestOnly}<b>{w.sort.playtest}</b>{/if}
            {#if score.tellAFriend !== null}<span>{w.recommend(score.tellAFriend)}</span>{/if}
          {:else}<b>{w.noScore}</b><span>{w.threshold}</span>{/if}
        </div>
        {#if score.mean !== null}
          <div class="bars">
            {#each score.bars as bar (bar.stars)}
              <div class="bar" aria-label={words.stars.pick(bar.stars)} role="group">
                {bar.stars}★<span><i style:width={bar.percent + "%"}></i></span>{bar.percent}%
              </div>
            {/each}
          </div>
        {/if}
      </div>
      {#key data}<ReviewList {data} mode={full ? "list" : "tile"} {onwrite} {onsignin} {ondeleted} />{/key}
      {#if !data.maker && !data.mine}
        {#if data.signedIn && data.seconds < minimumSeconds}
          <Button wide state="disabled">{w.write}</Button>
          <p data-state="cant-yet">{w.wait(Math.ceil((minimumSeconds - data.seconds) / 60))}</p>
        {:else}<Button wide onclick={data.signedIn ? onwrite : onsignin}>{w.write}</Button>{/if}
      {/if}
      {#if !full}<Button wide variant="quiet" onclick={onall}>
          {score.count ? w.allCount(score.count) : w.all}
        </Button>{/if}
    {:else if data === null}<p>{w.loadFailed}</p>
      <Button onclick={retry}>{words.common.tryAgain}</Button>
    {:else}<Spinner />{/if}
  {/snippet}
  {#if full}<section>{@render content()}</section>
  {:else}<Tile title={w.title}>{@render content()}</Tile>{/if}
</div>

<style>
  [data-reviews-tile] {
    min-width: 0;
  }
  section {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
    background: var(--pg-card);
    border-radius: var(--radius-tile);
  }
  .score {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-4);
  }
  .score > div {
    flex: 1;
    display: grid;
    gap: var(--space-1);
  }
  strong {
    font: var(--weight-strong) var(--title-lg)/1 var(--font-display);
  }
  .bars {
    max-width: var(--opening-bar);
    min-width: var(--rail-width);
  }
  .bar {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-sm);
  }
  .bar span,
  i {
    display: block;
    height: var(--space-2);
    border-radius: var(--radius-chip);
  }
  .bar span {
    flex: 1;
    background: var(--pg-bg);
  }
  i {
    background: var(--pg-accent);
  }
</style>
