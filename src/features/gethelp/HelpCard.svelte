<!-- Xbox Game Pass game page, game.html#helpp -->
<script lang="ts">
  import { untrack } from "svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickGetHelpWords } from "../../lib/words/gethelp/index.ts";
  import { topics, readWords, type MessageChecks, type OfferedTopic } from "./rules.ts";
  import { destination, send } from "./request.ts";

  let {
    maker,
    slug,
    aiChecks = null,
    initial = {},
    onclose,
    onsent,
    onthread,
  }: {
    maker: string;
    slug: string;
    aiChecks?: MessageChecks | null;
    initial?: { topic?: OfferedTopic; words?: string; phase?: "sending" | "failed" | "sent" };
    onclose?: () => void;
    onsent?: (id: string) => void;
    onthread?: (id: string) => void;
  } = $props();
  const copy = getWords(),
    w = pickGetHelpWords(copy.locale);
  const chips = topics.map(value => ({ value, label: w.topics[value] }));
  const start = untrack(() => initial);
  let selected = $state<string[]>(start.topic ? [start.topic] : []);
  let draft = $state(start.words ?? ""),
    phase = $state(start.phase),
    thread = $state("");
  let language = $state(false);
  let limited = $state(false);
  const words = $derived(readWords(draft));
  const shown = $derived(phase ?? (!selected.length ? "topic" : !words ? "words" : "ready"));
  let previous: { body: string; key: ReturnType<typeof crypto.randomUUID> } | undefined;
  function edit() {
    phase = undefined;
  }
  async function submit() {
    if (!words || !selected.length || phase === "sending") return;
    phase = "sending";
    limited = false;
    try {
      const body = { topic: selected[0], words };
      const encoded = JSON.stringify(body);
      if (previous?.body !== encoded) previous = { body: encoded, key: crypto.randomUUID() };
      const response = await send("games/" + slug + "/help", body, previous.key);
      if (response.status === 409) previous = undefined;
      limited = response.status === 429;
      if (response.status !== 201 && response.status !== 409) throw new Error();
      thread = await destination(response);
      if (response.status === 409) return onthread?.(thread);
      previous = undefined;
      phase = "sent";
      onsent?.(thread);
    } catch {
      phase = "failed";
    }
  }
</script>

<Card
  open
  look="card"
  onlanguage={() => (language = true)}
  title={shown === "sent" ? w.sent(maker) : w.title(maker)}
  {onclose}
  holdsWords={shown !== "sent" && !!draft.trim()}
>
  <div data-help-card data-state={shown}>
    {#if shown === "sent"}
      <p role="status">{w.sentHint}</p>
      {#if thread}<Button variant="link" onclick={() => onthread?.(thread)}>{w.thread.title}</Button>{/if}
    {:else}
      <p>{w.hint}</p>
      {#if aiChecks}<p>{w.checks[aiChecks]}</p>{/if}
      <div inert={shown === "sending"}><Chips {chips} bind:value={selected} label={w.pick} onpick={edit} /></div>
      <TextArea
        label={w.happened}
        bind:value={draft}
        oninput={edit}
        disabled={shown === "sending"}
        error={draft.trim() && !words ? copy.field.count([...draft.trim()].length, 1000) : undefined}
      />
    {/if}
  </div>
  {#snippet actions()}
    {#if shown === "sent"}<Button wide onclick={onclose}>{w.done}</Button>
    {:else}
      {#if shown === "failed"}<p role="alert">{limited ? copy.gettingIn.many : w.failed}</p>{/if}
      <Button
        wide
        onclick={submit}
        busyWord={w.sending}
        state={shown === "sending" ? "busy" : !words || !selected.length ? "disabled" : "rest"}
      >
        {shown === "topic" ? w.pick : shown === "words" ? w.say : shown === "failed" ? w.retry : w.send(maker)}
      </Button>
    {/if}
  {/snippet}
</Card>
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  [data-help-card] {
    display: grid;
    gap: var(--space-4);
  }
  [data-help-card] :global(.rk-chip) {
    min-height: var(--target);
  }
  p {
    margin: 0;
    color: var(--sage);
  }
  [role="alert"] {
    color: var(--wrong);
  }
</style>
