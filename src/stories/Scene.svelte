<!-- A stand-in picture for the catalogue: a game's art or a clip's still, drawn from the palette so no picture file is
     needed. Pages pass real art; this is not part of the library. -->
<script lang="ts">
  let { tone = "moss", label }: { tone?: "moss" | "daylight" | "dusk" | "coral"; label?: string } = $props();
</script>

{#if label}<span class="scene {tone}" role="img" aria-label={label}></span>{:else}<span
    class="scene {tone}"
    aria-hidden="true"
  ></span>{/if}

<style>
  .scene {
    display: block;
    width: 100%;
    height: 100%;
    min-height: var(--space-6);
  }
  .moss {
    background: linear-gradient(160deg, var(--sage), var(--felt-deep));
  }
  .daylight {
    background: linear-gradient(160deg, var(--pay-light), var(--pay));
  }
  .dusk {
    background: linear-gradient(160deg, var(--lilac), var(--felt-deep));
  }
  .coral {
    background: linear-gradient(160deg, var(--coral), var(--lilac));
  }
</style>
