<!-- Xbox Game Pass dialog, inbox.html#rptq and #rptd -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickGetHelpWords } from "../../lib/words/gethelp/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { retryableSend } from "./request.ts";

  let {
    to,
    title,
    sent,
    reported,
    failed = false,
    onclose,
    onsent,
  }: {
    /** The address that takes it, what the button that opened this said, and what happens next. */
    to: string;
    title: string;
    sent: string;
    reported: boolean;
    failed?: boolean;
    onclose: () => void;
    onsent: () => void;
  } = $props();
  const copy = getWords(),
    w = pickGetHelpWords(copy.locale),
    r = w.report;
  const choices = Object.entries(r.reasons).map(([value, title]) => ({ value, title }));
  const post = retryableSend();
  let reason = $state(untrack(() => (failed ? "scam" : ""))),
    note = $state("");
  let failure = $state(untrack(() => failed)),
    busy = $state(false),
    language = $state(false);
  const size = $derived([...note.trim()].length);
  let closed = false;
  function close() {
    closed = true;
    onclose();
  }
  async function submit() {
    if (busy || !reason || size > 500) return;
    busy = true;
    failure = false;
    try {
      await post(to, { reason, note: note.trim() });
      if (!closed) onsent();
    } catch {
      failure = true;
    } finally {
      busy = false;
    }
  }
</script>

<Card
  open
  look="solid"
  title={reported ? r.thanks : title}
  onclose={close}
  onlanguage={() => (language = true)}
  holdsWords={!reported && !!note.trim()}
>
  {#if reported}<p role="status">{sent}</p>
  {:else}
    <div class="help-report" inert={busy}>
      <p>{r.title}</p>
      <ChoiceList label={r.title} {choices} bind:value={reason} />
      <TextArea
        label={r.note}
        bind:value={note}
        rows={2}
        error={size > 500 ? copy.field.count(size, 500) : undefined}
      />
    </div>
  {/if}
  {#snippet actions()}
    {#if reported}<Button wide onclick={onclose}>{w.done}</Button>
    {:else}
      {#if failure}<p role="alert">{w.failed}</p>{/if}
      <Button
        wide
        onclick={submit}
        busyWord={w.sending}
        state={busy ? "busy" : !reason || size > 500 ? "disabled" : "rest"}
      >
        {failure ? w.retry : r.send}
      </Button>
    {/if}
  {/snippet}
</Card>
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .help-report {
    display: grid;
    gap: var(--space-3);
  }
  :global(.card .body:has(.help-report)) {
    min-height: 0;
    overflow: auto;
    scroll-padding-block: var(--space-2);
    padding: var(--space-2);
    margin: calc(-1 * var(--space-2));
  }
  [role="alert"] {
    margin: 0;
    color: var(--wrong);
  }
</style>
