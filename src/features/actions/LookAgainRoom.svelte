<!-- "Ask us to look again" under a thing that is down or refused. The button comes after the page, once its script is here and
     the server said they can ask. Its room is there from the start, so what is under it never moves as it is pressed. -->
<script lang="ts">
  import type { AppealKind } from "./appeals.ts";

  let { kind, id }: { kind: AppealKind; id?: string } = $props();
</script>

<div>{#await import("./LookAgain.svelte") then { default: LookAgain }}<LookAgain {kind} {id} />{/await}</div>

<style>
  div { min-height: var(--target-small); }
</style>
