<!-- The tick box that picks one thing in a staff list, for the row of buttons under it. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";

  let {
    on,
    disabled,
    about,
    onclick,
  }: {
    on: boolean;
    disabled: boolean;
    /** The id of what says which one it is. */ about: string;
    onclick: () => void;
  } = $props();
  const { queue: w } = pickStaffWords(getWords().locale);
</script>

<button type="button" class="pick" aria-pressed={on} aria-label={w.pick} aria-describedby={about} {disabled} {onclick}>
  <span>
    {#if on}<Icon name="check" size="small" />{/if}
  </span>
</button>

<style>
  .pick {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--target);
    height: var(--target);
    padding: 0;
    border: 0;
    border-radius: var(--radius-field);
    background: none;
    color: var(--chalk);
    cursor: pointer;
  }
  span {
    display: grid;
    place-items: center;
    width: var(--space-6);
    height: var(--space-6);
    border: var(--line) solid var(--sage);
    border-radius: var(--radius-box);
  }
  [aria-pressed="true"] span {
    border-color: var(--pay-light);
    background: var(--felt-deep);
    color: var(--pay-light);
  }
</style>
