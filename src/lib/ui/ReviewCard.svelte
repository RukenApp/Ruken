<!-- One review (components.md section 6): face, name, stars, words, when, Helpful Yes and No, Report; the maker's
     answer under it; your own gets Change and Delete in place of Helpful and Report (a player deletes their own review
     at once, with no Undo: owner, 2026-12-06 01:30 UTC). Game page, Play, profile, Studio. -->
<script lang="ts">
  import Face from "./Face.svelte";
  import Icon from "./Icon.svelte";
  import Stars from "./Stars.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    name,
    face,
    stars,
    when,
    text,
    yes = 0,
    no,
    voted,
    answer,
    own = false,
    compact,
    hidden,
    helpfulState,
    onanswer,
    maker,
    onhelpful,
    onreport,
    onchange,
    ondelete,
  }: {
    name: string;
    face?: string;
    stars: number;
    /** "Played 2 hours · On 1.4 · 3 days ago": the page writes it. */
    when: string;
    text: string;
    yes?: number;
    no?: number;
    voted?: "yes" | "no";
    answer?: { who: string; face?: string; text: string; when: string };
    own?: boolean;
    compact?: boolean;
    hidden?: string;
    helpfulState?: string;
    onanswer?: () => void;
    maker?: string;
    onhelpful?: (vote: "yes" | "no") => void;
    onreport?: () => void;
    onchange?: () => void;
    ondelete?: () => void;
  } = $props();
</script>

<article class="review" data-state={own ? "own" : answer ? "answered" : "rest"}>
  <header class="top">
    {#if face}<Face src={face} {name} size="small" />{/if}
    <b>{own ? words.review.yours : name}</b>
    <Stars value={stars} />
  </header>
  <p class="when">{when}</p>
  {#if text || !hidden}<p class="words">{text}</p>{/if}
  {#if hidden}<strong>{hidden}</strong>{/if}
  {#if !compact}<div class="foot" data-state={helpfulState}>
      {#if own}
        {#if !hidden}<button type="button" class="chip" onclick={onchange}>
            <Icon name="edit" size="small" />{words.review.change}
          </button>{/if}
        <button type="button" class="chip" onclick={ondelete}>
          <Icon name="bin" size="small" />{words.review.delete}
        </button>
      {:else}
        <span class="ask">{words.review.helpful}</span>
        <button
          type="button"
          class="chip"
          class:on={voted === "yes"}
          aria-pressed={voted === "yes"}
          onclick={() => onhelpful?.("yes")}
        >
          {words.review.yes}{#if yes > 0}<span>· {yes}</span>{/if}
        </button>
        <button
          type="button"
          class="chip"
          class:on={voted === "no"}
          aria-pressed={voted === "no"}
          onclick={() => onhelpful?.("no")}
        >
          {words.review.no}{#if no}<span>· {no}</span>{/if}
        </button>
        <button type="button" class="report" onclick={onreport}>
          <Icon name="flag" size="small" />{words.review.report}
        </button>
      {/if}
    </div>{/if}
  {#if answer}
    <div class="answer">
      <header class="top">
        {#if answer.face}<Face src={answer.face} name={answer.who} size="small" />{/if}<b>
          {answer.who}
        </b>{#if maker}<span class="maker">{maker}</span>{/if}
      </header>
      <p class="when">{answer.when}</p>
      {#if answer.text}<p class="words">{answer.text}</p>{/if}
      {#if onanswer && !compact}<button type="button" class="report" onclick={onanswer}>
          <Icon name="flag" size="small" />{words.review.report}
        </button>{/if}
    </div>
  {/if}
</article>

<style>
  .review {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) 0;
    border-top: var(--thin-line) solid var(--wash);
    color: var(--chalk);
  }
  .top {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
  }
  .top b {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font: var(--weight-strong) var(--text-md) / 1.2 var(--font-text);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* A name is cut short, our own words aren't. */
  [data-state="own"] .top b {
    white-space: normal;
  }
  p {
    margin: 0;
  }
  .when {
    color: var(--sage);
    font: var(--weight-text) var(--text-xs) / 1.3 var(--font-text);
  }
  .words {
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    overflow-wrap: anywhere;
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .ask {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .chip,
  .report {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: var(--target-small);
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-field);
    background: var(--felt);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
    cursor: pointer;
  }
  .chip {
    min-width: var(--target-small);
    justify-content: center;
  }
  .chip.on {
    background: var(--chalk);
    color: var(--felt-deep);
  }
  .report {
    margin-left: auto;
    background: none;
    color: var(--sage);
  }
  .maker {
    padding: 0 var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--pay);
    color: var(--chalk);
    font-size: var(--text-xs);
  }
  :global([data-themed="true"]) .maker {
    background: var(--pg-main);
    color: var(--pg-card);
  }
  .answer {
    display: grid;
    gap: var(--space-2);
    margin-top: var(--space-1);
    padding: var(--space-3);
    border-radius: var(--radius-field);
    background: var(--felt);
  }
</style>
