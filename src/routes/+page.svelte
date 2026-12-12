<!-- The app arrives in slice 1. Until then the catalogue (Storybook) is what `pnpm build` makes. -->
<script lang="ts">
  import { pickWords } from "../lib/words/index.ts";

  const words = pickWords();
</script>

<p>{words.wordmark.name}</p>
