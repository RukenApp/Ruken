<!-- Xbox Game Pass benefits. -->
<script lang="ts">
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickJoiningWords } from "../../lib/words/joining/index.ts";
  const w = pickJoiningWords(getWords().locale);
  const icons = ["games", "noads", "devices"] as const;
</script>

<ul data-state="ready">
  {#each icons as name (name)}
    <li><Icon {name} /><b>{w[name][0]}</b><small>{w[name][1]}</small></li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-2);
    grid-column: 1 / -1;
    margin: 0;
    padding: 0;
  }
  li {
    display: grid;
    gap: var(--space-2);
    align-content: start;
    padding: var(--space-4);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  li :global(svg) {
    color: var(--pay-light);
  }
  small {
    color: var(--sage);
  }
  @media (max-width: 37.5rem) {
    ul {
      grid-template-columns: 1fr;
    }
    li {
      grid-template-columns: auto 1fr;
    }
    li :global(svg) {
      grid-row: span 2;
    }
  }
</style>
