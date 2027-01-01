<!-- Game Pass activity row. The library Row stays passive inside the one destination. A strike has none, and offers to ask us to
     look again under it. Our message to someone who may need help is read right here, with the help line one tap away. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import Row from "../../lib/ui/Row.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import { loadLookAgain } from "../actions/actions.browser.ts";
  import { pickUsingWords } from "../../lib/words/using/index.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import Button from "../../lib/ui/Button.svelte";
  import type { notice } from "./rows.ts";

  let {
    item,
    fresh,
    follow,
  }: {
    item: ReturnType<typeof notice>;
    fresh: boolean;
    /** On who follows them: following back, and taking it back. */
    follow?: { on: boolean; phase: "rest" | "saving"; tap: () => void };
  } = $props();
  const words = getWords(),
    { followBack } = pickUsingWords(words.locale);
</script>

{#snippet face()}<Face name={item.name} src={item.photo} />{/snippet}
{#snippet quote()}{item.quote}{/snippet}
{#snippet care()}
  <span class="care">
    {#each item.care! as line (line)}<span>{line}</span>{/each}
    <span class="lines">
      <a href="tel:{item.help!.callTo}">{item.help!.call}</a>{#if item.help!.textTo}<a href="sms:{item.help!.textTo}">
          {item.help!.text}
        </a>{/if}
    </span>
  </span>
{/snippet}
{#snippet content()}
  <Row
    title={item.title}
    line={item.line}
    value={item.time}
    {fresh}
    icon={item.icon}
    picture={item.icon ? undefined : face}
    below={item.care ? care : item.quote ? quote : undefined}
  />
{/snippet}

<li tabindex="-1" class:follows={!!follow}>
  {#if item.href}
    <a
      class="rk-row"
      href={resolve(item.href as PathnameWithSearchOrHash)}
      onkeydown={event => {
        if (event.key === " ") {
          event.preventDefault();
          event.currentTarget.click();
        }
      }}
    >
      {@render content()}
    </a>
    {#if follow}<Button
        variant={follow.on ? "quiet" : "main"}
        state={follow.phase === "saving" ? "busy" : "rest"}
        busyWord={follow.on ? words.follow.following : followBack}
        aria-pressed={follow.on}
        aria-label={`${follow.on ? words.follow.following : followBack}: ${item.name}`}
        onclick={follow.tap}
      >
        {follow.on ? words.follow.following : followBack}
      </Button>{/if}
  {:else}
    <div class="still">{@render content()}</div>
    {#if item.strike}{#await loadLookAgain() then LookAgain}<LookAgain kind="strike" id={item.strike} />{/await}{/if}
  {/if}
</li>

<style>
  li,
  a {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-3)) var(--space-3);
  }
  a {
    display: block;
    padding-inline: var(--space-4);
    border-radius: var(--radius-tile);
    text-decoration: none;
  }
  li > a:first-child {
    margin-top: 0;
  }
  .still {
    padding-inline: var(--space-4);
    border-radius: var(--radius-tile);
    background: var(--pg-card);
  }
  /* Two things to press beside each other, so the card round them is the solid one. */
  .follows {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    padding-inline-end: var(--space-3);
    border-radius: var(--radius-tile);
    background: var(--row-bg, var(--pg-card));
  }
  .follows > a {
    background: none;
  }
  .follows > :global(.button) {
    max-width: 9.5rem;
    min-height: var(--target-small);
    padding: var(--space-2) var(--space-4);
    border-radius: var(--radius-field);
    font-size: var(--text-md);
  }
  .follows > :global(.button.quiet) {
    background: var(--pg-bg);
  }
  .care {
    display: grid;
    gap: var(--space-3);
    font-size: var(--text-md);
  }
  .lines {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
    gap: var(--space-3);
  }
  .lines a {
    display: grid;
    place-items: center;
    min-height: var(--target);
    padding: 0 var(--space-4);
    border-radius: var(--radius-button);
    background: var(--pay);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-lg) / var(--line-tight) var(--font-text);
  }
  li :global(.row) {
    padding: var(--space-3) 0;
    line-height: 1.3;
  }
  li :global([data-look-again]) {
    padding: 0 0 var(--space-3) calc(var(--face) + var(--space-3));
  }
  li :global(.pic) {
    align-self: start;
  }
  li :global(.below) {
    margin-top: var(--space-1);
    overflow-wrap: anywhere;
    font-size: var(--text-sm);
    line-height: var(--line-text);
  }
  li :global(.words) {
    grid-template-columns: minmax(0, 1fr);
  }
  li :global(.title) {
    align-items: baseline;
  }
  li :global(.dot) {
    corner-shape: var(--corner-round);
  }
  @media (min-width: 37.5625rem), (min-width: 30rem) and (orientation: landscape) {
    li :global(.row) {
      display: grid;
      grid-template-columns: var(--face) minmax(0, 1fr) auto;
      row-gap: var(--space-1);
    }
    li :global(.words) {
      display: contents;
    }
    li :global(.pic),
    li :global(.value) {
      grid-row: 1 / 3;
    }
    li :global(.value) {
      grid-column: 3;
    }
    li :global(.line) {
      grid-column: 2;
    }
    li :global(.words:not(:has(.line)) .title) {
      grid-row: 1 / 3;
      align-self: center;
    }
    li :global(.below) {
      grid-column: 2 / -1;
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    li :global(.row) {
      display: grid;
      grid-template-columns: var(--face) minmax(0, 1fr);
      row-gap: var(--space-1);
    }
    li :global(.value) {
      grid-column: 2;
      text-align: right;
    }
    .follows :global(.value) {
      text-align: start;
    }
  }
</style>
