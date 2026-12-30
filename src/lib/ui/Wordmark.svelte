<!-- "Ruken" in the title face (components.md section 2): glass ink over a clip, plain on a solid page. `short` is the
     one letter the computer's rail shows above its buttons. Reference: Game Pass (the frame). -->
<script lang="ts">
  import { getWords } from "./words.ts";

  const words = getWords();

  let { overClip = false, short = false }: { overClip?: boolean; short?: boolean } = $props();
</script>

<span
  role={short ? "img" : undefined}
  class="wordmark"
  class:glass={overClip}
  class:short
  data-state={overClip ? "over-clip" : "solid"}
  aria-label={short ? words.wordmark.name : undefined}
>
  {short ? words.wordmark.name.charAt(0) : words.wordmark.name}
</span>

<style>
  .wordmark {
    font: var(--weight-text) var(--title-sm) / 1 var(--font-display);
    letter-spacing: 0.01em;
    color: var(--chalk);
    white-space: nowrap;
  }
  .glass {
    text-shadow: var(--glass-ink);
  }
  .short {
    font-size: var(--title-lg);
  }
</style>
