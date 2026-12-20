<!-- Xbox Game Pass conversation, studio.html#s-helpans -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickGetHelpWords } from "../../lib/words/gethelp/index.ts";
  import { pickTalkWords } from "../../lib/words/talks/index.ts";
  import { readWords, type Thread } from "./rules.ts";
  import { send } from "./request.ts";

  type Conversation = Pick<Thread, "game" | "topic" | "id" | "messages"> & {
    player: string; studio: string; state: "open" | "fixed"; madeAt: Date;
  };
  type Phase = "ready" | "sending" | "failed" | "sent" | "closed";
  let { thread, now, initial, draft = $bindable("") }: {
    thread: Conversation; now: number; initial?: Phase; draft?: string;
  } = $props();
  const copy = getWords(), w = pickGetHelpWords(copy.locale), a = w.answer;
  const { ago } = pickTalkWords(copy.locale);
  const player = $derived(thread.player);
  let phase = $state<Phase>(untrack(() => thread.state === "fixed" ? "closed" : initial ?? "ready"));
  const words = $derived(readWords(draft));
  let action: HTMLElement;
  let previous: { words: string; key: ReturnType<typeof crypto.randomUUID> } | undefined;
  async function submit() {
    if (!words || phase === "sending") return;
    if (previous?.words !== words) previous = { words, key: crypto.randomUUID() };
    phase = "sending";
    try {
      const path = "make/" + thread.game.slug + "/help/" + thread.id + "/messages";
      const response = await send(path, { words }, previous.key);
      if (response.status === 409) {
        previous = undefined;
        phase = "closed";
      } else if (response.status === 201) {
        previous = undefined;
        phase = "sent";
      } else phase = "failed";
    } catch { phase = "failed"; }
    await tick();
    action?.scrollIntoView({ block: "nearest" });
  }
</script>

<section data-help-answer data-state={phase}>
  <h1>{a.title(player)}</h1>
  <p>{a.hint(player)}</p>
  <article>
    <small>{a.details(thread.game.name, w.topics[thread.topic], ago(now - thread.madeAt.getTime()))}</small>
    {#each thread.messages as message (message.id)}
      <div><b>{message.fromMaker ? thread.studio : player}</b>
        {#if message.hidden}<p><strong>{w.thread.hidden}</strong></p>{/if}
        <p>{message.words}</p></div>
    {/each}
    {#if phase === "sent"}<div><b>{thread.studio}</b><p>{draft.trim()}</p></div>{/if}
  </article>
  {#if phase !== "sent" && phase !== "closed"}
    <TextArea label={a.write(player)} bind:value={draft} disabled={phase === "sending"} rows={3}
      error={draft.trim() && !words ? copy.field.count([...draft.trim()].length, 1000) : undefined} />
  {/if}
  <footer bind:this={action}>
    {#if phase === "sent" || phase === "closed"}
      {#if phase === "sent"}<Toast message={a.sent(player)} stays /><p>{a.sentHint(player)}</p>{/if}
      <a href={resolve("/make/inbox")}>{a.back}</a>
    {:else}
      {#if phase === "failed"}<p role="alert">{a.failed}</p>{/if}
      <Button wide state={phase === "sending" ? "busy" : words ? "rest" : "disabled"}
        busyWord={a.sending} onclick={submit}>{phase === "failed" ? w.retry : w.send(player)}</Button>
    {/if}
  </footer>
</section>

<style>
  section { max-height: calc(100dvh - var(--top-row-height) - var(--menu-clear)); overflow: auto; scroll-padding: var(--space-3); }
  section, article, footer { display: grid; gap: var(--space-3); grid-template-columns: minmax(0, 1fr); }
  section { max-width: var(--reading-width); margin: auto; padding: var(--space-4) var(--space-3) var(--target); overflow-wrap: anywhere; }
  h1, p { margin: 0; }
  h1 { font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display); }
  article { padding: var(--space-4); border-radius: var(--radius-card); background: var(--felt-raised); }
  article p { white-space: pre-wrap; }
  small, section > p, footer p { color: var(--sage); }
  footer :global(.toast) { position: static; transform: none; max-width: 100%; }
  [role=alert] { color: var(--wrong); }
  a { display: flex; align-items: center; min-height: var(--target); color: var(--pay-light); }
</style>
