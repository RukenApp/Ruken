<!-- Reporting something (components.md section 3): nothing picked → a reason picked → Something else opens a box →
     sending → Thanks, or back with a line when it didn't send. Where it fits, a switch hides the person or the game
     too. `what` shows the thing being reported (a reply, a review, a game) above the question. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import ChoiceList from "./ChoiceList.svelte";
  import FieldError from "./FieldError.svelte";
  import Switch from "./Switch.svelte";
  import TextArea from "./TextArea.svelte";
  import { getWords } from "./words.ts";

  const words = getWords();

  let {
    open = $bindable(false),
    title,
    reasons = words.report.reasons,
    picked = $bindable(""),
    other = $bindable(""),
    hide,
    hidden = $bindable(false),
    now = "rest",
    gone,
    what,
    onsend,
    onclose,
  }: {
    open?: boolean;
    title: string;
    reasons?: readonly string[];
    picked?: string;
    other?: string;
    /** The switch, where it fits: "Hide everything from Rosa" and its line. */
    hide?: { title: string; line: string };
    hidden?: boolean;
    now?: "rest" | "sending" | "failed" | "thanks";
    /** What the Thanks card adds when the switch was on: "You won't see anything from Rosa again." */
    gone?: string;
    what?: Snippet;
    onsend?: (report: { reason: string; other: string; hide: boolean }) => void;
    onclose?: () => void;
  } = $props();
  const r = words.report;
  // Once Something else has opened its box, the box stays while the card is open: flicking past it with the arrows
  // or the gamepad (which pick as they move) keeps what was typed.
  let otherOpen = $state(false);
  $effect(() => {
    if (picked === r.other) otherOpen = true;
  });
  const choices = $derived([...reasons, r.other].map((reason) => ({ value: reason, title: reason })));
  const shown = $derived(
    now === "rest" ? (picked === "" ? "nothing" : picked === r.other ? "something-else" : "picked") : now === "thanks" ? "thanks" : now,
  );
</script>

{#if now === "thanks"}
  <Card bind:open title={r.thanks} look="done" {onclose}>
    <p data-state={shown}>{hidden && gone ? `${r.soon} ${gone}` : r.soon}</p>
    {#snippet actions()}<Button wide onclick={() => (open = false)}>{words.common.done}</Button>{/snippet}
  </Card>
{:else}
  <Card bind:open {title} {onclose}>
    <div class="report" data-state={shown}>
      {#if what}<div class="what">{@render what()}</div>{/if}
      <p class="question">{r.question}</p>
      <ChoiceList label={r.question} {choices} bind:value={picked} />
      {#if otherOpen || picked === r.other}<TextArea label={r.otherLabel} bind:value={other} rows={2} />{/if}
      {#if hide}<Switch title={hide.title} line={hide.line} checked={hidden} onchange={(on) => (hidden = on)} />{/if}
      {#if now === "failed"}<FieldError text={r.didntSend} />{/if}
    </div>
    {#snippet actions()}
      <Button
        wide
        state={now === "sending" ? "busy" : now === "failed" ? "failed" : picked === "" ? "disabled" : "rest"}
        onclick={() => onsend?.({ reason: picked, other: picked === r.other ? other : "", hide: hidden })}>{picked === "" ? r.pickReason : r.send}</Button
      >
    {/snippet}
  </Card>
{/if}

<style>
  .report { display: grid; gap: var(--space-3); }
  .question { margin: 0; color: var(--sage); font: var(--weight-strong) var(--text-sm) / 1.3 var(--font-text); }
  .what { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3); border-radius: var(--radius-field); background: var(--felt-raised); }
</style>
