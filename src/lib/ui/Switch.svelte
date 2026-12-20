<!-- On or off, with a title and a line (components.md section 4). A switch saves at once through the Command machine:
     while it saves it shows Saving, and when it didn't save it goes back and says so. -->
<script lang="ts">
  import { Switch } from "bits-ui";
  import Spinner from "./Spinner.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    checked = $bindable(),
    title,
    line,
    state = "rest",
    onchange,
  }: { checked: boolean; title: string; line?: string; state?: "rest" | "saving" | "failed"; onchange?: (on: boolean) => void } = $props();
</script>

<!-- The block's root says on, off, saving or failed; inside it the whole row is the one control: its title and line
     press it too, as the mockups draw it. -->
<div class="rk-switch" data-state={state === "rest" ? (checked ? "on" : "off") : state}>
<Switch.Root bind:checked onCheckedChange={(on) => onchange?.(on)} disabled={state === "saving"} class="rk-switch-row">
  <span class="words">
    <b>{title}</b>
    {#if state === "failed"}<small class="bad">{words.common.didntSave}</small>{:else if line}<small>{line}</small>{/if}
  </span>
  {#if state === "saving"}<Spinner />{/if}
  <span class="track" aria-hidden="true"><Switch.Thumb class="rk-thumb" /></span>
</Switch.Root>
</div>

<style>
  :global(.rk-switch-row) { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); width: 100%; min-height: var(--target-big); padding: var(--space-2) 0; border: 0; background: none; color: var(--chalk); text-align: left; cursor: pointer; font: inherit; }
  :global(.rk-switch-row[data-disabled]) { cursor: progress; }
  .words { flex: 1 1 7rem; display: grid; gap: var(--space-1); font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text); }
  small { font-weight: var(--weight-text); color: var(--sage); }
  .bad { color: var(--wrong); }
  .track { position: relative; flex: none; width: var(--target); height: calc(var(--target) * 0.58); border-radius: var(--radius-button); background: var(--switch-off); }
  :global(.rk-switch-row[data-state="checked"]) .track { background: var(--pay); }
  :global(.rk-thumb) { position: absolute; top: 12%; left: 8%; width: 44%; height: 76%; border-radius: var(--radius-round); background: var(--chalk); transition: left var(--move-quick) var(--move-ease); }
  :global(.rk-switch-row[data-state="checked"] .rk-thumb) { left: 48%; }
</style>
