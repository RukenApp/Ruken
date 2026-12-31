<!-- Xbox Game Pass private conversation, inbox.html#s-help -->
<script lang="ts">
  import HelpReport from "./HelpReport.svelte";
  import { untrack, tick } from "svelte";
  import { resolve } from "$app/paths";
  import Icon from "../../lib/ui/Icon.svelte";
  import { pickTalkWords } from "../../lib/words/talks/index.ts";
  import Button from "../../lib/ui/Button.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import MessageBubble from "../../lib/ui/MessageBubble.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickGetHelpWords } from "../../lib/words/gethelp/index.ts";
  import { readWords, type MessageChecks, type Thread } from "./rules.ts";
  import { destination, send } from "./request.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { loadLookAgain } from "../actions/actions.browser.ts";

  let {
    thread,
    now,
    aiChecks = null,
    chat = false,
    initial,
    draft = $bindable(""),
    onback,
    onthread,
    onrefresh,
  }: {
    thread: Thread | null;
    now: number;
    aiChecks?: MessageChecks | null;
    /** The help chat is open. */ chat?: boolean;
    initial?: "loading" | "failed" | "writing" | "sending" | "report" | "reported" | "report-failed";
    draft?: string;
    onback?: () => void;
    onthread?: (id: string) => void;
    onrefresh?: () => Promise<void>;
  } = $props();
  const copy = getWords(),
    w = pickGetHelpWords(copy.locale),
    t = w.thread;
  const { ago } = pickTalkWords(copy.locale);
  const start = untrack(() => initial);
  let target = $state(
    untrack(() => (start?.startsWith("report") ? thread?.messages.find(m => m.fromMaker && !m.hidden)?.id : undefined)),
  );
  let reported = $state(start === "reported");
  let trigger: HTMLElement | undefined;
  function openReport(event: MouseEvent, id: string) {
    trigger = event.currentTarget as HTMLElement;
    reported = false;
    target = id;
  }
  function closeReport() {
    target = undefined;
    reported = false;
    void tick().then(() => giveFocus(trigger));
  }
  let body = $state<HTMLElement>();
  // It opens at the newest message, with what to press in view.
  $effect(() => {
    void thread?.messages.length;
    if (body) body.scrollTop = body.scrollHeight;
  });
  /** The newest answer they can report. Its button sits under the others; an older answer carries its own. */
  const latest = $derived(thread?.messages.findLast(m => m.fromMaker && !m.hidden)?.id);
  let writing = $state(start === "writing" || start === "sending");
  let busy = $state(start === "sending"),
    failure = $state("");
  let footer = $state<HTMLElement>();
  let previous: { body: string; key: ReturnType<typeof crypto.randomUUID> } | undefined;
  const shown = $derived(
    !thread
      ? busy
        ? "loading"
        : "failed"
      : initial === "loading" || initial === "failed"
        ? initial
        : busy
          ? "sending"
          : writing
            ? "writing"
            : thread.state,
  );
  const maker = $derived(thread?.maker ?? "");
  async function retry() {
    busy = true;
    try {
      await onrefresh?.();
    } finally {
      busy = false;
    }
  }
  const words = $derived(readWords(draft));
  function focusAction() {
    void tick().then(() => giveFocus(footer?.querySelector("button")));
  }
  function compose(open: boolean) {
    failure = "";
    writing = open;
    if (!open) focusAction();
  }
  async function submit(change?: "fixed" | "open") {
    if (!thread || (!change && !words)) return;
    busy = true;
    failure = "";
    const body = change ? { state: change } : { words };
    const encoded = JSON.stringify(body);
    if (previous?.body !== encoded) previous = { body: encoded, key: crypto.randomUUID() };
    try {
      const response = await send("help/" + thread.id + (change ? "/state" : "/messages"), body, previous.key);
      if (response.status === 409) {
        previous = undefined;
        if (change === "open") return onthread?.(await destination(response));
      }
      // It shut while this was open. Read again, it says so.
      if (response.status === 403) {
        await onrefresh?.();
        return compose(false);
      }
      if (!response.ok) {
        failure = response.status === 429 ? copy.gettingIn.many : change ? w.failed : t.failed;
        return;
      }
      await onrefresh?.();
      previous = undefined;
      draft = "";
      compose(change === "open");
    } catch {
      failure = change ? w.failed : t.failed;
    } finally {
      busy = false;
    }
  }
</script>

