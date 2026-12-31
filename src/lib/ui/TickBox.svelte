<!-- Something a person says is true, with a box to tick (a legal notice needs each one said). When it is needed and
     isn't ticked, the line under it says so. States: off, on, wrong. Reference: Linktree. -->
<script lang="ts">
  import FieldError from "./FieldError.svelte";
  import Icon from "./Icon.svelte";

  let { checked = $bindable(false), label, error }: { checked?: boolean; label: string; error?: string } = $props();
  const id = $props.id();
  /** Enter ticks it too, as it presses everything else on Ruken. The browser would send the form. */
  function press(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (!event.repeat) event.currentTarget.click();
  }
</script>

<div data-state={error ? "wrong" : checked ? "on" : "off"}>
  <label>
    <input
      type="checkbox"
      bind:checked
      onkeydown={press}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-line` : undefined}
    />
    <span class="box rk-field" aria-hidden="true">
      {#if checked}<Icon name="check" size="small" />{/if}
    </span>
    <span>{label}</span>
  </label>
  {#if error}<FieldError id="{id}-line" text={error} />{/if}
</div>

<style>
  label {
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-3);
    align-items: start;
    min-height: var(--target);
    padding: var(--space-3) 0;
    border-radius: var(--radius-chip);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
    cursor: pointer;
  }
  /* The browser's own box takes the press and the keys, and the drawn one shows them. */
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }
  .box {
    display: grid;
    place-items: center;
    width: 1.625rem;
    height: 1.625rem;
    border-radius: var(--radius-chip);
  }
  input:checked + .box {
    background: var(--pay);
    color: var(--chalk);
  }
  [data-state="wrong"] .box {
    box-shadow: 0 0 0 var(--ring-width) var(--wrong);
  }
  label:has(:focus-visible) {
    outline: var(--ring-width) solid var(--ring);
    outline-offset: var(--ring-gap);
  }
</style>
