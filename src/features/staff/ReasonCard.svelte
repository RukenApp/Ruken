<!-- The solid staff.html decision card (Xbox Game Pass confirm card): a call that needs a reason, or only a second look. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";

  let { title, lines, reasons, go, onpick, onclose }: {
    title: string; lines: readonly string[]; go: string;
    /** Left out when the call needs no reason. */
    reasons?: { value: string; title: string }[];
    onpick: (reason: string) => void; onclose: () => void;
  } = $props();
  let reason = $state(""), language = $state(false);
</script>

<Card open scrolls look="solid" {title} {onclose} onlanguage={() => language = true}>
  {#each lines as line (line)}<p>{line}</p>{/each}
  {#if reasons}<ChoiceList label={title} choices={reasons} bind:value={reason} />{/if}
  {#snippet actions()}
    <Button wide variant={reasons ? "danger" : "main"} state={reasons && !reason ? "disabled" : "rest"} onclick={() => onpick(reason)}>{go}</Button>
  {/snippet}
</Card>
{#if language}<LanguagePicker bind:open={language} />{/if}
