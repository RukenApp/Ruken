<!-- Xbox Game Pass private conversation, inbox.html#ruken.gen -->
<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import MessageBubble from "../../lib/ui/MessageBubble.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickHelpChatWords } from "../../lib/words/helpchat/index.ts";
  import { helpIn, pickInboxWords } from "../../lib/words/inbox/index.ts";
  import { pickTalkWords } from "../../lib/words/talks/index.ts";
  import { destination, HelpReport, Refused, retryableSend } from "../gethelp/gethelp.browser.ts";
  import { WORDS_MOST, type Chat, type ChatMessage } from "./kinds.ts";
  import { fetchWithin } from "../../lib/machines/budget.ts";

  type Sample =
    "loading" | "writing" | "sending" | "not-sent" | "thinking" | "no-answer" | "report" | "reported" | "report-failed";
  let {
    chat,
    failed = false,
    now,
    initial,
    draft = $bindable(""),
    onback,
    onnew,
    onchat,
    onrefresh,
  }: {
    /** Null before the first question. `failed` when it didn't load. */
    chat: Chat | null;
    failed?: boolean;
    now: number;
    initial?: Sample;
    draft?: string;
    onback?: () => void;
    onnew?: () => void;
    onchat?: (id: string) => Promise<void>;
    onrefresh?: () => Promise<void>;
  } = $props();
  const copy = getWords(),
    w = pickHelpChatWords(copy.locale),
    inbox = pickInboxWords(copy.locale),
    { ago } = pickTalkWords(copy.locale);
  const start = untrack(() => initial),
    post = retryableSend();
  let writing = $state(start === "writing" || start === "sending" || start === "not-sent");
  let busy = $state(start === "sending"),
    failure = $state(start === "not-sent" ? w.notSent : "");
  let noAnswer = $state(start === "no-answer"),
    asking = $state(false);
  let target = $state(
    untrack(() => (start?.startsWith("report") ? chat?.messages.find(({ from }) => from !== "member")?.id : undefined)),
  );
  let reported = $state(start === "reported"),
    trigger: HTMLElement | undefined,
    footer = $state<HTMLElement>(),
    gone = false;

  let body = $state<HTMLElement>();
  // It opens at the newest message, with what to press in view.
  $effect(() => {
    void [chat?.messages.length, asks];
    if (body) body.scrollTop = body.scrollHeight;
  });
  /** The newest answer, until it is reported. Its button sits under the others; an older answer carries its own. */
  const answer = $derived(chat?.messages.findLast(m => m.from !== "member")),
    latest = $derived(answer?.reported ? undefined : answer?.id);
  const asks = $derived(!!chat?.asks),
    composing = $derived(!failed && (!chat || writing));
  const shown = $derived(
    start === "loading"
      ? "loading"
      : failed
        ? busy
          ? "loading"
          : "failed"
        : asks
          ? noAnswer
            ? "no-answer"
            : "thinking"
          : composing
            ? busy
              ? "sending"
              : "writing"
            : chat!.state,
  );
  const words = $derived(draft.trim()),
    size = $derived([...words].length);

  /** Ruken waits 25 seconds for the helper, and saves what it said after that. */
  const ANSWER_MS = 40_000;
  /** Asks for the helper's answer. Another tab may be asking already, so it looks again for a while before it gives up. */
  async function askHelper() {
    if (!chat || asking) return;
    asking = true;
    noAnswer = false;
    const to = "/api/ruken/" + chat.id + "/answer";
    try {
      for (let tries = 0; tries < 20 && !gone; tries++) {
        const { ok, status } = await fetchWithin(ANSWER_MS)(to, { method: "POST" });
        if (!ok) break;
        if (status !== 202) {
          await onrefresh?.();
          // Words from another tab may have come after the ones that were asked about.
          if (!chat?.asks) return;
        }
        await new Promise(done => setTimeout(done, 3000));
      }
      noAnswer = true;
    } catch {
      noAnswer = true;
    } finally {
      asking = false;
    }
  }
  onMount(() => () => {
    gone = true;
  });
  $effect(() => {
    // Stories show each state still.
    if (asks && !start) untrack(askHelper);
  });

  const focusAction = () => tick().then(() => giveFocus(footer?.querySelector("button")));
  function compose(open: boolean) {
    failure = "";
    writing = open;
    if (!open) void focusAction();
  }
  async function press(run: () => Promise<void>, broke: string) {
    if (busy) return;
    busy = true;
    failure = "";
    try {
      await run();
    } catch (cause) {
      // It changed somewhere else, so show what it is now.
      if (cause instanceof Refused && cause.status === 409) await onrefresh?.();
      failure = cause instanceof Refused && cause.status === 429 ? w.many : broke;
    } finally {
      busy = false;
    }
  }
  const submit = () =>
    press(async () => {
      const id = await destination(await post(chat ? "ruken/" + chat.id : "ruken", { words }));
      if (chat) await onrefresh?.();
      else await onchat?.(id);
      draft = "";
      compose(false);
    }, w.notSent);
  const change = (state: "fixed" | "person") =>
    press(async () => {
      await post("ruken/" + chat!.id + "/state", { state });
      await onrefresh?.();
      void focusAction();
    }, w.notDone);
  async function retry() {
    busy = true;
    try {
      await onrefresh?.();
    } finally {
      busy = false;
    }
  }
  function openReport(event: MouseEvent, id: string) {
    trigger = event.currentTarget as HTMLElement;
    reported = false;
    target = id;
  }
  async function closeReport() {
    const sent = reported;
    target = undefined;
    if (sent) await onrefresh?.();
    await tick();
    giveFocus(trigger?.isConnected ? trigger : footer?.querySelector("button"));
  }
