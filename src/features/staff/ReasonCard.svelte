<!-- The solid staff.html decision card (Xbox Game Pass confirm card): a call that needs a reason, or only a second look. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";

  let {
    title,
    lead,
    lines,
    warning,
    reasons,
    reason = $bindable(""),
    go,
    busyWord,
    problem,
    more,
    holdsWords,
    onpick,
    onclose,
  }: {
    title: string;
    lines: readonly string[];
    go: string;
    /** The first line, when one matters more than the rest. */
    lead?: string;
    /** Stays in view beside the button, however long the reasons are. */
    warning?: string;
    /** Left out when the call needs no reason. */
    reasons?: { value: string; title: string }[];
    /** The one that is picked. */
    reason?: string;
    /** Given while the answer is on its way, for a call that is sent with the card still open. */
    busyWord?: string;
    /** What went wrong, said over the button. */
    problem?: string;
    /** Anything else to fill in, under the reasons. */
    more?: Snippet;
    /** Something is typed in there. */
    holdsWords?: boolean;
    onpick: (reason: string) => void;
    onclose: () => void;
  } = $props();
  const stop = $props.id();
  let language = $state(false);
</script>

<Card
  open
  scrolls
  beside={!!reasons || !!more}
  look="solid"
  busy={!!busyWord}
  {holdsWords}
  {title}
  {onclose}
  onlanguage={() => (language = true)}
>
  {#if lead}<p><b>{lead}</b></p>{/if}
  {#each lines as line (line)}<p>{line}</p>{/each}
  {#if reasons}<ChoiceList label={title} choices={reasons} bind:value={reason} />{/if}
  {@render more?.()}
  {#snippet actions()}
    {#if warning}<p id={stop}>{warning}</p>{/if}
    {#if problem}<FieldError text={problem} />{/if}
    <Button
      wide
      aria-describedby={warning && stop}
      variant={reasons ? "danger" : "main"}
      state={busyWord ? "busy" : reasons && !reason ? "disabled" : "rest"}
      {busyWord}
      onclick={() => onpick(reason)}
    >
      {go}
    </Button>
  {/snippet}
</Card>
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  /* On a short sideways phone a box to type in is one line, so the reasons keep the height. */
  @media (max-height: 25rem) {
    :global(.card.beside .scrolls:has(.rk-choices) textarea) {
      height: var(--field-height);
    }
  }
  /* A card makes its lines faint. */
  b {
    color: var(--chalk);
    font-weight: var(--weight-strong);
  }
  p[id] {
    margin: 0;
    color: var(--coral);
    font: var(--weight-strong) var(--text-md) / var(--line-text) var(--font-text);
  }
</style>
