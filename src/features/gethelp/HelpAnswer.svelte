<!-- Xbox Game Pass conversation, studio.html#s-helpans -->
<script lang="ts">
  import HelpReport from "./HelpReport.svelte";
  import { tick, untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickGetHelpWords } from "../../lib/words/gethelp/index.ts";
  import { pickTalkWords } from "../../lib/words/talks/index.ts";
  import { readWords, type MessageChecks, type Thread } from "./rules.ts";
  import { send } from "./request.ts";
  import { kept } from "../profiles/profiles.browser.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { loadLookAgain } from "../actions/actions.browser.ts";

  type Conversation = Pick<Thread, "game" | "topic" | "id" | "messages" | "shut"> & {
    player: string;
    studio: string;
    state: "open" | "fixed";
    madeAt: Date;
  };
  type Phase = "ready" | "sending" | "failed" | "sent" | "closed";
  type Reporting = "report" | "reported" | "report-failed";
  let {
    thread,
    now,
    aiChecks = null,
    initial,
    reporting,
    draft = $bindable(""),
  }: {
    thread: Conversation;
    now: number;
    aiChecks?: MessageChecks | null;
    initial?: Phase;
    reporting?: Reporting;
    draft?: string;
  } = $props();
  const copy = getWords(),
    w = pickGetHelpWords(copy.locale),
    a = w.answer;
  const { ago } = pickTalkWords(copy.locale);
  const player = $derived(thread.player);
  let phase = $state<Phase>(untrack(() => (thread.state === "fixed" || thread.shut ? "closed" : (initial ?? "ready"))));
  let shut = $state(untrack(() => !!thread.shut));
  const words = $derived(readWords(draft));
  let action: HTMLElement;
  let previous: { words: string; key: ReturnType<typeof crypto.randomUUID> } | undefined;
  let target = $state(untrack(() => reporting && thread.messages.find(message => !message.fromMaker)?.id));
  let reported = $state(untrack(() => reporting === "reported"));
  let trigger: HTMLElement | undefined;
  function openReport(event: MouseEvent, id: string) {
    trigger = event.currentTarget as HTMLElement;
    reported = false;
    target = id;
  }
  async function closeReport() {
    target = undefined;
    await tick();
    giveFocus(trigger);
  }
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
      } else if (response.status === 403) {
        shut = true;
        phase = "closed";
      } else if (response.status === 201) {
        previous = undefined;
        phase = "sent";
      } else phase = "failed";
    } catch {
      phase = "failed";
    }
    await tick();
    action?.scrollIntoView({ block: "nearest" });
  }
</script>

<section data-help-answer data-state={target ? (reported ? "reported" : "report") : phase} inert={!!target}>
  <h1>{a.title(player)}</h1>
  {#if !shut}<p>{a.hint(player)}</p>{/if}
  {#if aiChecks}<p>{w.checks[aiChecks]}</p>{/if}
  <article>
    <small>{a.details(thread.game.name, w.topics[thread.topic], ago(now - thread.madeAt.getTime()))}</small>
    {#each thread.messages as message (message.id)}
      <div>
        <b>{message.fromMaker ? thread.studio : player}</b>
        {#if message.hidden}<p>
            <strong>
              {message.checking ? w.thread.checking : message.fromMaker ? w.thread.hidden : w.thread.hiddenMessage}
            </strong>
          </p>{/if}
        {#if message.words !== null}<p>{message.words}</p>{/if}
        {#if message.hidden && !message.checking && message.fromMaker}{#await loadLookAgain() then LookAgain}<LookAgain
              kind="message"
              id={message.id}
            />{/await}{/if}
        {#if !message.fromMaker && !message.hidden}
          <Button variant="link" onclick={event => openReport(event, message.id)}>{a.report}</Button>
        {/if}
      </div>
    {/each}
    {#if phase === "sent"}<div>
        <b>{thread.studio}</b>
        <p>{draft.trim()}</p>
      </div>{/if}
  </article>
  {#if phase !== "sent" && phase !== "closed"}
    <TextArea
      label={a.write(player)}
      bind:value={draft}
      disabled={phase === "sending"}
      rows={3}
      error={draft.trim() && !words ? copy.field.count([...draft.trim()].length, 1000) : undefined}
    />
  {/if}
  <footer bind:this={action}>
    {#if phase === "sent" || phase === "closed"}
      {#if phase === "sent"}<Toast message={a.sent(player)} stays />
        <p>{a.sentHint(player)}</p>{/if}
      {#if shut}<p role="status">{w.shut}</p>{/if}
      <a href={resolve(kept("/make/inbox"))}>{a.back}</a>
    {:else}
      {#if phase === "failed"}<p role="alert">{a.failed}</p>{/if}
      <Button
        wide
        state={phase === "sending" ? "busy" : words ? "rest" : "disabled"}
        busyWord={a.sending}
        onclick={submit}
      >
        {phase === "failed" ? w.retry : w.send(player)}
      </Button>
    {/if}
  </footer>
</section>
{#if target}
  <HelpReport
    to="make/{thread.game.slug}/help/{thread.id}/messages/{target}/report"
    title={a.report}
    sent={w.report.sentMaker}
    {reported}
    failed={reporting === "report-failed"}
    onclose={closeReport}
    onsent={() => (reported = true)}
  />
{/if}

<style>
  section {
    max-height: calc(100dvh - var(--top-row-height) - var(--menu-clear));
    overflow: auto;
    scroll-padding: var(--space-3);
  }
  section,
  article,
  footer {
    display: grid;
    gap: var(--space-3);
    grid-template-columns: minmax(0, 1fr);
  }
  section {
    max-width: var(--reading-width);
    margin: auto;
    padding: var(--space-4) var(--space-3) var(--target);
    overflow-wrap: anywhere;
  }
  h1,
  p {
    margin: 0;
  }
  h1 {
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  article {
    --field-bg: var(--felt);
    padding: var(--space-4);
    border-radius: var(--radius-card);
    background: var(--felt-raised);
  }
  article p {
    white-space: pre-wrap;
  }
  small,
  section > p,
  footer p {
    color: var(--sage);
  }
  footer :global(.toast) {
    position: static;
    transform: none;
    max-width: 100%;
  }
  [role="alert"] {
    color: var(--wrong);
  }
  a {
    display: flex;
    align-items: center;
    min-height: var(--target);
    color: var(--pay-light);
  }
</style>
