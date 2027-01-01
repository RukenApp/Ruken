<!-- Each line of a game's language beside its English, and what players read there now. Reference: Xbox Game Pass's list of what is new. -->
<script lang="ts">
  import { getWords } from "../../lib/ui/words.ts";
  import { pickLanguagesWords } from "../../lib/words/gamelanguages/index.ts";
  import type { ListedLanguage } from "../checks/checks.browser.ts";

  let { name, code, lines }: ListedLanguage & { code: string } = $props();
  const spoken = pickLanguagesWords(getWords().locale).check;
</script>

<ul class="spoken">
  {#each lines as { from, to, was } (from)}
    <li>
      <small>{spoken.english}</small>
      <p lang="en">{from}</p>
      <small>{name}</small>
      <p lang={code} dir="auto"><b>{to}</b></p>
      {#if was !== null}<small>{spoken.now}</small>
        <p lang={code} dir="auto">{was}</p>{/if}
    </li>
  {/each}
</ul>

<style>
  .spoken {
    display: grid;
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    gap: var(--space-1);
  }
  li + li {
    padding-top: var(--space-4);
    border-top: var(--thin-line) solid var(--wash);
  }
  p {
    margin: 0;
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
</style>
