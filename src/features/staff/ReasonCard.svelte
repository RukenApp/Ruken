<!-- The solid staff.html decision card (Xbox Game Pass confirm card): a call that needs a reason, or only a second look. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";

  let { title, lines, warning, reasons, go, busyWord, problem, more, onpick, onclose }: {
    title: string; lines: readonly string[]; go: string;
    /** Stays in view beside the button, however long the reasons are. */
    warning?: string;
    /** Left out when the call needs no reason. */
    reasons?: { value: string; title: string }[];
    /** Given while the answer is on its way, for a call that is sent with the card still open. */
    busyWord?: string;
    /** What went wrong, said over the button. */
    problem?: string;
    /** Anything else to fill in, under the reasons. */
    more?: Snippet;
    onpick: (reason: string) => void; onclose: () => void;
  } = $props();
  const stop = $props.id();
  let reason = $state(""), language = $state(false);
  /** The list would take the gamepad's left and right as up and down, and the button can stand beside it. */
  function across(event: KeyboardEvent): void {
    if (!event.isTrusted && /Left|Right/.test(event.key)) event.stopPropagation();
  }
</script>

<Card open scrolls beside={!!reasons} look="solid" busy={!!busyWord} {title} {onclose} onlanguage={() => language = true}>
  {#each lines as line (line)}<p>{line}</p>{/each}
  {#if reasons}<div class="reasons" role="presentation" onkeydowncapture={across}><ChoiceList label={title} choices={reasons} bind:value={reason} /></div>{/if}
  {@render more?.()}
  {#snippet actions()}
    {#if warning}<p id={stop}>{warning}</p>{/if}
    {#if problem}<p role="alert">{problem}</p>{/if}
    <Button wide aria-describedby={warning && stop} variant={reasons ? "danger" : "main"} state={busyWord ? "busy" : reasons && !reason ? "disabled" : "rest"} {busyWord} onclick={() => onpick(reason)}>{go}</Button>
  {/snippet}
</Card>
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  /* Reasons past the foot fade out there, so a person sees that more follow. The last one has the same room under it. */
  :global(.card .body:has(.reasons)) { padding-bottom: var(--space-5); scroll-padding-bottom: var(--space-5); mask-image: linear-gradient(to top, transparent, var(--chalk) var(--space-5)); }
  /* On a short sideways phone a box to type in is one line, so the reasons keep the height. */
  @media (max-height: 25rem) { :global(.card .body:has(.reasons) textarea) { height: var(--field-height); min-height: var(--field-height); } }
  /* Beside the list, wide enough that the warning and the gamepad's hints stay under Close and inside the card. */
  :global(.card.beside:has(.reasons)) { --card-beside-actions: 18.75rem; }
  p[id] { margin: 0; color: var(--coral); font: var(--weight-strong) var(--text-md) / var(--line-text) var(--font-text); }
</style>
