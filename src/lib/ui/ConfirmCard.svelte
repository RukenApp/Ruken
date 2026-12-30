<!-- A question on a card (components.md section 3): blue does the thing, the felt button keeps things as they are; a
     thing that can't be undone uses the red button. Leave without saving, Block, Take it off, Stop payday. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import FieldError from "./FieldError.svelte";

  let {
    open = $bindable(false),
    question,
    line,
    busyWord,
    error,
    yes,
    keep,
    danger = false,
    state = "rest",
    onyes,
    onclose,
  }: {
    open?: boolean;
    question: string;
    line?: string;
    busyWord?: string;
    error?: string;
    yes: string;
    keep: string;
    danger?: boolean;
    state?: "rest" | "busy" | "failed";
    onyes?: () => void;
    onclose?: () => void;
  } = $props();
</script>

<Card bind:open title={question} look="confirm" busy={state === "busy"} {onclose}>
  {#if line}<p>{line}</p>{/if}
  {#snippet actions()}
    {#if error}<div class="error"><FieldError text={error} /></div>{/if}
    <Button wide variant={danger ? "danger" : "main"} {state} {busyWord} onclick={onyes}>{yes}</Button>
    <Button
      wide
      variant="quiet"
      state={state === "busy" ? "disabled" : "rest"}
      data-pad-first=""
      onclick={() => (open = false)}
    >
      {keep}
    </Button>
  {/snippet}
</Card>

<style>
  .error {
    text-align: center;
  }
</style>
