<!-- Instagram Reels end and signed-out tabs. -->
<script module lang="ts">
  type Message = { title: string; line: string };
  export type TabWords = {
    empty: Message;
    end: Message;
    back: string;
    sentBy?: string;
    remove?: string;
    removeLabel?: string;
    removed?: string;
  };
</script>

<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import type { TabKey } from "./tabs.ts";
  let {
    tab = "fresh",
    again,
    tabWords,
    empty,
    back,
    signin,
    make,
  }: {
    tabWords?: TabWords;
    empty?: boolean;
    back?: () => void;
    tab?: TabKey;
    again?: () => void;
    signin?: () => void;
    make?: () => void;
  } = $props();
  const words = getWords(),
    { end, signedOut } = words.feed;
</script>

<section
  data-state={tabWords
    ? empty
      ? "empty"
      : "end"
    : tab === "fresh"
      ? "end"
      : tab === "followed"
        ? "followedout"
        : "yourturnout"}
>
  <span>
    <Icon name={tab === "fresh" || (tabWords && !empty) ? "check" : tab === "your-turn" ? "share" : "you"} size="big" />
  </span>
  {#if tab === "fresh"}
    <h1>{end.title}</h1>
    <p>{end.line}</p>
    <Button data-pad-first="" onclick={again}>{end.again}</Button>
  {:else if tabWords}
    {@const message = empty ? tabWords.empty : tabWords.end}
    <h1>{message.title}</h1>
    <p>{message.line}</p>
    <Button data-pad-first="" onclick={back}>{tabWords.back}</Button>
  {:else}
    <h1>{signedOut[tab]}</h1>
    <p>{signedOut.line}</p>
    <Button data-pad-first="" onclick={signin}>{words.common.signIn}</Button>
    <Button variant="quiet" onclick={make}>{words.signInAsk.make}</Button>
  {/if}
</section>

<style>
  section {
    display: grid;
    justify-items: center;
    text-align: center;
    gap: var(--space-4);
    max-width: var(--card-width-upright);
  }
  span {
    display: grid;
    place-items: center;
    background: var(--felt-raised);
    color: var(--pay-light);
    width: var(--feed-end-icon);
    height: var(--feed-end-icon);
    border-radius: var(--radius-round);
    corner-shape: var(--corner-round);
  }
  section :global(.button) {
    width: min(100%, var(--feed-end-action));
  }
  h1 {
    font: var(--weight-text) var(--feed-end-title)/1.1 var(--font-display);
  }
  h1,
  p {
    margin: 0;
  }
  p {
    color: var(--sage);
    font: var(--weight-text) var(--text-lg)/var(--line-text) var(--font-text);
  }
  @media (max-height: 45rem) {
    section {
      gap: var(--space-2);
    }
    span {
      width: var(--menu-item);
      height: var(--menu-item);
    }
    p {
      font-size: var(--text-md);
    }
  }
  @media (max-height: 31.25rem) {
    section {
      gap: var(--space-1);
    }
    span {
      width: var(--target-small);
      height: var(--target-small);
    }
    section :global(.button) {
      min-height: var(--target-small);
    }
  }
  @media (max-height: 20rem) and (min-width: 30rem) and (orientation: landscape) {
    span {
      width: var(--face-small);
      height: var(--face-small);
    }
    span :global(.icon) {
      width: var(--icon);
      height: var(--icon);
    }
    p {
      font-size: var(--text-sm);
    }
  }
</style>
