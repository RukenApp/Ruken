<!-- A row of small filters or tags; one or many can be on (components.md section 4). Reference: Game Pass filters. -->
<script lang="ts">
  import { ToggleGroup } from "bits-ui";

  let {
    chips,
    value = $bindable(),
    many = false,
    onpick,
    label,
  }: {
    chips: { value: string; label: string }[];
    value: string[];
    many?: boolean;
    onpick?: (id: string) => void;
    label: string;
  } = $props();

  // One chip at a time is a single group; Bits UI gives it a string, the block always speaks in lists.
  function pick(next: string): void {
    const id = next || (onpick ? value[0] : undefined);
    value = id ? [id] : [];
    if (id) onpick?.(id);
  }
</script>

{#if many}
  <ToggleGroup.Root
    type="multiple"
    bind:value
    class="rk-chips"
    aria-label={label}
    data-state={value.join(" ") || "none"}
  >
    {#each chips as chip (chip.value)}<ToggleGroup.Item value={chip.value} class="rk-chip">
        {chip.label}
      </ToggleGroup.Item>{/each}
  </ToggleGroup.Root>
{:else}
  <ToggleGroup.Root
    type="single"
    bind:value={() => value[0] ?? "", pick}
    class="rk-chips"
    aria-label={label}
    data-state={value[0] || "none"}
  >
    {#each chips as chip (chip.value)}<ToggleGroup.Item value={chip.value} class="rk-chip">
        {chip.label}
      </ToggleGroup.Item>{/each}
  </ToggleGroup.Root>
{/if}

<style>
  :global(.rk-chips) {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  :global(.rk-chip) {
    min-height: var(--target-small);
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-chip);
    background: var(--pg-card);
    color: var(--pg-text);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    cursor: pointer;
  }
  :global(.rk-chip[data-state="on"]) {
    background: var(--pg-text);
    color: var(--pg-card);
  }
</style>
