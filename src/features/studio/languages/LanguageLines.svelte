<!-- Xbox Game Pass, studio.html#langcheck and #lrmq -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import ConfirmCard from "../../../lib/ui/ConfirmCard.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import Spinner from "../../../lib/ui/Spinner.svelte";
  import StatePill from "../../../lib/ui/StatePill.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import Toast from "../../../lib/ui/Toast.svelte";
  import { giveFocus, giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickChangesWords } from "../../../lib/words/changes/index.ts";
  import { pickLanguagesWords } from "../../../lib/words/gamelanguages/index.ts";
  import { pickMakerWords } from "../../../lib/words/maker/index.ts";
  import { leftIn, type MyLanguage, type MyLine } from "../../languages/languages.browser.ts";
  import { kept } from "../../profiles/profiles.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import { post } from "../answers.ts";
  import OwnerSaid from "../OwnerSaid.svelte";
  import SendBack from "../SendBack.svelte";
  import { LOOKS, whileTranslating } from "./looks.svelte.ts";
  import "../studio.css";

  let {
    visit = (path: string) => location.assign(path),
    refresh,
    slug,
    name,
    language,
    why = null,
    ai,
    off = false,
    edits = false,
    inbox = false,
    editing: opened,
    ask,
    sample = "",
  }: {
    visit?: (path: string) => void;
    /** Loads the page again. Nothing in the catalogue. */ refresh?: () => Promise<void>;
    slug: string;
    name: string;
    language: MyLanguage;
    /** Why a person at Ruken sent it back. */ why?: string | null;
    ai: boolean;
    /** A game its maker took off can only be read here. */ off?: boolean;
    /** They can edit, so an Owner says yes first. */ edits?: boolean;
    /** They came from the Studio inbox, so Back goes there. */ inbox?: boolean;
    /** For the catalogue: the line that is being changed, by its place, a card that is open, and what went wrong. */ editing?: number;
    ask?: "off" | "remove";
    sample?: string;
  } = $props();
  const { locale, common } = getWords(),
    w = pickLanguagesWords(locale),
    l = w.look,
    c = pickChangesWords(locale),
    { inbox: news } = pickMakerWords(locale);
  let row = $derived(language);
  const left = $derived(leftIn(row)),
    done = $derived(left.all - left.left),
    waits = $derived(row.state === "waiting"),
    work = $derived(row.state !== "live");
  /** Our AI wrote some of it, or is about to. Else it is the maker's to write. */
  const byAi = $derived(row.translating || row.lines.some(line => line.by === "ai")),
    fixed = $derived(off || (edits && waits));
  const room = $derived(`/make/${slug}/languages`),
    api = $derived(`/api/make/${slug}/languages/${row.code}`);
  const open = $derived(!!row.ask && !row.ask.back);

  let at = $state(untrack(() => opened)),
    typed = $state(untrack(() => (opened === undefined ? "" : (language.lines[opened]?.to ?? ""))));
  let busy = $state(""),
    problem = $state(untrack(() => sample)),
    wrong = $state(""),
    told = $state("");
  let asksOff = $state(untrack(() => ask === "off")),
    asksRemove = $state(untrack(() => ask === "remove")),
    sendsBack = $state(false);
  let heading = $state<HTMLElement>(),
    list = $state<HTMLElement>();
  whileTranslating(
    () => row.translating,
    () => refresh,
  );

  const said = (error: unknown) => (error instanceof Error ? error.message : w.wrong.failed);
  /** The next line that waits for them, from this one on and then from the top, or the heading once there is none. */
  const next = (from: number) => {
    const all = [...(list?.children ?? [])];
    return (
      [...all.slice(from + 1), ...all.slice(0, from + 1)]
        .find(one => one.matches("[data-left]"))
        ?.querySelector<HTMLElement>("button") ?? heading
    );
  };
  function edit(line: MyLine, place: number) {
    at = place;
    typed = line.to ?? "";
    wrong = problem = "";
  }
  async function shut(place: number) {
    at = undefined;
    wrong = "";
    await tick();
    giveFocus(list?.children[place]?.querySelector<HTMLElement>("button:last-of-type"));
  }
  async function say(line: MyLine, place: number, to?: string) {
    if (busy) return;
    busy = "line";
    wrong = problem = told = "";
    try {
      row = await post<MyLanguage>(
        api,
        { from: line.from, ...(to !== undefined && { to }) },
        w.wrong.failed,
        undefined,
        "PATCH",
      );
      at = undefined;
      // A button that is off can't take the focus.
      busy = "";
      await giveLostFocus(() => next(place));
    } catch (error) {
      if (to === undefined) problem = said(error);
      else wrong = said(error);
    }
    busy = "";
  }
  async function act(action: "send" | "take-off" | "translate") {
    if (busy) return;
    busy = action;
    problem = told = "";
    try {
      row = await post<MyLanguage>(
        api + "/state",
        { action, ...(action === "send" && { seen: row.seen }) },
        w.wrong.failed,
      );
      if (action === "send" && !edits) told = l.sent(row.name);
      if (action === "take-off") told = w.off.done(row.name);
    } catch (error) {
      problem = said(error);
    }
    busy = "";
    if (problem) return;
    asksOff = false;
    await giveLostFocus(() => heading);
  }
  async function remove() {
    if (busy) return;
    busy = "remove";
    problem = "";
    try {
      await post(api, {}, w.wrong.failed, undefined, "DELETE");
      return visit(room);
    } catch (error) {
      problem = said(error);
    }
    busy = "";
  }
