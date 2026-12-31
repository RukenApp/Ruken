<!-- Your own things alone, for someone who has no page of their own to put them on yet. -->
<script lang="ts">
  import NameButton from "../../lib/ui/NameButton.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import OwnLibrary from "./OwnLibrary.svelte";
  import { visit as navigate, words, type Home } from "./controls.svelte.ts";

  let {
    visit = navigate,
    name,
    onswitch,
    ...home
  }: Home & {
    visit?: (path: string) => void;
    /** The studio they use Ruken as. */ name?: string;
    /** Opens the list of accounts they may use Ruken as. */ onswitch?: (near: { x: number; y: number }) => void;
  } = $props();
  const w = words(),
    settings = getWords();
  const lists = (["saved", "liked", "reposts"] as const).filter(list => list !== "reposts" || !hides("reposts"));
</script>

<section>
  <header>
    <h1>{#if onswitch}<NameButton name={name ?? w.title} onpress={onswitch} />{:else}{name ?? w.title}{/if}</h1>
    <IconButton icon="gear" label={settings.feed.settings} onclick={() => visit("/settings")} />
  </header>
  <OwnLibrary {...home} {visit} />
  {#if !home.load}
    <div class="links">
      {#each lists as key (key)}<Row title={w.lists[key]} onclick={() => visit("/me/" + key)} />{/each}
    </div>
  {/if}
</section>

<style>
  section {
    max-width: calc(2 * var(--card-width-upright));
    margin: auto;
    display: grid;
    gap: var(--space-4);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h1 {
    margin: 0;
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--pg-font);
  }
  .links {
    background: var(--felt-raised);
    border-radius: var(--radius-box);
    padding: var(--space-2);
  }
</style>
