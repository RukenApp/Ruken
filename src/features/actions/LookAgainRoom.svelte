<!-- "Ask us to look again" under a thing that is down or refused. The button comes after the page, once its script is here and
     the server said they can ask. Its room is there from the start, so what is under it never moves as it is pressed. -->
<script lang="ts">
  import type { AppealKind } from "./appeals.ts";
  import { loadLookAgain } from "./load.ts";

  let { kind, id, label, sample }: { kind: AppealKind; id?: string; label?: string; sample?: string } = $props();
</script>

<div>
  {#await loadLookAgain() then LookAgain}<LookAgain
      {kind}
      {id}
      {label}
      known={sample ? "open" : undefined}
      sample={sample ? { open: true, typed: sample } : undefined}
    />{/await}
</div>

<style>
  div {
    min-height: var(--target-small);
  }
</style>