</script>

<RoomTop
  href={inbox ? kept("/make/inbox") : room}
  before={inbox ? undefined : name}
  label={inbox ? news.title : w.title}
/>
<section
  id="langcheck"
  class="studio rk-solid"
  data-language-screen={row.code}
  data-listing={LOOKS[row.state][0]}
  data-state={busy ? "saving" : problem ? "failed" : row.translating ? "translating" : "ready"}
>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">
      {!work || waits || off ? row.name : byAi ? l.title.ai(row.name) : l.title.own(row.name)}
    </h1>
    {#if waits || row.state === "sent_back"}<div>
        <StatePill kind={LOOKS[row.state][1]} word={w.state[row.state]} />
      </div>{/if}
    <p class="hint" role="status">
      {#if row.translating}<span class="wait"><Spinner />{w.row.translating}</span>
      {:else if waits}{l.waiting}
      {:else if work}{byAi ? l.ai(done, left.all) : l.own(done, left.all)}
      {:else}{left.left ? l.liveNew(left.left) : l.live(left.all)}{/if}
    </p>
  </div>
  {#if off}<p class="panel" data-closed>{w.gameOff}</p>{/if}
  {#if why && !waits}<div class="panel group" data-why>
      <h2>{l.why}</h2>
      <p>{why}</p>
    </div>{/if}
  <OwnerSaid asked={row.ask && { edits, ask: row.ask }} />
  {#if open && edits}<p role="status">{l.asked}</p>{/if}
  {#if row.aiFailed && left.blank}<p class="hint" data-ai-failed>{l.aiFailed}</p>{/if}
  <ul class="lines" bind:this={list} inert={row.translating}>
    {#each row.lines as line, place (line.from)}
      {@const todo = !line.seen || line.to === null}
      <li class="panel" data-line={todo ? "left" : "done"} data-left={todo && !fixed ? "" : undefined}>
        <div class="group">
          <small>{w.english.name}</small>
          <p class="said" lang="en">{line.from}</p>
        </div>
        {#if at === place}
          <form
            class="group"
            onsubmit={event => {
              event.preventDefault();
              void say(line, place, typed);
            }}
          >
            <TextArea
              label={row.name}
              bind:value={typed}
              most={line.most}
              rows={Math.min(8, Math.ceil(line.most / 60) + 1)}
              error={wrong || undefined}
              focusNow={opened === undefined}
            />
            <div class="acts">
              <Button type="submit" variant="quiet" state={busy ? "busy" : "rest"} busyWord={l.saving}>
                <Icon name="check" size="small" />{l.save}
              </Button>
              <Button variant="plain" state={busy ? "disabled" : "rest"} onclick={() => shut(place)}>{l.cancel}</Button>
            </div>
          </form>
        {:else}
          <div class="group">
            <small>{row.name}</small>{#if line.to === null}<p class="hint">{l.nothing}</p>{:else}<p
                class="said"
                lang={row.code}
                dir="auto"
              >
                {line.to}
              </p>{/if}
          </div>
          <div class="acts">
            {#if !todo}<span class="hint done">
                <Icon name="check" size="small" />{line.by === "ai" || !work ? l.right : l.wrote}
              </span>{/if}
            {#if !fixed}
              {#if todo && line.to !== null}<Button
                  variant="quiet"
                  state={busy ? "disabled" : "rest"}
                  aria-label={l.says(l.right, line.to)}
                  onclick={() => say(line, place)}
                >
                  <Icon name="check" size="small" />{l.right}
                </Button>{/if}
              <Button
                variant={line.to === null ? "quiet" : "plain"}
                state={busy ? "disabled" : "rest"}
                aria-label={l.says(line.to === null ? l.write : l.change, line.from)}
                onclick={() => edit(line, place)}
              >
                <Icon name="edit" size="small" />{line.to === null ? l.write : l.change}
              </Button>
            {/if}
          </div>
        {/if}
      </li>
    {/each}
  </ul>
  {#if !off && !(edits && waits) && !row.translating}
    <div class="group end">
      {#if ai && left.blank}<Button
          variant="quiet"
          state={busy === "translate" ? "busy" : busy ? "disabled" : "rest"}
          busyWord={common.sending}
          onclick={() => act("translate")}
        >
          {l.again}
        </Button>{/if}
      {#if open && !edits && !waits}<Button
          variant="quiet"
          state={busy ? "disabled" : "rest"}
          onclick={() => (sendsBack = true)}
        >
          {c.page.no(row.ask!.by)}
        </Button>{/if}
      {#if work}<Button variant="remove" state={busy ? "disabled" : "rest"} onclick={() => (asksRemove = true)}>
          {row.live ? w.remove.change : w.remove.button}
        </Button>{/if}
      {#if row.live && !edits}<Button
          variant="remove"
          state={busy ? "disabled" : "rest"}
          onclick={() => (asksOff = true)}
        >
          {w.off.button(row.name)}
        </Button>{/if}
    </div>
  {/if}
  {#if problem && !asksOff && !asksRemove}<FieldError text={problem} />{/if}
  {#if !off && work && !waits && !row.translating && !(open && edits)}
    <div class="foot">
      <Button
        wide
        state={busy === "send" ? "busy" : busy || left.left || at !== undefined ? "disabled" : "rest"}
        busyWord={l.sending}
        onclick={() => act("send")}
      >
        {left.left
          ? left.blank === left.left
            ? l.leftOwn(left.left)
            : l.left(left.left)
          : edits
            ? row.ask
              ? c.mine.again
              : c.mine.ask
            : open
              ? c.page.yes
              : l.send}
      </Button>
    </div>
  {/if}
</section>
<SendBack
  bind:open={sendsBack}
  {slug}
  language={row.code}
  by={row.ask?.by ?? null}
  onback={() => visit("/make?back")}
/>
<ConfirmCard
  bind:open={asksOff}
  question={w.off.ask(row.name)}
  line={w.off.line(row.name)}
  yes={w.off.yes}
  keep={w.off.keep}
  error={(asksOff && problem) || undefined}
  state={busy ? "busy" : "rest"}
  busyWord={w.off.busy}
  onyes={() => act("take-off")}
/>
<ConfirmCard
  bind:open={asksRemove}
  question={(row.live ? w.remove.change : w.remove.button) + "?"}
  line={w.remove.line}
  yes={row.live ? w.remove.change : w.remove.button}
  keep={w.remove.keep}
  danger
  error={(asksRemove && problem) || undefined}
  state={busy ? "busy" : "rest"}
  busyWord={l.saving}
  onyes={remove}
/>
{#if told}{#key told}<Toast message={told} ongone={() => (told = "")} />{/key}{/if}

<style>
  .lines {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .lines .panel {
    display: grid;
    gap: var(--space-3);
    padding: var(--space-4);
  }
  small {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .said {
    font-weight: var(--weight-strong);
    white-space: pre-line;
    overflow-wrap: anywhere;
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }
  .lines :global(.button.quiet) {
    background: var(--felt);
  }
  .done,
  .wait {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
  .end {
    justify-items: start;
  }
  .foot {
    position: sticky;
    bottom: 0;
    z-index: var(--layer-top);
    padding-block: var(--space-3);
    background: var(--felt);
  }
</style>
