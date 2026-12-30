<!-- Follow, Following (components.md section 4). Saving shows the spinner; didn't save goes back and says so.
     Unfollowing shows a Toast with Undo, which the page owns. -->
<script lang="ts">
  import Spinner from "./Spinner.svelte";
  import Icon from "./Icon.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    following = false,
    state = "rest",
    overClip = false,
    onclick,
  }: { following?: boolean; state?: "rest" | "saving" | "failed"; overClip?: boolean; onclick?: () => void } = $props();
</script>

<button
  type="button"
  class="follow"
  class:rk-glass={overClip}
  class:on={following}
  aria-pressed={following}
  data-following={following}
  data-state={state}
  onclick={() => state !== "saving" && onclick?.()}
>
  {#if state === "saving"}<Spinner />{:else if following}<Icon name="check" size="small" />{/if}
  {state === "failed" ? words.common.tryAgain : following ? words.follow.following : words.follow.follow}
</button>

<style>
  .follow {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target-small);
    padding: 0 var(--space-4);
    border: 0;
    border-radius: var(--radius-field);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-md) / 1 var(--font-text);
    cursor: pointer;
    white-space: nowrap;
  }
  .follow:not(.rk-glass) {
    background: none;
    box-shadow: inset 0 0 0 var(--line) currentColor;
  }
  .follow.rk-glass {
    background: var(--glass-follow);
  }
  .on {
    color: var(--pay-light);
  }
  [data-state="failed"] {
    color: var(--coral);
  }
</style>
