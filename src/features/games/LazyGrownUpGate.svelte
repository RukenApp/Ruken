<script lang="ts">
  import type { ComponentProps } from "svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import LazyCard from "./LazyCard.svelte";
  import { loadGrownUpGate } from "./load-gate.ts";

  let props: ComponentProps<Awaited<ReturnType<typeof loadGrownUpGate>>> = $props();
</script>

<LazyCard load={loadGrownUpGate} title={getWords().ageCheck.title} onclose={props.onclose}>
  {#snippet children(GrownUpGate)}<GrownUpGate {...props} />{/snippet}
</LazyCard>
