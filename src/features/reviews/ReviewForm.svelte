<!-- Steam reviews in an Xbox Game Pass card. Drafts live only in this tab. -->
<script module lang="ts">
  import { SvelteMap } from "svelte/reactivity";
  import type { ReviewInput } from "./calls.browser.ts";
  const drafts = new SvelteMap<string, ReviewInput>();
</script>

<script lang="ts">
  import { onDestroy, onMount, tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Stars from "../../lib/ui/Stars.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickReviewWords } from "../../lib/words/reviews/index.ts";
  import { LookAgainRoom } from "../actions/actions.browser.ts";
  import { minimumSeconds, mutation, save, type Summary } from "./calls.browser.ts";
  import { together } from "../../lib/words/together.ts";

  let {
    data,
    ondone,
    initial,
    onkeep,
  }: {
    data: Summary;
    /** In Play: goes back to the game. */ onkeep?: () => void;
    ondone: (message: string) => void;
    initial?: "posting" | "deleting" | "failed" | "no-stars" | "starred";
  } = $props();
  const words = getWords(),
    w = pickReviewWords(words.locale);
  const { mine, seconds, draftKey } = untrack(() => data);
  const key = draftKey && draftKey + ":" + (mine?.id ?? "");
  let stars = $state(untrack(() => mine?.stars ?? (initial && initial !== "no-stars" ? 4 : 0)));
  let tellAFriend = $state(mine?.tellAFriend ?? null);
  let text = $state(mine?.words ?? "");
  let showsPlayed = $state(mine?.showsPlayed ?? true);
  let phase = $state<string>(untrack(() => (initial === "starred" ? "" : (initial ?? ""))));
  const busy = $derived(phase === "posting" || phase === "deleting");
  const wait = Math.ceil((minimumSeconds - seconds) / 60);
  const formState = $derived(
    phase === "no-stars" && stars ? "starred" : phase || (mine ? "changing" : stars ? "starred" : "blank"),
  );
  const action = mutation();
  let saved = false;
  onDestroy(action.leave);
  onMount(() => {
    const draft = key && drafts.get(key);
    if (draft) {
      ({ stars, tellAFriend, showsPlayed } = draft);
      text = draft.words ?? "";
    }
    return () => {
      // Its words aren't here while it is hidden, so there is nothing to keep, and they are there again once it shows.
      if (key && !saved && !mine?.hidden) drafts.set(key, { stars, tellAFriend, showsPlayed, words: text });
    };
  });
  let how: HTMLElement | undefined = $state();
  /** The button stays in view while the page scrolls, so the stars may be out of sight when they are asked for. */
  async function askForStars() {
    phase = "no-stars";
    await tick();
    giveFocus(how?.querySelector<HTMLElement>('[role="radio"]'), { preventScroll: true });
    how?.scrollIntoView({ block: "center" });
  }
  function submit(remove = false) {
    if (busy) return;
    if (!remove && !stars) {
      void askForStars();
      return;
    }
    const input = remove ? null : { stars, tellAFriend, showsPlayed, words: text.trim() || null };
    phase = remove ? "deleting" : "posting";
    action.run(
      JSON.stringify(input),
      async id => (await save(data.slug, id, input)).ok,
      ok => {
        if (!ok) {
          phase = "failed";
          return;
        }
        saved = true;
        if (key) drafts.delete(key);
        ondone(remove ? w.deleted : mine ? w.saved : w.posted);
      },
    );
  }
</script>

<!-- On the game page each question has its own card and the button stays at the foot of the screen. In Play the questions
     scroll between the pause card's title and its buttons. -->
<section class={onkeep ? "play" : "page"} data-review-form data-state={data.maker || wait > 0 ? "cant-yet" : formState}>
  <div class="parts" inert={busy}>
    {#if data.maker || wait > 0}<p class="part">{data.maker ? w.makerNote : w.wait(wait)}</p>
    {:else if mine?.hidden === "checking"}<p class="part">{words.common.checking}</p>
    {:else if mine?.hidden}<div class="part">
        <p>{w.takenDown}</p>
        <LookAgainRoom kind="review" id={mine.id} />
      </div>
    {:else}
      <div class="part" bind:this={how}>
        <b>{w.how}</b>
        <Stars pick bind:value={stars} label={w.how} />
        <span aria-live="polite">{stars ? w.picked(words.stars.pick(stars), w.stars[stars - 1]!) : w.pick}</span>
        {#if phase === "no-stars" && !stars}<strong role="alert">{w.missing}</strong>{/if}
      </div>
      <div class="part">
        <b>{w.friend}</b>
        <div class="choices">
          {#each [true, false] as answer (answer)}
            <Button
              variant={tellAFriend === answer ? "main" : "quiet"}
              aria-pressed={tellAFriend === answer}
              onclick={() => (tellAFriend = tellAFriend === answer ? null : answer)}
            >
              {answer ? w.yes : w.no}
            </Button>
          {/each}
        </div>
      </div>
      <div class="part words">
        <TextArea
          hint={w.beKind}
          label={w.thought}
          placeholder={w.placeholder}
          bind:value={text}
          most={500}
          rows={onkeep ? 2 : 3}
        />
        <Switch title={w.show(w.time(seconds))} bind:checked={showsPlayed} />
      </div>
    {/if}
  </div>
  <!-- Over the pinned row, so the gamepad reads down through the page and ends on Save. -->
  {#if !onkeep}{@render remove()}{/if}
  <div class="foot">
    {#if phase === "failed"}<strong role="alert">
        {together(mine ? w.saveFailed : w.failed, w.checkConnection)}
      </strong>{/if}
    {#if !(data.maker || wait > 0 || mine?.hidden)}
      <Button
        wide
        data-waiting={!stars && !busy && phase !== "failed"}
        state={phase === "failed" ? "failed" : phase === "posting" ? "busy" : busy ? "disabled" : "rest"}
        onclick={() => submit()}
      >
        {mine ? w.save : w.post}
      </Button>
    {/if}
    {#if onkeep}
      <div class="links">
        <Button variant="link" data-pad-first="" onclick={onkeep}>{w.keepPlaying}</Button>
        {@render remove()}
      </div>
    {/if}
  </div>
</section>
{#snippet remove()}
  {#if mine && !data.maker}<Button
      variant="remove"
      state={phase === "deleting" ? "busy" : busy ? "disabled" : "rest"}
      onclick={() => submit(true)}
    >
      {w.remove}
    </Button>{/if}
{/snippet}

<style>
  section,
  .parts,
  .part,
  .foot {
    display: grid;
    gap: var(--space-3);
    grid-template-columns: minmax(0, 1fr);
  }
  section,
  .parts {
    gap: var(--space-4);
  }
  p {
    margin: 0;
  }
  /* What is pressed inside a card is the page's own colour, so it stands out from the card. */
  .page .part {
    --felt-raised: var(--pg-bg);
    --field-bg: var(--pg-bg);
    background: var(--pg-card);
    padding: var(--space-5);
    border-radius: var(--radius-tile);
  }
  .choices {
    display: grid;
    gap: var(--space-2);
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .page .foot {
    position: sticky;
    bottom: var(--pad-keys-up, 0);
    z-index: var(--layer-top);
    padding: var(--space-2) 0 var(--space-3);
    background: var(--pg-bg);
  }
  .foot > :global(.button) {
    min-height: var(--play-action);
    font-size: var(--play-action-text);
  }
  .foot > :global(.main[data-waiting="true"]) {
    background: var(--pay-off);
  }
  section > :global(.remove) {
    justify-self: center;
  }
  /* A control that takes the focus stops clear of the row over the foot of the screen. */
  .page .part :global(:is(button, textarea)) {
    scroll-margin-bottom: calc(var(--play-action) + var(--space-7));
  }
  [aria-live] {
    color: var(--sage);
  }
  [role="alert"] {
    color: var(--coral-light);
  }
  .play {
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    min-height: 0;
    gap: var(--space-2);
  }
  .play .parts {
    flex: 0 1 auto;
    min-height: 0;
    overflow: auto;
    align-content: start;
    gap: var(--space-3);
    margin: 0 calc(-1 * var(--space-2));
    padding: var(--space-2);
  }
  .play .part {
    gap: var(--space-2);
  }
  .play .foot {
    flex: none;
    margin-top: auto;
    gap: var(--space-1);
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-evenly;
  }
  .links :global(.button) {
    font-size: var(--text-md);
    text-decoration: none;
    min-height: var(--target-small);
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    .play {
      --star-tile: var(--target-small);
    }
    .play .choices :global(.button) {
      min-height: var(--target-small);
    }
    .play .parts {
      gap: var(--space-2);
    }
    .play .part {
      gap: var(--space-1);
    }
    .play :global(textarea) {
      min-height: var(--target-big);
    }
    .play :global([role="switch"]) {
      min-height: var(--target-small);
    }
  }
  /* Sideways: the stars and the friend on the left, the words on the right, and one row of buttons under them. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .page .foot {
      position: static;
    }
    .play .parts {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      column-gap: var(--space-6);
    }
    .play .words {
      grid-column: 2;
      grid-row: 1 / span 2;
    }
    .play .foot {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-items: center;
      column-gap: var(--space-6);
    }
    .play .foot strong {
      grid-column: 1 / -1;
    }
  }
</style>
