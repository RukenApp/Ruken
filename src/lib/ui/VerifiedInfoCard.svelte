<!-- What a tick means (components.md section 3): a maker's round seal, a studio's square, or no tick yet with how to
     ask for one. Opened by tapping a VerifiedTick on a profile or in Studio. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import VerifiedTick from "./VerifiedTick.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    open = $bindable(false),
    kind,
    name,
    onhow,
    onclose,
  }: {
    open?: boolean;
    kind: "maker" | "studio" | "none";
    name: string;
    onhow?: () => void;
    onclose?: () => void;
  } = $props();
  const v = words.verifiedInfo;
</script>

<Card bind:open title={kind === "none" ? v.none : name} look="confirm" {onclose}>
  <div class="info" data-state={kind}>
    {#if kind !== "none"}<span class="tick"><VerifiedTick {kind} /></span>{/if}
    <p>{kind === "maker" ? v.makerLine(name) : kind === "studio" ? v.studioLine(name) : v.noneLine}</p>
    <p class="free">{v.free}</p>
  </div>
  {#snippet actions()}
    {#if kind === "none"}<Button wide onclick={onhow}>{v.how}</Button>{:else}<Button
        wide
        onclick={() => (open = false)}
      >
        {words.common.done}
      </Button>{/if}
  {/snippet}
</Card>

<style>
  .info {
    display: grid;
    justify-items: center;
    gap: var(--space-2);
    text-align: center;
  }
  .tick {
    display: grid;
    place-items: center;
  }
  .free {
    color: var(--sage);
  }
</style>
