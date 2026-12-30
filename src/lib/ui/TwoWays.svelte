<!-- Two ways to do the same thing, one picked: Phone or Email over the box it changes (components.md section 5). A dark
     track, and the picked half white. Reference: Instagram's sign-up. -->
<script lang="ts" generics="Way extends string">
  let {
    label,
    ways,
    value = $bindable(),
    onchange,
  }: {
    label: string;
    ways: readonly [{ value: Way; label: string }, { value: Way; label: string }];
    value: Way;
    onchange?: (value: Way) => void;
  } = $props();
</script>

<div class="ways" role="group" aria-label={label} data-state={value}>
  {#each ways as way (way.value)}
    <button
      type="button"
      aria-pressed={way.value === value}
      onclick={() => {
        if (way.value === value) return;
        value = way.value;
        onchange?.(value);
      }}
    >
      {way.label}
    </button>
  {/each}
</div>

<style>
  .ways {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-1);
    padding: var(--space-1);
    border-radius: var(--radius-button);
    background: var(--felt-deep);
  }
  button {
    min-height: var(--target-small);
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-small);
    background: none;
    color: var(--sage);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    cursor: pointer;
  }
  button[aria-pressed="true"] {
    background: var(--chalk);
    color: var(--felt-deep);
  }
</style>
