<!-- What is inside, with the features ruken.io keeps out of sight off: a page learns them from the root layout's data. Not part of the library. -->
<script lang="ts">
  import { onDestroy, type Snippet } from "svelte";
  import { page } from "$app/state";
  import { HIDDEN, HIDDEN_NAMES } from "../lib/hidden.ts";

  let { children }: { children: Snippet } = $props();
  Object.assign(page, { data: { hides: HIDDEN_NAMES.filter(name => HIDDEN[name]) } });
  onDestroy(() => Object.assign(page, { data: {} }));
</script>

{@render children()}
