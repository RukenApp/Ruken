<!-- Instagram Reels. studio.html#c-pick, #c-up, #c-up.nlap, #c-say and #c-sent. -->
<script lang="ts">
  import { onDestroy, tick, untrack } from "svelte";
  import { resolve } from "$app/paths";
  import type { PlayerState } from "../../../lib/machines/player.ts";
  import Button from "../../../lib/ui/Button.svelte";
  import ClipPlayer from "../../../lib/ui/ClipPlayer.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import ProgressBar from "../../../lib/ui/ProgressBar.svelte";
  import SearchField from "../../../lib/ui/SearchField.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import { giveFocus, giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCreatorsWords } from "../../../lib/words/creators/index.ts";
  import { isSampleSize, type ClipGame } from "../../creators/creators.browser.ts";
  import { endpoint, explain, measure, Refused, upload, write, type Start } from "./upload.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";
  import { together } from "../../../lib/words/together.ts";
  import { timedFetch } from "../../../lib/machines/budget.ts";

  type Step = "pick" | "file" | "say" | "sent";
  type State = "empty" | "reading" | "going" | "ready" | "stopped" | "refused" | "failed";
  let { start, sample }: { start: Start; sample?: { step: Step; phase: State; preview?: string } } = $props();
  const {
      locale,
      common: { sentence },
    } = getWords(),
    words = pickCreatorsWords(locale),
    { post: w } = words,
    { file: f } = w;
  const initial = untrack(() => start),
    story = untrack(() => sample);
  let step = $state<Step>(story?.step ?? (initial.uploaded ? "say" : initial.picked ? "file" : "pick")),
    heading = $state<HTMLElement>();
  let query = $state(""),
    results = $state.raw(initial.games),
    looking = $state(false),
    missed = $state(false);
  let game = $state.raw<ClipGame | null>(initial.picked),
    post = $state(initial.post),
    says = $state(initial.says);
  let input = $state<HTMLInputElement>(),
    phase = $state<State>(story?.phase ?? (initial.uploaded ? "ready" : "empty")),
    progress = $state(story ? 0.64 : 0),
    problem = $state("");
  let clipState = $state<PlayerState>("loading");
  let preview = $state(story?.preview ?? ""),
    info = $state(""),
    sending = $state(false),
    sendError = $state("");
  let file: File | undefined, search: AbortController | undefined, attempt: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let direct = $state(!!initial.picked);
  const total = $derived(direct ? 2 : 3);
  const number = $derived(step === "pick" ? 1 : step === "file" ? total - 1 : total);
  const going = $derived(phase === "going" || phase === "reading");
  const picked = $derived(step === "say" || step === "file");

  async function show(next: Step) {
    step = next;
    await tick();
    giveFocus(heading);
  }
  function clear() {
    attempt?.abort();
    file = undefined;
    if (preview.startsWith("blob:")) URL.revokeObjectURL(preview);
    clipState = "loading";
    preview = info = problem = sendError = "";
    progress = 0;
    phase = "empty";
  }
  // The top row's Back and the one at the foot go one step back, or leave the page on the first step.
  const stepBack = $derived(
    step === "say"
      ? () => void show("file")
      : step === "file" && !direct
        ? () => {
            clear();
            post = null;
            void show("pick");
          }
        : undefined,
  );
  onDestroy(() => {
    clearTimeout(timer);
    search?.abort();
    clear();
  });

  function find(text: string) {
    clearTimeout(timer);
    search?.abort();
    game = null;
    missed = false;
    const q = text.trim();
    looking = !!q;
    results = q ? [] : start.games;
    if (!q) return;
    const { signal } = (search = new AbortController());
    timer = setTimeout(async () => {
      try {
        const response = await timedFetch(endpoint + "?q=" + encodeURIComponent(q), { signal });
        if (!response.ok) throw new Error();
        const list = (await response.json()) as ClipGame[];
        if (!signal.aborted) results = list;
      } catch {
        if (!signal.aborted) missed = true;
      } finally {
        if (!signal.aborted) looking = false;
      }
    }, 200);
  }

  function stop() {
    clear();
    phase = "stopped";
    void giveLostFocus(() => heading);
  }
  async function pick(next: File) {
    if (!game || game.off || sending) return;
    clear();
    file = next;
    const { signal } = (attempt = new AbortController());
    const { bounds } = start;
    let writingFile = false;
    phase = "reading";
    try {
      if (next.size > bounds.bytes || !next.size) throw new Refused("size");
      preview = URL.createObjectURL(next);
      const { ms, wide } = await measure(preview, signal);
      if (signal.aborted) return;
      // The preview encoder treats the repository's short samples as full length. It checks the exact bytes on upload.
      const short = ms < bounds.least && !(start.preview && isSampleSize(next.size));
      const round = short ? Math.floor : ms > bounds.most ? Math.ceil : Math.round;
      const seconds = round(ms / 1000),
        minutes = Math.floor(seconds / 60);
      if (short || ms > bounds.most) {
        problem = together(sentence(f.is(minutes, seconds % 60)), short ? f.tooShort : f.tooLong);
        phase = "refused";
        return;
      }
      info = f.about(
        wide ? f.shape.wide : f.shape.upright,
        String(minutes) + ":" + String(seconds % 60).padStart(2, "0"),
      );
      phase = "going";
      if (!post) {
        const type =
          next.type ||
          (/\.mov$/i.test(next.name) ? "video/quicktime" : /\.webm$/i.test(next.name) ? "video/webm" : "video/mp4");
        const id = await write(null, { game: game.slug, bytes: next.size, type }, signal);
        if (signal.aborted) return;
        post = id;
      }
      writingFile = true;
      await upload(post, next, signal, part => {
        if (!signal.aborted) progress = part;
      });
      if (!signal.aborted) phase = "ready";
    } catch (error) {
      if (signal.aborted) return;
      phase = error instanceof Refused ? "refused" : "failed";
      problem =
        error instanceof Refused
          ? explain(error.message, game.name, words, sentence, bounds, writingFile)
          : together(sentence(f.failed), f.failedLine);
    } finally {
      if (!signal.aborted) await giveLostFocus(() => heading);
    }
  }
  async function send() {
    if (!post || !game || phase !== "ready" || sending) return;
    sending = true;
    sendError = "";
    const { signal } = (attempt = new AbortController());
    try {
      await write(post, { says: says.trim() || null, send: true }, signal);
      if (signal.aborted) return;
      clear();
      await show("sent");
    } catch (error) {
      if (!signal.aborted)
        sendError =
          error instanceof Refused
            ? explain(error.message, game.name, words, sentence, start.bounds, false)
            : w.say.failed;
    } finally {
      sending = false;
    }
  }
