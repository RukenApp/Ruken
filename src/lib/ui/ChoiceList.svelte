<!-- Rows where one is picked, each a title and a line under it (components.md section 4), with the same picked look
     as Tabs: felt-deep fill, pale blue words and a tick. -->
<script lang="ts">
  import { RadioGroup } from "bits-ui";
  import Icon from "./Icon.svelte";

  let {
    choices,
    value = $bindable(),
    label,
  }: {
    choices: {
      value: string;
      title: string;
      line?: string;
      /** Shows, and can't be picked. Its line says why. */ off?: boolean;
    }[];
    value: string;
    label: string;
  } = $props();

  // Down on the last choice and Up on the first leave the list, so keys and the gamepad (which offers its directions
  // as arrows) go on to what comes after it, such as a card's Send button. Bits would keep them inside.
  function leave(event: KeyboardEvent): void {
    // The rows go one way. Bits would take the gamepad's Left and Right along them too, and never reach a button beside.
    if (!event.isTrusted && (event.key === "ArrowLeft" || event.key === "ArrowRight")) return event.stopPropagation();
    const items = [
      ...(event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("[role=radio]:not([disabled])"),
    ];
    const at = items.indexOf(event.target as HTMLElement);
    const next = event.key === "ArrowDown" ? at + 1 : event.key === "ArrowUp" ? at - 1 : undefined;
    if (next === undefined) return;
    if (!items[next]) event.stopPropagation();
    // Once a choice is picked, a person's arrow key moves the pick along with the focus. The gamepad's arrows only move
    // the focus, and its A picks: else going down to the button would change the pick to the last choice.
    else if (!event.isTrusted) {
      event.stopPropagation();
      event.preventDefault();
      // After a tap or a click the browser would draw no ring, and A would pick a row nobody can see.
      items[next].focus({ focusVisible: true });
    }
  }
</script>

<RadioGroup.Root
  bind:value
  loop={false}
  onkeydowncapture={leave}
  class="rk-choices"
  aria-label={label}
  data-state={value || "none"}
>
  {#each choices as choice (choice.value)}
    <RadioGroup.Item value={choice.value} disabled={choice.off} class="rk-choice">
      {#snippet children({ checked })}
        <span class="words">
          <b>{choice.title}</b>{#if choice.line}<small>{choice.line}</small>{/if}
        </span>
        {#if checked}<Icon name="check" />{/if}
      {/snippet}
    </RadioGroup.Item>
  {/each}
</RadioGroup.Root>

<style>
  :global(.rk-choices) {
    display: grid;
    gap: var(--space-2);
  }
  :global(.rk-choice) {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--target);
    padding: var(--space-3) var(--space-4);
    border: 0;
    border-radius: var(--radius-field);
    background: var(--felt-raised);
    color: var(--chalk);
    text-align: left;
    cursor: pointer;
    font: var(--weight-text) var(--text-md) / var(--line-tight) var(--font-text);
  }
  :global(.rk-choice[data-state="checked"]) {
    background: var(--felt-deep);
    color: var(--pay-light);
  }
  :global(.rk-choice[data-disabled]) {
    background: none;
    color: var(--sage);
    cursor: default;
  }
  .words {
    flex: 1;
    display: grid;
    gap: var(--space-1);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  b {
    font-weight: var(--weight-strong);
  }
  small {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
