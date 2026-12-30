<!-- Xbox Game Pass, studio.html#backp -->
<script lang="ts">
  import { untrack } from "svelte";
  import { page } from "$app/state";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickChangesWords } from "../../lib/words/changes/index.ts";
  import { post } from "./answers.ts";

  let {
    open = $bindable(false),
    slug,
    award,
    language,
    by,
    sample = "",
    onback,
  }: {
    open?: boolean;
    slug: string;
    /** The achievement it is about, by its id. */ award?: string;
    /** Or the language, by its code. With neither, it is the game itself. */ language?: string;
    /** Whose change it is. Null once they left the team. */ by: string | null;
    /** For the catalogue: what is typed. */ sample?: string;
    onback: () => void;
  } = $props();
  const MOST = 300;
  const w = pickChangesWords(getWords().locale);
  let words = $state(untrack(() => sample)),
    busy = $state(false),
    problem = $state("");
  /** This team sends no notes, so there is nothing to write. */
  const quiet = $derived(!!page.data.quiet);
  const letters = $derived([...words.trim()].length);
  $effect(() => {
    void words;
    problem = "";
  });
  async function send() {
    if (busy) return;
    if (!quiet && (!letters || letters > MOST)) {
      problem = letters ? w.wrong.long : w.wrong.why;
      return;
    }
    busy = true;
    try {
      await post(`/api/make/${slug}/ok`, { say: "back", words, award, language }, w.page.failed);
      words = "";
      open = false;
      onback();
    } catch (e) {
      problem = e instanceof Error ? e.message : w.page.failed;
    }
    busy = false;
  }
</script>

<Card bind:open title={w.sendBack.title(by)} {busy} holdsWords={!!words.trim()}>
  <p>{quiet ? w.sendBack.quiet : w.sendBack.line(by)}</p>
  {#if !quiet}<div inert={busy}>
      <TextArea label={w.sendBack.label} bind:value={words} rows={3} hint={w.sendBack.letters(letters, MOST)} />
    </div>{/if}
  {#snippet actions()}
    {#if problem}<FieldError text={problem} />{/if}
    <Button wide state={busy ? "busy" : "rest"} busyWord={w.sendBack.busy} onclick={send}>{w.sendBack.yes}</Button>
  {/snippet}
</Card>
