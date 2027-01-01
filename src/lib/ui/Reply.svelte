<!-- One reply in a talk (components.md section 6): face, name, words, when, with Like, Reply and Report. Your own
     reply gets Delete, which goes at once, like your own review (owner, 2026-12-06 02:48 UTC). Game page, Studio. -->
<script lang="ts">
  import Face from "./Face.svelte";
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    name,
    face,
    text,
    when,
    maker = false,
    likes = 0,
    liked = false,
    own = false,
    toLabel,
    hiddenLabel,
    changeLabel,
    onchange,
    closed = false,
    onlike,
    onreply,
    onreport,
    ondelete,
  }: {
    name: string;
    face?: string;
    text: string;
    when: string;
    maker?: boolean;
    likes?: number;
    liked?: boolean;
    own?: boolean;
    toLabel?: string;
    hiddenLabel?: string;
    changeLabel?: string;
    onchange?: () => void;
    closed?: boolean;
    onlike?: () => void;
    onreply?: () => void;
    onreport?: () => void;
    ondelete?: () => void;
  } = $props();
</script>

<article class="reply" data-state={own ? "own" : liked ? "liked" : "rest"}>
  <Face src={face} {name} size="small" />
  <div class="body">
    <p class="who">
      <b>{name}</b>{#if maker}<span class="maker">{words.talk.maker}</span>{/if}<span class="when">{when}</span>
    </p>
    {#if toLabel}<p class="to"><Icon name="reply" size="small" />{toLabel}</p>{/if}
    {#if text}<p class="words">{text}</p>{/if}
    {#if hiddenLabel}<b>{hiddenLabel}</b>{/if}
    <div class="foot">
      {#if !hiddenLabel}
        <button type="button" class:on={liked} aria-pressed={liked} onclick={onlike}>
          <Icon name="heart" size="small" filled={liked} />{words.talk.like}{#if likes > 0}<span>· {likes}</span>{/if}
        </button>
        {#if !closed}<button type="button" onclick={onreply}>
            <Icon name="reply" size="small" />{words.talk.reply}
          </button>{/if}
        {#if own && onchange}<button type="button" onclick={onchange}>
            <Icon name="edit" size="small" />{changeLabel}
          </button>{/if}
      {/if}
      {#if own}
        <button type="button" onclick={ondelete}><Icon name="bin" size="small" />{words.review.delete}</button>
      {:else}
        <button type="button" aria-label={words.talk.report} onclick={onreport}>
          <Icon name="flag" size="small" /><span class="report-word">{words.talk.report}</span>
        </button>
      {/if}
    </div>
  </div>
</article>

<style>
  .reply {
    display: flex;
    gap: var(--space-3);
    padding: var(--space-3) 0;
    border-top: var(--thin-line) solid var(--wash);
    color: var(--chalk);
  }
  .body {
    display: grid;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
  }
  p {
    margin: 0;
  }
  .who {
    overflow-wrap: anywhere;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    font: var(--weight-strong) var(--text-md) / 1.3 var(--font-text);
  }
  .maker {
    padding: 0 var(--space-2);
    border-radius: var(--radius-chip);
    background: var(--pay);
    font-size: var(--text-xs);
  }
  .when {
    color: var(--sage);
    font: var(--weight-text) var(--text-xs) / 1.3 var(--font-text);
  }
  .words {
    white-space: pre-wrap;
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    overflow-wrap: anywhere;
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-left: calc(var(--space-3) * -1);
  }
  .foot button {
    display: inline-flex;
    min-width: var(--target-small);
    justify-content: center;
    align-items: center;
    gap: var(--space-1);
    min-height: var(--target-small);
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-field);
    background: none;
    color: var(--sage);
    font: var(--weight-strong) var(--text-sm) / 1 var(--font-text);
    cursor: pointer;
  }
  .foot .on {
    color: var(--coral);
  }
  .to {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--pg-soft);
    font-size: var(--text-sm);
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .when {
      flex-basis: 100%;
    }
    .to ~ .foot .report-word {
      display: none;
    }
  }
</style>
