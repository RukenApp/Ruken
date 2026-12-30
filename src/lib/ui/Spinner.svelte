<!-- Always inside a button or a tile, and always ends in a result (spec section 9: no spinner without an end). -->
<script lang="ts">
  import { getWords } from "./words.ts";

  const words = getWords();
</script>

<span class="spinner" role="status" aria-label={words.common.loading} data-state="spinning"></span>

<style>
  .spinner {
    display: inline-block;
    width: var(--icon-small);
    height: var(--icon-small);
    border-radius: var(--radius-round);
    border: var(--spin-line) solid var(--quiet-line);
    border-top-color: currentColor;
    corner-shape: var(--corner-round);
    animation: spin var(--move-spin) linear infinite;
    flex: none;
  }
  @keyframes spin {
    to {
      transform: rotate(1turn);
    }
  }
</style>
