<!-- Xbox Game Pass private conversation, inbox.html#ruken.gen -->
<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import { resolve } from "$app/paths";
  import type { PathnameWithSearchOrHash } from "$app/types";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Skeleton from "../../lib/ui/Skeleton.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickHelpChatWords } from "../../lib/words/helpchat/index.ts";
  import { helpIn, pickInboxWords } from "../../lib/words/inbox/index.ts";
  import { pickTalkWords } from "../../lib/words/talks/index.ts";
  import { destination, HelpReport, Refused, retryableSend } from "../gethelp/gethelp.browser.ts";
  import { WORDS_MOST, type Chat, type ChatMessage } from "./kinds.ts";

  type Sample = "loading" | "writing" | "sending" | "not-sent" | "thinking" | "no-answer" | "report" | "reported" | "report-failed";
  let { chat, failed = false, now, initial, draft = $bindable(""), onback, onnew, onchat, onrefresh }: {
    /** Null before the first question. `failed` when it didn't load. */
    chat: Chat | null; failed?: boolean; now: number; initial?: Sample; draft?: string;
    onback?: () => void; onnew?: () => void; onchat?: (id: string) => Promise<void>; onrefresh?: () => Promise<void>;
  } = $props();
  const copy = getWords(), w = pickHelpChatWords(copy.locale), inbox = pickInboxWords(copy.locale), { ago } = pickTalkWords(copy.locale);
  const start = untrack(() => initial), post = retryableSend();
  let writing = $state(start === "writing" || start === "sending" || start === "not-sent");
  let busy = $state(start === "sending"), failure = $state(start === "not-sent" ? w.notSent : "");
  let noAnswer = $state(start === "no-answer"), asking = $state(false);
  let target = $state(untrack(() => start?.startsWith("report") ? chat?.messages.find(({ from }) => from !== "member")?.id : undefined));
  let reported = $state(start === "reported"), trigger: HTMLElement | undefined, footer = $state<HTMLElement>(), gone = false;

  const asks = $derived(!!chat?.asks), composing = $derived(!failed && (!chat || writing));
  const shown = $derived(start === "loading" ? "loading" : failed ? busy ? "loading" : "failed" : asks ? noAnswer ? "no-answer" : "thinking"
    : composing ? busy ? "sending" : "writing" : chat!.state);
  const words = $derived(draft.trim()), size = $derived([...words].length);

  /** Asks for the helper's answer. Another tab may be asking already, so it looks again for a while before it gives up. */
  async function askHelper() {
    if (!chat || asking) return;
    asking = true;
    noAnswer = false;
    const to = "/api/ruken/" + chat.id + "/answer";
    try {
      for (let tries = 0; tries < 20 && !gone; tries++) {
        const { ok, status } = await fetch(to, { method: "POST" });
        if (!ok) break;
        if (status !== 202) {
          await onrefresh?.();
          // Words from another tab may have come after the ones that were asked about.
          if (!chat?.asks) return;
        }
        await new Promise(done => setTimeout(done, 3000));
      }
      noAnswer = true;
    } catch { noAnswer = true; }
    finally { asking = false; }
  }
  onMount(() => () => { gone = true; });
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
    try { await run(); }
    catch (cause) {
      // It changed somewhere else, so show what it is now.
      if (cause instanceof Refused && cause.status === 409) await onrefresh?.();
      failure = cause instanceof Refused && cause.status === 429 ? w.many : broke;
    } finally { busy = false; }
  }
  const submit = () => press(async () => {
    const id = await destination(await post(chat ? "ruken/" + chat.id : "ruken", { words }));
    if (chat) await onrefresh?.();
    else await onchat?.(id);
    draft = "";
    compose(false);
  }, w.notSent);
  const change = (state: "fixed" | "person") => press(async () => {
    await post("ruken/" + chat!.id + "/state", { state });
    await onrefresh?.();
    void focusAction();
  }, w.notDone);
  async function retry() {
    busy = true;
    try { await onrefresh?.(); }
    finally { busy = false; }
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

{#snippet helper()}<span class="who"><span class="mark" aria-hidden="true">{w.helper.slice(0, 1)}</span>{w.helper} <b>{w.ai}</b></span>{/snippet}
{#snippet said(message: ChatMessage)}
  <article class:mine={message.from === "member"} data-from={message.from}>
    <small>{#if message.from === "member"}{w.you}{:else if message.from === "helper"}{@render helper()}{:else}{w.person(message.name)}{/if}
      · <time datetime={message.at}>{ago(now - Date.parse(message.at))}</time></small>
    <p>{message.words}</p>
    {#if message.page}<a href={resolve(message.page.href as PathnameWithSearchOrHash)}>{w.from(message.page.title)}<Icon name="next" size="small" /></a>{/if}
    {#if message.from !== "member" && !message.reported}<Button variant="link" onclick={event => openReport(event, message.id)}>{w.report}</Button>{/if}
  </article>
{/snippet}

<section data-ruken-chat data-state={target ? reported ? "reported" : "report" : shown}>
  <header inert={!!target}>
    <IconButton icon="back" label={copy.common.back} data-pad-back="" onclick={onback} />
    <h1>{w.title}</h1>
  </header>
  <div class="body" inert={!!target}>
    <p>{w.lede}</p>
    {#if shown === "loading"}<Skeleton />
    {:else if shown === "failed"}<h2>{w.loadFailed}</h2><p>{w.check}</p><Button onclick={retry}>{w.retry}</Button>
    {:else}
      {#each chat?.messages ?? [] as message (message.id)}{@render said(message)}{/each}
      {#if shown === "thinking"}
        <article role="status"><small>{@render helper()}</small><p class="dots" role="img" aria-label={w.thinking}><i></i><i></i><i></i></p></article>
      {:else if shown === "no-answer"}
        <div class="box" role="alert"><h2>{w.failed}</h2><p>{w.check}</p></div>
      {/if}
      {#if chat?.danger && chat.state !== "done"}
        {@const help = helpIn(inbox, chat.country)}
        <div class="box care"><p>{help.line}</p><p>{inbox.care.more[0]}</p><span><a href="tel:{help.callTo}">{help.call}</a><a href="sms:{help.textTo}">{help.text}</a></span></div>
      {/if}
      {#if composing}
        <div class="box">
          <header>
            <h2>{!chat ? w.first : chat.state === "waiting" ? w.more : w.back}</h2>
            {#if chat}<IconButton icon="close" label={copy.common.close} data-pad-back="" onclick={() => !busy && compose(false)} />{/if}
          </header>
          <TextArea label={w.write} bind:value={draft} focusNow disabled={busy} error={size > WORDS_MOST ? copy.field.count(size, WORDS_MOST) : undefined} />
        </div>
      {:else if chat?.state === "waiting"}<p class="note" role="status"><Icon name="info" size="small" />{chat.has ? w.has(chat.has) : w.waits}</p>
      {:else if chat?.state === "done"}<p class="note" role="status"><Icon name={chat.closed ? "info" : "check"} size="small" />{chat.closed ? w.closed : w.fixed}</p>
      {/if}
      {#if failure}<p role="alert">{failure}</p>{/if}
      <footer bind:this={footer}>
        {#if shown === "no-answer"}<Button onclick={askHelper}>{w.retry}</Button>
        {:else if shown === "thinking"}<!-- Nothing to press until it answers. -->
        {:else if composing}
          <Button state={busy ? "busy" : !words || size > WORDS_MOST ? "disabled" : "rest"} busyWord={w.sending} onclick={submit}>{failure ? w.retry : w.send}</Button>
        {:else if chat?.state === "waiting"}<Button variant="quiet" onclick={() => compose(true)}>{w.more}</Button>
        {:else if chat?.state === "done"}
          <Button onclick={onnew}>{w.another}</Button>
          <Button variant="quiet" state={busy ? "busy" : "rest"} onclick={() => change("person")}>{w.still}</Button>
        {:else}
          <Button state={busy ? "busy" : "rest"} onclick={() => change("fixed")}>{w.fix}</Button>
          {#if chat?.state === "helper"}<Button variant="quiet" onclick={() => change("person")}>{w.still}</Button>{/if}
          <Button variant={chat?.state === "helper" ? "link" : "quiet"} onclick={() => !busy && compose(true)}>{w.reply}</Button>
        {/if}
      </footer>
    {/if}
  </div>
  {#if target}
    <HelpReport to="ruken/messages/{target}/report" title={w.report} sent={w.reported} {reported} failed={start === "report-failed"} onclose={closeReport} onsent={() => reported = true} />
  {/if}
</section>

<style>
  section { max-width: var(--talk-width); margin: auto; display: grid; grid-template-rows: auto minmax(0, 1fr); max-height: calc(100dvh - var(--menu-clear)); overflow-wrap: anywhere; }
  header, footer { display: flex; align-items: center; gap: var(--space-3); padding-block: var(--space-3); }
  footer { flex-wrap: wrap; }
  footer:not(:has(*)) { display: none; }
  h1, h2, p { margin: 0; }
  h1 { font: var(--weight-text) var(--title-lg) / var(--line-tight) var(--font-display); }
  h2 { flex: 1; font-size: var(--title-sm); }
  .body { overflow: auto; padding: var(--space-3) var(--space-2) var(--space-6); display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-4); align-content: start; scroll-padding: var(--space-3); }
  article, .box { --field-bg: var(--felt); padding: var(--space-4); border-radius: var(--radius-card); background: var(--felt-raised); }
  article { margin-right: var(--space-6); }
  .mine { margin: 0 0 0 var(--space-6); background: var(--felt); border: var(--line) solid var(--quiet-line); }
  article p { white-space: pre-wrap; margin-top: var(--space-2); }
  small, .body > p, .box > p { color: var(--sage); }
  .body [role=alert]:is(p) { color: var(--wrong); }
  .who { display: inline-flex; align-items: center; gap: var(--space-2); }
  .mark { display: grid; place-items: center; width: var(--space-6); height: var(--space-6); border-radius: var(--radius-round); background: var(--pay); color: var(--chalk); font-weight: var(--weight-strong); }
  .who b { padding: 0 var(--space-2); border-radius: var(--radius-chip); background: var(--wash); color: var(--chalk); }
  article a { display: flex; align-items: center; gap: var(--space-2); min-height: var(--target); color: var(--pay-light); }
  .box { display: grid; gap: var(--space-3); }
  .box header { padding: 0; }
  .care p { color: var(--chalk); }
  .care span { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr)); gap: var(--space-3); }
  .care a { display: grid; place-items: center; min-height: var(--target); border-radius: var(--radius-button); background: var(--pay); color: var(--chalk); font-weight: var(--weight-strong); text-decoration: none; }
  .note { display: flex; gap: var(--space-2); align-items: start; }
  .dots { display: flex; gap: var(--space-2); }
  .dots i { width: var(--space-2); height: var(--space-2); border-radius: var(--radius-round); background: var(--sage); animation: wait 1.2s infinite alternate; }
  .dots i:nth-of-type(2) { animation-delay: .2s; }
  .dots i:nth-of-type(3) { animation-delay: .4s; }
  @keyframes wait { to { opacity: .25; } }
  @media (prefers-reduced-motion: reduce) { .dots i { animation: none; } }
  @media (max-height: 31.25rem) and (orientation: landscape) {
    section > header { padding-left: calc(4 * var(--target) + 5 * var(--space-1) + var(--space-3)); }
  }
</style>