</script>

<RoomTop
  href={stepBack ? undefined : "/studio/creator"}
  label={step === "sent" ? words.home.title : w.title}
  say={!stepBack ? words.home.back : step === "say" ? w.toClip : w.toGame}
  inert={sending}
  onback={stepBack}
/>
<section
  class="studio rk-solid"
  class:question={step !== "sent"}
  data-plain
  data-posting={step}
  data-state={step === "pick" ? (looking ? "looking" : "ready") : step === "sent" ? "sent" : phase}
>
  {#if step === "sent"}
    <Icon name="check" size="big" />
    <h1 bind:this={heading} tabindex="-1">{w.sent.title}</h1>
    <p>{w.sent.line}</p>
    <a class="primary" href={resolve("/studio/creator")}>{words.home.back}</a>
    <Button
      variant="plain"
      onclick={() => {
        direct = false;
        post = null;
        says = query = "";
        find("");
        void show("pick");
      }}
    >
      {w.sent.another}
    </Button>
  {:else}
    <ProgressBar value={number / total} label={w.at(number, total)} />
    <strong class="hint">{w.at(number, total)}</strong>
    {#if step === "pick"}
      <h1 bind:this={heading} tabindex="-1">{w.game.title}</h1>
      <SearchField
        label={w.game.search}
        placeholder={w.game.search}
        maxlength={100}
        bind:value={query}
        search={looking ? "looking" : "idle"}
        oninput={find}
      />
      {#if missed}
        <p class="issue" role="alert">{w.game.failed}</p>
        <Button variant="quiet" onclick={() => find(query)}>{words.retry}</Button>
      {:else if !looking && !results.length}
        <p class="hint" role="status">{query.trim() ? w.game.none(query.trim()) : w.game.hint}</p>
      {:else if !query.trim()}<h2>{w.game.played}</h2>{/if}
      <div class="group">
        {#each results as item (item.slug)}
          <Button
            variant="quiet"
            aria-pressed={game?.slug === item.slug}
            state={item.off ? "disabled" : "rest"}
            onclick={() => {
              game = item;
            }}
          >
            {#if item.poster}<img src={item.poster} alt="" loading="lazy" />{/if}
            <span class="choice"><b>{item.name}</b><span>{item.maker}</span></span>
            {#if item.off}<span class="off">{w.game.off}</span>{:else if game?.slug === item.slug}<Icon
                name="check"
              />{/if}
          </Button>
        {/each}
      </div>
    {:else if game}
      <h1 bind:this={heading} tabindex="-1">
        {step === "say" ? w.say.title : direct && start.replace ? f.again(game.name) : f.title(game.name)}
      </h1>
      {#if game.off}
        <p>{w.game.isOff(game.name)}</p>
      {:else}
        {#if step === "file"}
          {#if direct && start.replace}<p class="panel">{f.againLine}</p>{/if}
          <p class="hint">{f.line}</p>
          <input
            hidden
            type="file"
            bind:this={input}
            accept="video/mp4,video/quicktime,video/webm"
            onchange={event => {
              const next = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (next) void pick(next);
            }}
          />
        {:else}
          <TextArea
            label={w.say.seen}
            placeholder={w.say.hint}
            most={start.bounds.letters}
            bind:value={says}
            disabled={sending}
          />
          {#if start.young}<p class="hint">{w.say.young}</p>{/if}
          {#if preview}
            <div class="preview" role="group" aria-label={w.say.preview}>
              <div class="film">
                <ClipPlayer
                  contained
                  fixedWide
                  solidSound
                  wide={preview}
                  label={words.clip.of(game.name)}
                  onstate={state => (clipState = state)}
                  sound={clipState === "playing" || clipState === "paused" || clipState === "ended"}
                />
              </div>
              <div class="group">
                <b>{start.name}</b><b>{game.name}</b><span class="hint">{words.clip.by(game.maker)}</span><span>
                  {says}
                </span>
              </div>
            </div>
          {/if}
        {/if}
        {#if going}
          <div class="panel group">
            <strong role="status">{step === "file" ? f.sending : w.say.wait}</strong>
            <ProgressBar
              value={progress}
              label={f.part(new Intl.NumberFormat(words.locale, { style: "percent" }).format(progress))}
            />
            <Button variant="plain" onclick={stop}>{f.stop}</Button>
          </div>
        {:else}
          {#if phase === "ready" && step === "file"}<p role="status">
              {f.ready}{#if info}
                · {info}{/if}
            </p>{/if}
          {#if phase === "stopped"}<p role="status">{f.stopped}</p>{/if}
          {#if problem}<p role="alert" class="issue">{problem}</p>{/if}
          {#if phase === "failed"}<Button onclick={() => file && pick(file)}>{words.retry}</Button>{/if}
          {#if step === "file"}
            <div class:drop={phase === "empty" || phase === "stopped"}>
              <Button variant="quiet" wide onclick={() => input?.click()}>
                <Icon name="film" />{phase === "empty" || phase === "stopped" ? f.pick : f.another}
              </Button>
            </div>
          {/if}
        {/if}
        {#if step === "say"}
          {#if sendError}<p role="alert" class="issue">{sendError}</p>{/if}
          <p class="hint">{w.say.yours}</p>
        {/if}
      {/if}
    {/if}
    <div class="split foot">
      {#if step === "say"}
        <Button variant="plain" state={sending ? "disabled" : "rest"} onclick={stepBack}>{w.back}</Button>
      {:else if step === "file" && !direct}
        <Button variant="plain" onclick={stepBack}>{w.back}</Button>
      {:else}
        <a
          href={step !== "pick" && start.post
            ? resolve("/studio/creator/clip/[post=id]", { post: start.post })
            : step !== "pick" && start.picked
              ? resolve("/g/[slug]", { slug: start.picked.slug })
              : resolve("/studio/creator")}
        >
          {w.back}
        </a>
      {/if}
      {#if step === "say"}
        <Button
          state={sending ? "busy" : phase === "ready" ? "rest" : "disabled"}
          busyWord={w.say.sending}
          onclick={send}
        >
          {sendError ? words.retry : w.say.send}
        </Button>
      {:else if !game?.off}
        <Button
          state={step === "pick"
            ? game
              ? "rest"
              : "disabled"
            : phase === "going" || phase === "ready"
              ? "rest"
              : "disabled"}
          onclick={() => show(picked ? "say" : "file")}
        >
          {w.next}
        </Button>
      {/if}
    </div>
  {/if}
</section>

<style>
  img {
    width: var(--target);
    aspect-ratio: 3 / 4;
    object-fit: cover;
    border-radius: var(--radius-box);
  }
  .choice {
    display: grid;
    gap: var(--space-1);
    text-align: left;
    padding-block: var(--space-3);
    flex: 1;
    min-width: 0;
  }
  /* Longer words leave the game's name its half. */
  .off:not(:lang(en)) {
    flex: 0 1 45%;
    font-size: var(--text-sm);
    text-align: right;
    overflow-wrap: break-word;
  }
  .choice span {
    color: var(--sage);
    font-weight: var(--weight-text);
  }
  .drop {
    padding: var(--space-6);
    border: var(--line) dashed var(--drop-edge);
    border-radius: var(--radius-drop);
  }
  .drop :global(.button) {
    min-height: var(--list-height);
  }
  .studio a.primary {
    background: var(--pay);
    color: var(--chalk);
    border-radius: var(--radius-button);
    min-height: var(--target);
    justify-content: center;
    text-decoration: none;
  }
  .preview {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    align-items: center;
    gap: var(--space-4);
  }
  .film {
    position: relative;
    aspect-ratio: 9 / 16;
    overflow: hidden;
    border-radius: var(--radius-field);
  }
  .film :global(.clip) {
    min-height: 0;
  }
  @media (min-width: 30rem) and (orientation: landscape) and (max-height: 31.25rem) {
    .preview {
      grid-template-columns: 5rem minmax(0, 1fr);
    }
    .drop {
      padding: var(--space-2);
    }
    .drop :global(.button) {
      min-height: var(--target);
    }
  }
</style>
