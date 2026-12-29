<!-- Everything inside speaks one language: its words are set once, as this begins. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { pickWords } from "../words/index.ts";
  import { setWords } from "./words.ts";

  let { language, children }: { language: string; children: Snippet } = $props();
  // svelte-ignore state_referenced_locally
  setWords(pickWords(language));
</script>

{@render children()}
