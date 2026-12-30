<!-- The bar that fills while Ruken or a game opens, or a file goes up (components.md section 7). -->
<script lang="ts">
  import { getWords } from "./words.ts";

  const words = getWords();

  let { value, label = words.progress.label }: { value: number; label?: string } = $props();
  const percent = $derived(Math.round(Math.min(1, Math.max(0, value)) * 100));
</script>

<span
  class="bar"
  role="progressbar"
  aria-label={label}
  aria-valuemin={0}
  aria-valuemax={100}
  aria-valuenow={percent}
  data-state={percent >= 100 ? "full" : "going"}
>
  <span class="fill" style:inline-size="{percent}%"></span>
</span>

<style>
  .bar {
    display: block;
    width: 100%;
    height: var(--space-2);
    overflow: hidden;
    border-radius: var(--radius-chip);
    background: var(--past);
  }
  .fill {
    display: block;
    height: 100%;
    border-radius: var(--radius-chip);
    background: var(--pay-light);
    transition: inline-size var(--move-quick) linear;
  }
</style>