<section data-help-thread data-state={target ? (reported ? "reported" : "report") : shown}>
  <header inert={!!target}>
    <IconButton icon="back" label={copy.common.back} data-pad-back="" onclick={onback} />
    <h1>{t.title}</h1>
  </header>
  <div class="body" bind:this={body} inert={!!target}>
    {#if thread}<p>{t.hint(maker)}</p>
      {#if aiChecks}<p>{w.checks[aiChecks]}</p>{/if}{/if}
    {#if shown === "loading"}<Skeleton />
    {:else if shown === "failed"}
      <h2>{t.loadFailed}</h2>
      <Button onclick={retry}>{w.retry}</Button>
    {:else if thread}
      <a class="game" href={resolve("/g/[slug]", { slug: thread.game.slug })}>
        {#if thread.game.picture}<img src={thread.game.picture} alt="" />{/if}
        <div><strong>{thread.game.name}</strong><span>{w.topics[thread.topic]}</span></div>
        <Icon name="next" size="small" />
      </a>
      {#each thread.messages as message (message.id)}
        <MessageBubble
          who={message.fromMaker ? "studio" : "you"}
          name={maker}
          face={thread.photo ?? undefined}
          when={ago(now - message.madeAt.getTime())}
          at={message.madeAt.toISOString()}
        >
          {#if message.hidden}<p>
              {message.checking ? t.checking : message.fromMaker ? t.hidden : t.hiddenMessage}
            </p>{/if}
          {#if message.words !== null}<p>{message.words}</p>{/if}
          {#if message.hidden && !message.checking && !message.fromMaker}{#await loadLookAgain() then LookAgain}<LookAgain
                kind="message"
                id={message.id}
              />{/await}{/if}
          {#if message.fromMaker && !message.hidden && message.id !== latest}
            <Button variant="link" onclick={event => openReport(event, message.id)}>{t.report}</Button>
          {/if}
        </MessageBubble>
      {/each}
      {#if writing}
        <div class="box">
          <header>
            <h2>{thread.state === "answered" ? t.replyTo(maker) : t.addTo}</h2>
            <IconButton
              icon="close"
              label={copy.common.close}
              data-pad-back=""
              onclick={() => !busy && compose(false)}
            />
          </header>
          <TextArea
            label={t.write}
            bind:value={draft}
            focusNow
            disabled={busy}
            error={draft.trim() && !words ? copy.field.count([...draft.trim()].length, 1000) : undefined}
          />
        </div>
      {:else if thread.shut}<p role="status">{w.shut}</p>
      {:else if thread.state !== "answered" && (thread.state === "fixed" || thread.messages.some(({ hidden }) => !hidden))}
        <!-- With all they wrote taken down, the maker has nothing to answer, so nothing says they do. -->
        <p role="status">{t[thread.state](maker)}</p>
      {/if}
      {#if failure}<p role="alert">{failure}</p>{/if}
      <div class="end">
        <footer bind:this={footer}>
          {#if writing}
            <Button state={busy ? "busy" : !words ? "disabled" : "rest"} busyWord={w.sending} onclick={() => submit()}>
              {failure ? w.retry : w.send(maker)}
            </Button>
          {:else if thread.shut && thread.state !== "answered"}<!-- Nothing to press. -->
          {:else if thread.state === "fixed"}
            <Button state={busy ? "busy" : "rest"} onclick={() => submit("open")}>{t.reopen}</Button>
          {:else if thread.state === "answered"}
            <Button state={busy ? "busy" : "rest"} onclick={() => submit("fixed")}>{t.fix}</Button>
            {#if !thread.shut}<Button variant="quiet" onclick={() => !busy && compose(true)}>
                <Icon name="reply" size="small" />{t.reply}
              </Button>{/if}
          {:else}
            <Button variant="quiet" onclick={() => compose(true)}>{t.add}</Button>
          {/if}
        </footer>
        {#if latest && !writing}<Button variant="link" onclick={event => openReport(event, latest)}>
            {t.report}
          </Button>{/if}
        {#if !writing && thread.waiting}
          {#if chat}<a class="help" href={resolve("/inbox/ruken")}>{t.ask}</a>{:else}<a
              class="help"
              href={resolve("/(public)/help")}
            >
              {t.waitingHint}
            </a>{/if}
        {/if}
      </div>
    {/if}
  </div>
  {#if target}
    <HelpReport
      to="help/messages/{target}/report"
      title={t.report}
      sent={w.report.sent}
      {reported}
      failed={start === "report-failed"}
      onclose={closeReport}
      onsent={() => (reported = true)}
    />
  {/if}
</section>

<style>
  section {
    max-width: var(--talk-width);
    margin: auto;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    max-height: calc(100dvh - var(--menu-clear));
    overflow-wrap: anywhere;
  }
  header,
  footer {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding-block: var(--space-3);
  }
  section > header {
    border-top: var(--window-top) solid transparent;
  }
  footer {
    display: grid;
    gap: var(--space-3);
    width: 100%;
    max-width: var(--talk-actions);
    margin: auto;
    padding: 0;
  }
  .end {
    display: grid;
    gap: var(--space-2);
    justify-items: center;
    padding-top: var(--space-4);
    border-top: var(--thin-line) solid var(--quiet-line);
  }
  .end :global(.link) {
    text-decoration: none;
    font-size: var(--text-md);
  }
  h1,
  h2,
  p {
    margin: 0;
  }
  h1 {
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  h2 {
    flex: 1;
    font-size: var(--title-sm);
  }
  .body {
    overflow: auto;
    padding: var(--space-3) var(--space-2) var(--space-6);
    display: grid;
    gap: var(--space-4);
    scroll-padding: var(--space-3);
  }
  .game,
  .box {
    --field-bg: var(--felt);
    padding: var(--space-4);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  .body > p,
  .game span {
    color: var(--sage);
  }
  .body [role="alert"] {
    color: var(--wrong);
  }
  .game {
    display: flex;
    align-items: center;
    color: var(--chalk);
    text-decoration: none;
    gap: var(--space-3);
  }
  .game div {
    display: grid;
    flex: 1;
    gap: var(--space-1);
  }
  .game img {
    width: var(--target);
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: var(--radius-field);
  }
  .help {
    display: flex;
    align-items: center;
    color: var(--pay-light);
    min-height: var(--target);
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .body {
      padding-bottom: 0;
    }
    .end {
      padding-top: var(--space-3);
    }
    h1 {
      font-size: var(--title-sm);
    }
    section > header {
      padding-left: calc(4 * var(--target) + 5 * var(--space-1) + var(--space-3));
    }
  }
</style>
