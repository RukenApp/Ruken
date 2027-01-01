<!-- The name on your own page, which opens the list of accounts you may use Ruken as: Instagram, the name with an arrow. It says where it
     stands, so that on a computer the list opens beside it. -->
<script lang="ts">
  import { pickUsingWords } from "../words/using/index.ts";
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  let { name, onpress }: { name: string; onpress: (near: { x: number; y: number }) => void } = $props();
  const w = pickUsingWords(getWords().locale);

  function press(event: MouseEvent & { currentTarget: HTMLElement }) {
    const { right, top } = event.currentTarget.getBoundingClientRect();
    // Low on the screen, the list starts higher, so it all fits.
    onpress({ x: Math.min(right + 24, innerWidth - 480), y: Math.max(12, Math.min(top - 24, innerHeight * 0.35)) });
  }
</script>

<button type="button" aria-label={w.open(name)} aria-haspopup="dialog" onclick={press}>
  <span>{name}</span><Icon name="down" size="small" />
</button>

<style>
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    max-width: 100%;
    min-height: var(--target-small);
    padding: 0;
    border: 0;
    border-radius: var(--radius-field);
    background: none;
    color: inherit;
    font: inherit;
    text-align: inherit;
    cursor: pointer;
  }
  span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  button > :global(.icon) {
    flex: none;
  }
</style>
