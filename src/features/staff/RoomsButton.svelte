<!-- The Rooms button in every staff top row (staff.html .kmenub): it slides the room list in below 1000 px, where the list
     does not show by itself. Outside the shell it draws nothing. -->
<script module lang="ts">
  export const ROOMS = Symbol("rooms");
  export interface RoomsShell {
    readonly open: boolean;
    show(button: HTMLElement): void;
  }
</script>

<script lang="ts">
  import { getContext } from "svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";

  const shell = getContext<RoomsShell | undefined>(ROOMS);
  const w = pickStaffWords(getWords().locale).shell;
</script>

{#if shell}
  <button
    type="button"
    aria-label={w.rooms}
    aria-expanded={shell.open}
    data-state={shell.open ? "open" : "closed"}
    onclick={event => shell.show(event.currentTarget)}
  >
    <Icon name="rooms" /><span aria-hidden="true">{w.rooms}</span>
  </button>
{/if}

<style>
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-width: var(--target);
    min-height: var(--target);
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-button);
    background: var(--felt-raised);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    cursor: pointer;
  }
  @media (max-width: 37.5rem) {
    button {
      padding: 0;
      border-radius: var(--radius-round);
    }
    span {
      display: none;
    }
  }
  @media (min-width: 62.5rem) {
    button {
      display: none;
    }
  }
</style>
