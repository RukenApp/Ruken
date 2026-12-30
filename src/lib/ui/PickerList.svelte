<!-- Our own scrolling list with a search on top, never the device's (components.md section 5): a country, a state or
     province, a language or a year. The page passes the choices; the picked one carries a tick. -->
<script lang="ts">
  import { tick } from "svelte";
  import LoadMore from "./LoadMore.svelte";
  import Icon from "./Icon.svelte";
  import SearchField from "./SearchField.svelte";
  import { getWords } from "./words.ts";
  import { giveFocus } from "./give-focus.ts";

  const words = getWords();

  let {
    label,
    choices,
    picked = $bindable(),
    search = true,
    pageSize = Infinity,
    onpick,
  }: {
    label: string;
    choices: { value: string; label: string; aside?: string }[];
    picked?: string;
    search?: boolean;
    pageSize?: number;
    onpick?: (value: string) => void;
  } = $props();

  let looking = $state("");
  const shown = $derived(
    looking.trim() === ""
      ? choices
      : choices.filter(choice => choice.label.toLowerCase().includes(looking.trim().toLowerCase())),
  );
  // Up and down step through the search box and the choices, scrolling the next one into view, so keys and the
  // gamepad (which offers its directions as arrow keys first) reach a choice scrolled out of the list.
  let pages = $state(1);
  const count = $derived(pageSize * pages);
  async function more() {
    const start = count;
    pages++;
    await tick();
    giveFocus(root?.querySelectorAll<HTMLElement>(".choice")[start]);
  }
  let root: HTMLElement | undefined = $state();
  const step = (event: KeyboardEvent) => {
    if ((event.key !== "ArrowDown" && event.key !== "ArrowUp") || root === undefined) return;
    const stops = [...root.querySelectorAll<HTMLElement>("input, .choice")];
    const at = stops.indexOf(document.activeElement as HTMLElement);
    const next = stops[at + (event.key === "ArrowDown" ? 1 : -1)];
    if (at < 0 || next === undefined) return;
    event.preventDefault();
    next.focus();
    next.scrollIntoView({ block: "nearest" });
  };
  const pick = (value: string) => {
    picked = value;
    onpick?.(value);
  };
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (the keys belong to the buttons and the box inside it) -->
<div class="picker" bind:this={root} onkeydown={step} data-state={picked === undefined ? "none" : "picked"}>
  {#if search}<SearchField
      label={words.field.searchList}
      placeholder={words.field.searchList}
      bind:value={looking}
      search={shown.length === 0 ? "nothing" : "idle"}
    />{/if}
  <ul class="list" aria-label={label}>
    {#each shown.slice(0, count) as choice (choice.value)}
      <li>
        <button
          class="choice"
          class:on={choice.value === picked}
          type="button"
          aria-pressed={choice.value === picked}
          onclick={() => pick(choice.value)}
        >
          <span class="name">{choice.label}</span>
          {#if choice.aside}<span class="aside">{choice.aside}</span>{/if}
          {#if choice.value === picked}<Icon name="check" size="small" />{/if}
        </button>
      </li>
    {/each}
    {#if shown.length > count}<li><LoadMore onmore={more} /></li>{/if}
  </ul>
</div>

<style>
  .picker {
    display: grid;
    gap: var(--space-3);
    width: 100%;
  }
  .list {
    display: grid;
    gap: var(--space-1);
    max-height: var(--list-height);
    margin: 0;
    padding: var(--space-2);
    scroll-padding-block: var(--space-2);
    overflow: auto;
    list-style: none;
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  .choice {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: var(--target-small);
    padding: 0 var(--space-3);
    border: 0;
    border-radius: var(--radius-chip);
    background: none;
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    text-align: left;
    cursor: pointer;
  }
  .name {
    flex: 1;
  }
  .aside {
    color: var(--sage);
    font-weight: var(--weight-text);
  }
  .on {
    background: var(--felt-deep);
    color: var(--pay-light);
  }
</style>
