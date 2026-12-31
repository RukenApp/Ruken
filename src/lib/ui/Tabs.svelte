<!-- 2 to 5 equal parts, one picked (components.md section 4). The picked look: felt-deep fill, pale blue words and a
     tick after the word. The gamepad's shoulders step through them (`data-pad-tabs`). Reference: Game Pass. -->
<script lang="ts">
  import { Tabs } from "bits-ui";
  import Dot from "./Dot.svelte";
  import Icon from "./Icon.svelte";

  let {
    tabs,
    value = $bindable(),
    label,
    manual = false,
    overClip = false,
    onchange,
  }: {
    tabs: { value: string; label: string; unseen?: boolean; ariaLabel?: string }[];
    value: string;
    label: string;
    manual?: boolean;
    overClip?: boolean;
    onchange?: (value: string) => void;
  } = $props();
</script>

<Tabs.Root bind:value onValueChange={next => onchange?.(next)} activationMode={manual ? "manual" : "automatic"}>
  <Tabs.List
    class="rk-tabs {overClip ? 'rk-glass' : ''}"
    aria-label={label}
    data-pad-tabs=""
    data-state={value}
    style="--count: {tabs.length}"
  >
    {#each tabs as tab (tab.value)}
      <Tabs.Trigger value={tab.value} class="rk-tab" aria-label={tab.ariaLabel} data-new={tab.unseen || undefined}>
        <span>{tab.label}</span>{#if tab.unseen}<Dot kind="inbox" />{/if}{#if tab.value === value && !overClip}<Icon
            name="check"
            size="small"
          />{/if}
      </Tabs.Trigger>
    {/each}
  </Tabs.List>
</Tabs.Root>

<style>
  :global(.rk-tabs.rk-glass .rk-tab[data-new]) {
    padding: 0;
    gap: var(--space-1);
  }
  :global(.rk-tabs) {
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    gap: var(--space-1);
    padding: var(--space-1);
    border-radius: var(--radius-button);
    width: 100%;
    max-width: var(--card-width-upright);
  }
  :global(.rk-tabs:not(.rk-glass)) {
    background: var(--felt-raised);
  }
  :global(.rk-tab) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-height: var(--target-small);
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-small);
    background: none;
    color: var(--sage);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    cursor: pointer;
    white-space: nowrap;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    :global(.rk-tab) {
      padding: 0 var(--space-1);
      font-size: var(--text-sm);
    }
  }
  :global(.rk-tab[data-state="active"]) {
    background: var(--felt-deep);
    color: var(--pay-light);
  }
  :global(.rk-tabs.rk-glass) span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  :global(.rk-tabs.rk-glass) {
    background: var(--glass-tabs);
  }
  :global(.rk-tabs.rk-glass .rk-tab) {
    color: var(--chalk);
    min-height: var(--feed-tab-height);
    padding: 0;
    min-width: 0;
    font-size: var(--text-lg);
  }
  :global(.rk-tabs.rk-glass .rk-tab[data-state="active"]) {
    background: var(--tab-on);
    color: var(--felt-deep);
    text-shadow: none;
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    :global(.rk-tabs.rk-glass .rk-tab) {
      font-size: var(--feed-tab-small);
      padding: 0 var(--space-1);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape),
    (orientation: landscape) and (max-width: 44rem),
    (min-width: 37.5625rem) and (max-width: 44rem) {
    :global(.rk-tabs.rk-glass .rk-tab) {
      font-size: var(--text-sm);
    }
  }
  /* Other languages have longer words. Equal parts too, until one needs more of the row than its share, or a second row. Over a clip
     the row stays one row, so a name of two words may take two lines. */
  :global(.rk-tabs:not(.rk-glass):not(:lang(en))) {
    display: flex;
    flex-wrap: wrap;
  }
  :global(.rk-tab:not(:lang(en))) {
    flex: 1 1 0;
    min-width: min-content;
  }
  :global(.rk-tabs.rk-glass:not(:lang(en))) {
    grid-template-columns: repeat(var(--count), minmax(min-content, 1fr));
  }
  :global(.rk-tabs.rk-glass .rk-tab:not(:lang(en))) {
    min-width: 0;
    padding-inline: var(--thin-line);
    white-space: normal;
  }
  :global(.rk-tabs.rk-glass .rk-tab:not(:lang(en))) span {
    white-space: normal;
  }
</style>
