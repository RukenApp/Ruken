<!-- "Ask us to look again" (components.md section 3): empty → typed → sending → asked, or back to typed with a line
     when it didn't send or was refused. Opened from Studio when a game is sent back or didn't get in, a fan clip, or a tick. The
     copy never promises a time, or who looks: with one person on staff it is the same one. -->
<script lang="ts">
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import FieldError from "./FieldError.svelte";
  import TextArea from "./TextArea.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    open = $bindable(false),
    value = $bindable(""),
    now = "rest",
    line,
    askedLine,
    problem,
    stuck = false,
    onsend,
    onclose,
  }: {
    open?: boolean;
    value?: string;
    now?: "rest" | "sending" | "failed" | "asked";
    /** What is said over the box, and once it is sent, when a machine made the first call and any person may look. */
    line?: string;
    askedLine?: string;
    /** Why it was refused, when an answer came. The same press sent again would hear the same, so the button doesn't offer it. */
    problem?: string;
    /** Other words wouldn't be taken either, so there is nothing to send. */
    stuck?: boolean;
    onsend?: (why: string) => void;
    onclose?: () => void;
  } = $props();
  const a = words.appeal;
  const most = 500;
  const shown = $derived(
    now === "asked"
      ? "asked"
      : now === "sending"
        ? "sending"
        : now === "failed"
          ? "failed"
          : value.trim() === ""
            ? "empty"
            : "typed",
  );
  // The button that had the focus is off now, so the card takes it, as it does when it opens.
  let box = $state<HTMLElement>();
  $effect(() => {
    if (stuck) box?.closest("dialog")?.focus({ preventScroll: true });
  });
</script>

{#if now === "asked"}
  <Card bind:open title={a.asked} look="done" {onclose}>
    <p data-state={shown}>{askedLine ?? a.askedLine}</p>
    {#snippet actions()}<Button wide onclick={() => (open = false)}>{words.common.done}</Button>{/snippet}
  </Card>
{:else}
  <Card bind:open title={a.title} holdsWords={value.trim() !== ""} {onclose}>
    <div class="appeal" data-state={shown} bind:this={box}>
      <p>{line ?? a.line}</p>
      <TextArea label={a.why} bind:value {most} />
    </div>
    {#snippet actions()}
      <!-- Beside the button, so it is in sight on a short window while the box is not. -->
      {#if now === "failed"}<FieldError text={problem ?? words.share.didntSend} />{/if}
      <Button
        wide
        state={now === "sending"
          ? "busy"
          : now === "failed" && !problem
            ? "failed"
            : stuck || value.trim() === ""
              ? "disabled"
              : "rest"}
        busyWord={words.common.sending}
        onclick={() => onsend?.(value)}
      >
        {a.send}
      </Button>
    {/snippet}
  </Card>
{/if}

<style>
  .appeal {
    display: grid;
    gap: var(--space-3);
  }
  /* A short window holds the whole box over a two-line refusal and the button. */
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .appeal :global(textarea) {
      height: calc(var(--field-height) * 1.25);
      min-height: 0;
    }
  }
</style>