</script>

{#snippet said(message: ChatMessage)}
  <MessageBubble
    who={message.from === "member" ? "you" : message.from === "helper" ? "helper" : "staff"}
    from={message.from}
    name={message.from === "helper" ? w.helper : w.person(message.name)}
    badge={message.from === "helper" ? w.ai : undefined}
    text={message.words}
    when={ago(now - Date.parse(message.at))}
    at={message.at}
  >
    {#if message.page}<a href={resolve(message.page.href as PathnameWithSearchOrHash)}>
        {w.from(message.page.title)}<Icon name="next" size="small" />
      </a>{/if}
    {#if message.from !== "member" && !message.reported && message.id !== latest}<Button
        variant="link"
        onclick={event => openReport(event, message.id)}
      >
        {w.report}
      </Button>{/if}
  </MessageBubble>
{/snippet}

<section data-ruken-chat data-state={target ? (reported ? "reported" : "report") : shown}>
  <header inert={!!target}>
    <IconButton icon="back" label={copy.common.back} data-pad-back="" onclick={onback} />
    <h1>{w.title}</h1>
  </header>
  <div class="body" bind:this={body} inert={!!target}>
    <p>{w.lede}</p>
    {#if shown === "loading"}<Skeleton />
    {:else if shown === "failed"}<h2>{w.loadFailed}</h2>
      <p>{w.check}</p>
      <Button onclick={retry}>{w.retry}</Button>
    {:else}
      {#each chat?.messages ?? [] as message (message.id)}{@render said(message)}{/each}
      {#if shown === "thinking"}
        <div role="status">
          <MessageBubble who="helper" name={w.helper} badge={w.ai} when="">
            <p class="dots" role="img" aria-label={w.thinking}><i></i><i></i><i></i></p>
          </MessageBubble>
        </div>
      {:else if shown === "no-answer"}
        <div class="box" role="alert">
          <h2>{w.failed}</h2>
          <p>{w.check}</p>
        </div>
      {/if}
      {#if chat?.danger && chat.state !== "done"}
        {@const help = helpIn(inbox, chat.country)}
        <div class="box care">
          <p>{help.line}</p>
          <p>{inbox.care.more[0]}</p>
          <span>
            <a href="tel:{help.callTo}">{help.call}</a>{#if help.textTo}<a href="sms:{help.textTo}">{help.text}</a>{/if}
          </span>
        </div>
      {/if}
      {#if composing}
        <div class="box">
          <header>
            <h2>{!chat ? w.first : chat.state === "waiting" ? w.more : w.back}</h2>
            {#if chat}<IconButton
                icon="close"
                label={copy.common.close}
                data-pad-back=""
                onclick={() => !busy && compose(false)}
              />{/if}
          </header>
          <TextArea
            label={w.write}
            bind:value={draft}
            focusNow
            disabled={busy}
            error={size > WORDS_MOST ? copy.field.count(size, WORDS_MOST) : undefined}
          />
        </div>
      {:else if chat?.state === "waiting"}<p class="note" role="status">
          <Icon name="info" size="small" />{chat.has ? w.has(chat.has) : w.waits}
        </p>
      {:else if chat?.state === "done"}<p class="note" role="status">
          <Icon name={chat.closed ? "info" : "check"} size="small" />{chat.closed ? w.closed : w.fixed}
        </p>
      {/if}
      {#if failure}<p role="alert">{failure}</p>{/if}
      <div class="end">
        <footer bind:this={footer}>
          {#if shown === "no-answer"}<Button onclick={askHelper}>{w.retry}</Button>
          {:else if shown === "thinking"}<!-- Nothing to press until it answers. -->
          {:else if composing}
            <Button
              state={busy ? "busy" : !words || size > WORDS_MOST ? "disabled" : "rest"}
              busyWord={w.sending}
              onclick={submit}
            >
              {failure ? w.retry : w.send}
            </Button>
          {:else if chat?.state === "waiting"}<Button variant="quiet" onclick={() => compose(true)}>{w.more}</Button>
          {:else if chat?.state === "done"}
            <Button onclick={onnew}>{w.another}</Button>
            <Button variant="quiet" state={busy ? "busy" : "rest"} onclick={() => change("person")}>{w.still}</Button>
          {:else}
            <Button state={busy ? "busy" : "rest"} onclick={() => change("fixed")}>{w.fix}</Button>
            {#if chat?.state === "helper"}<Button variant="quiet" onclick={() => change("person")}>
                {w.still}
              </Button>{/if}
            <Button variant={chat?.state === "helper" ? "link" : "quiet"} onclick={() => !busy && compose(true)}>
              {w.reply}
            </Button>
          {/if}
        </footer>
        {#if latest && !composing && !asks}<Button variant="link" onclick={event => openReport(event, latest)}>
            {w.report}
          </Button>{/if}
      </div>
    {/if}
  </div>
  {#if target}
    <HelpReport
      to="ruken/messages/{target}/report"
      title={w.report}
      sent={w.reported}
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
  .end:not(:has(button)) {
    display: none;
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
  footer:not(:has(*)) {
    display: none;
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
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    align-content: start;
    scroll-padding: var(--space-3);
  }
  .box {
    --field-bg: var(--felt);
    padding: var(--space-4);
    border-radius: var(--radius-field);
    background: var(--felt-raised);
  }
  .body > p,
  .box > p {
    color: var(--sage);
  }
  .body [role="alert"]:is(p) {
    color: var(--wrong);
  }
  .body a {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target);
    color: var(--pay-light);
  }
  .box {
    display: grid;
    gap: var(--space-3);
  }
  .box header {
    padding: 0;
  }
  .care p {
    color: var(--chalk);
  }
  .care span {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr));
    gap: var(--space-3);
  }
  .care a {
    display: grid;
    place-items: center;
    min-height: var(--target);
    border-radius: var(--radius-button);
    background: var(--pay);
    color: var(--chalk);
    font-weight: var(--weight-strong);
    text-decoration: none;
  }
  .note {
    display: flex;
    gap: var(--space-2);
    align-items: start;
  }
  .dots {
    display: flex;
    gap: var(--space-2);
  }
  .dots i {
    width: var(--space-2);
    height: var(--space-2);
    border-radius: var(--radius-round);
    background: var(--sage);
    animation: wait var(--move-wait) infinite alternate;
  }
  .dots i:nth-of-type(2) {
    animation-delay: 0.2s;
  }
  .dots i:nth-of-type(3) {
    animation-delay: 0.4s;
  }
  @keyframes wait {
    to {
      opacity: 0.25;
    }
  }
  @media (max-width: 25rem) {
    h1:not(:lang(en)) {
      font-size: var(--title-sm);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .body {
      padding-bottom: var(--space-3);
    }
    .end:has(footer > :global(:nth-child(2))) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      justify-items: stretch;
    }
    .end:has(footer > :global(:nth-child(2))) footer {
      display: contents;
    }
    h1 {
      font-size: var(--title-sm);
    }
    section > header {
      padding-left: calc(4 * var(--target) + 5 * var(--space-1) + var(--space-3));
    }
  }
</style>
