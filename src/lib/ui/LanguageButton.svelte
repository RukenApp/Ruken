<!-- The globe (components.md section 2). Top right of a page, where wide rows show the word beside it; on a card it sits
     beside Close, the globe alone. It opens the LanguageCard, which the page owns. -->
<script lang="ts">
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    current = false,
    onCard = false,
    overClip = false,
    onclick,
  }: { current?: boolean; onCard?: boolean; overClip?: boolean; onclick?: (event: MouseEvent) => void } = $props();
</script>

<button
  class="lang"
  class:current
  class:card={onCard}
  class:rk-glass={overClip}
  type="button"
  aria-label={current ? words.language.button + " " + words.language.name : words.language.button}
  data-state={onCard ? "on-card" : "page"}
  {onclick}
>
  <Icon name="globe" size="small" /><span class="word" aria-hidden="true">
    {current ? words.language.name : words.language.button}
  </span>
</button>

<style>
  .lang {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    flex: none;
    min-width: var(--target);
    min-height: var(--target);
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-button);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    cursor: pointer;
  }
  .lang:not(.rk-glass) {
    background: var(--felt-raised);
  }
  .card {
    padding: 0;
    border-radius: var(--radius-round);
  }
  .card .word {
    display: none;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .lang:not(.current) {
      padding: 0;
      border-radius: var(--radius-round);
    }
    .lang:not(.current) .word {
      display: none;
    }
  }
  .current {
    font-size: var(--text-sm);
    min-height: var(--target-small);
    padding-inline: var(--space-3);
  }
</style>
