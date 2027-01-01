<!-- Xbox Game Pass pause menu, with the report and restart steps in the same modal. -->
<script module lang="ts">
  export type Panel =
    "reviews" | "extras" | "open" | "restart" | "problem" | "problem.unsafe" | "problemsent" | "problemsent.unsafe";
</script>

<script lang="ts">
  import { getContext, type Snippet, onMount, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import HintRow from "../../lib/ui/HintRow.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { waitOrLeave } from "../../lib/machines/budget.ts";
  import type { GamePreview } from "./ports.ts";

  let {
    game,
    side,
    muted,
    ready,
    offline,
    full,
    canFull,
    onfull,
    onmute,
    onkeep,
    onback,
    onrestart,
    shop,
    initial = "open",
    sample,
  }: {
    game: GamePreview;
    side: "left" | "right";
    muted: boolean;
    ready: boolean;
    offline: boolean;
    full: boolean;
    canFull: boolean;
    onfull: () => void;
    onmute: () => void;
    onkeep: () => void;
    onback: () => void;
    onrestart: () => void;
    /** The game's extras, when it has any for this person. */
    shop?: { title: string; whole?: string; list: Snippet; onwhole?: () => void };
    initial?: Panel;
    sample?: "busy" | "failed" | "picked";
  } = $props();
  const words = getWords(),
    w = words.playCard,
    r = words.report;
  const reviews = getContext<{ line: () => string; short?: () => string; body: Snippet<[() => void, () => void]> }>(
    "play-reviews",
  );
  const unsafeChoices = [r.reasons[1], r.reasons[2], r.reasons[3], r.reasons[4], r.other];
  const reasons = ["other", "hateful", "scam", "copied", "other"];
  let dialog: HTMLDialogElement;
  let panel = $state<Panel>(untrack(() => initial));
  let picked = $state(untrack(() => (sample ? 0 : -1)));
  let note = $state("");
  let status = $state<"rest" | "busy" | "failed">(
    untrack(() => (sample === "busy" || sample === "failed" ? sample : "rest")),
  );
  const unsafe = $derived(panel.endsWith(".unsafe"));
  const choices = $derived(unsafe ? unsafeChoices : w.broken);
  const sent = $derived(panel.startsWith("problemsent"));
  const title = $derived(
    panel === "reviews"
      ? words.gamePage.reviews
      : panel === "extras" && shop
        ? shop.title
        : panel === "open"
          ? w.paused
          : panel === "restart"
            ? w.confirm
            : sent
              ? r.thanks
              : w.problem,
  );
  let request: AbortController | undefined;
  onMount(() => {
    dialog.showModal();
    dialog.focus();
    return () => {
      request?.abort();
      dialog.close();
    };
  });
  function show(next: Panel) {
    request?.abort();
    panel = next;
    picked = -1;
    status = "rest";
    dialog.focus();
  }
  function wrapTab(event: KeyboardEvent) {
    if (event.key !== "Tab" || event.ctrlKey || event.metaKey) return;
    const controls = dialog.querySelectorAll<HTMLElement>("button:enabled, textarea:enabled");
    const first = controls[0],
      last = controls[controls.length - 1];
    if (event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }
  function back() {
    if (panel === "reviews" || panel === "extras") show("open");
    else if (panel === "problem.unsafe") show("problem");
    else if (panel === "problem") show("open");
    else onkeep();
  }
  async function send() {
    if (picked < 0 || status === "busy") return;
    const abort = (request = new AbortController());
    status = "busy";
    const reason = unsafe ? reasons[picked] : "broken";
    const details = [choices[picked], note.trim()].filter(Boolean).join("\n");
    const result = await fetch("/api/games/" + encodeURIComponent(game.slug) + "/report", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason, note: details }),
      signal: waitOrLeave(abort.signal),
    }).catch(() => null);
    if (abort.signal.aborted) return;
    if (result?.ok) show(unsafe ? "problemsent.unsafe" : "problemsent");
    else status = "failed";
  }
</script>

{#snippet word(long: string, short = long)}<span class="long">{long}</span><span class="short">{short}</span>{/snippet}
<dialog
  bind:this={dialog}
  class="rk-solid"
  data-play-card=""
  data-state={panel}
  data-side={side}
  class:small={sent || panel === "restart"}
  aria-label={title}
  onkeydown={wrapTab}
  oncancel={event => {
    event.preventDefault();
    back();
  }}
>
  {#if panel === "reviews" && reviews}
    {@render reviews.body(back, onkeep)}
  {:else if panel === "extras" && shop}
    <h2><IconButton icon="back" size="small" label={words.common.back} onclick={back} />{shop.title}</h2>
    <div class="body">{@render shop.list()}</div>
    <footer>
      <Button wide data-pad-first="" onclick={onkeep}><Icon name="play" filled />{w.keep}</Button>
      {#if shop.whole}<div class="links"><Button variant="link" onclick={shop.onwhole}>{shop.whole}</Button></div>{/if}
    </footer>
  {:else if panel === "open"}
    <header>
      <strong>{w.paused}</strong>
      <h2>{game.name}</h2>
    </header>
    <div class="body controls">
      <div class="maker"><Face name={game.maker} src={game.makerPhoto ?? undefined} size="small" />{game.maker}</div>
      {#if ready || canFull}
        <div class="pair">
          {#if ready}
            <Button variant="quiet" aria-pressed={!muted} onclick={onmute}>
              <Icon name={muted ? "muted" : "sound"} size="small" />{w.sound}
            </Button>
          {/if}
          {#if canFull}
            <Button variant="quiet" aria-pressed={full} onclick={onfull}>
              <Icon name={full ? "unfull" : "full"} size="small" />{w.full}
            </Button>
          {/if}
        </div>
      {/if}
      {#if reviews}
        <Button
          variant="quiet"
          state={offline ? "disabled" : "rest"}
          aria-label={reviews.line()}
          onclick={() => show("reviews")}
        >
          <Icon name="star" filled />{@render word(reviews.line(), reviews.short?.())}
        </Button>
      {/if}
      {#if shop}
        <Button variant="quiet" state={offline ? "disabled" : "rest"} onclick={() => show("extras")}>
          <Icon name="bag" size="small" />{shop.title}
        </Button>
      {/if}
      <Button variant="quiet" state={offline ? "disabled" : "rest"} aria-label={w.back} onclick={onback}>
        <Icon name="back" size="small" />{@render word(w.back, words.gamePage.title)}
      </Button>
    </div>
    <footer>
      {#if offline}<p class="offline" role="status">{w.offline}</p>{/if}
      <Button wide data-pad-first="" onclick={onkeep}><Icon name="play" filled />{w.keep}</Button>
      <div class="links">
        <Button variant="link" onclick={() => show("restart")}>{w.restart}</Button>
        <Button variant="link" state={offline ? "disabled" : "rest"} onclick={() => show("problem")}>
          {w.problem}
        </Button>
      </div>
    </footer>
  {:else if panel === "restart"}
    <h2>{w.confirm}</h2>
    <p>{w.saves(game.name)}</p>
    <footer>
      <Button wide onclick={onrestart}><Icon name="restart" />{w.restart}</Button>
      <Button wide variant="quiet" data-pad-first="" onclick={onkeep}>{w.keep}</Button>
    </footer>
  {:else if sent}
    <h2><Icon name="check" />{r.thanks}</h2>
    <p>{unsafe ? r.soon : w.sent(game.maker)}</p>
    <footer>
      <Button wide data-pad-first="" onclick={onkeep}><Icon name="play" filled />{w.keep}</Button>
      <Button wide variant="quiet" onclick={onback}>{w.back}</Button>
    </footer>
  {:else}
    <h2><IconButton icon="back" size="small" label={words.common.back} onclick={back} />{w.problem}</h2>
    <div class="body report" data-state={status}>
      <div class="choices">
        <b>{unsafe ? w.unsafeQuestion : r.question}</b>
        {#each choices as choice, i (choice)}
          <Button
            variant="quiet"
            aria-pressed={picked === i}
            data-pad-first={i === 0 ? "" : undefined}
            state={status === "busy" ? "disabled" : "rest"}
            onclick={() => (picked = i)}
          >
            {choice}{#if picked === i}<Icon name="check" size="small" />{/if}
          </Button>
        {/each}
        {#if !unsafe}
          <Button
            variant="quiet"
            state={status === "busy" ? "disabled" : "rest"}
            onclick={() => show("problem.unsafe")}
          >
            {w.unsafe}<Icon name="next" size="small" />
          </Button>
        {/if}
      </div>
      <TextArea
        label={r.otherLabel}
        placeholder={w.happened}
        bind:value={note}
        rows={2}
        most={450}
        disabled={status === "busy"}
      />
    </div>
    <footer>
      {#if status === "failed"}<p role="alert">{r.didntSend}</p>{/if}
      <Button wide state={picked < 0 ? "disabled" : status} onclick={send}>{picked < 0 ? r.pickReason : r.send}</Button>
      <Button wide variant="plain" onclick={onkeep}>{w.keep}</Button>
    </footer>
  {/if}
  <HintRow />
</dialog>

<style>
  dialog {
    --gap: var(--space-3);
    position: fixed;
    inset: calc(var(--gap) + var(--window-top)) auto auto var(--gap);
    margin: 0;
    padding: var(--space-6);
    width: min(var(--play-width), 100% - 2 * var(--gap));
    max-width: none;
    max-height: calc(100dvh - 2 * var(--gap) - var(--window-top) - var(--pad-keys-up, 0rem));
    overflow: auto;
    color: var(--chalk);
    background: var(--felt);
    border: none;
    border-radius: var(--radius-card);
    box-shadow: var(--play-shadow);
    text-shadow: none;
    overflow-wrap: anywhere;
    font: var(--weight-text) var(--text-md)/1.4 var(--font-text);
  }
  dialog[open] {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  dialog:focus {
    outline: none;
    box-shadow: var(--play-shadow);
  }
  dialog::backdrop {
    background: var(--play-dim);
  }
  dialog[data-side="right"] {
    left: auto;
    right: var(--gap);
  }
  dialog.small {
    inset: var(--window-top) 0 0;
    margin: auto;
    width: min(var(--card-width-upright), 100% - 2 * var(--space-4));
  }
  header,
  footer,
  .pair,
  .choices {
    display: grid;
    gap: var(--space-2);
  }
  header,
  footer,
  h2,
  p {
    flex: none;
  }
  strong {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  h2,
  .maker {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  h2 {
    font: var(--weight-text) var(--play-title)/1.12 var(--font-display);
    margin: 0;
  }
  p {
    margin: 0;
  }
  .maker {
    font-size: var(--text-lg);
    font-weight: var(--weight-strong);
  }
  .body {
    display: grid;
    flex: 1 1 auto;
    min-height: var(--target-small);
    overflow: auto;
    gap: var(--space-4);
    margin: calc(-1 * var(--space-2));
    padding: var(--space-2);
  }
  .pair {
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
  }
  .body :global(.button) {
    font-size: var(--text-md);
    padding: var(--space-2) var(--space-3);
    border-radius: var(--radius-field);
    gap: var(--space-2);
  }
  .controls > :global(.button),
  .choices :global(.button) {
    justify-content: start;
    text-align: left;
    line-height: 1.2;
  }
  .controls :global(.button) {
    border-radius: var(--radius-button);
    min-height: var(--play-control);
  }
  .choices :global(.button[aria-pressed="true"]) {
    color: var(--pay-light);
  }
  .choices :global(.icon) {
    margin-left: auto;
  }
  .short {
    display: none;
  }
  .offline {
    color: var(--play-warning);
    font-weight: var(--weight-strong);
  }
  footer :global(.main) {
    min-height: var(--play-action);
    font-size: var(--play-action-text);
  }
  .links {
    display: flex;
    justify-content: space-evenly;
  }
  .links :global(.link) {
    font-size: var(--text-md);
    color: var(--pay-light);
    text-decoration: none;
    padding: 0 var(--space-1);
  }
  @media (min-height: 31.3125rem) and (orientation: landscape) {
    dialog[data-state="extras"] {
      width: min(var(--play-extras), 100% - 2 * var(--gap));
    }
  }
  @media (orientation: portrait) {
    dialog {
      width: min(var(--card-width-upright), 100% - 2 * var(--gap));
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    dialog.small {
      inset: auto 0 0;
      width: 100%;
      border-radius: var(--radius-card-phone);
      border-bottom-left-radius: var(--radius-none);
      border-bottom-right-radius: var(--radius-none);
    }
    dialog[open]:has(.report) {
      inset: 0;
      width: 100%;
      height: 100%;
      max-height: 100dvh;
      border-radius: var(--radius-none);
      padding: calc(var(--space-4) + var(--window-top)) var(--space-4) var(--space-4);
      gap: var(--space-2);
    }
    .report {
      gap: var(--space-2);
    }
    .choices {
      row-gap: var(--space-1);
    }
    .choices b {
      line-height: 1.2;
    }
    .report :global(textarea) {
      min-height: var(--play-control);
      padding-block: var(--space-1);
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait) and (height < 40rem) {
    .report,
    .report :global(.field) {
      row-gap: var(--space-1);
    }
    .report :global(textarea) {
      line-height: 1.2;
    }
    .report + footer {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .report + footer p {
      grid-column: 1 / -1;
    }
    .report + footer :global(.button) {
      min-height: var(--target-small);
      padding-inline: var(--space-2);
    }
  }
  @media (min-width: 37.5625rem) and (orientation: portrait) {
    dialog.small {
      width: min(var(--card-width-tablet), 100% - 2 * var(--space-4));
    }
    .controls :global(.button) {
      min-height: var(--play-action);
      font-size: var(--play-tablet-text);
    }
  }
  @media (max-width: 37.5rem), (max-height: 36rem) {
    dialog[open] {
      padding: var(--space-5) var(--space-4);
      gap: var(--space-3);
    }
    .body :global(.button) {
      padding-inline: var(--space-2);
      min-height: var(--target-small);
    }
    .choices :global(.button) {
      font-size: var(--text-sm);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    dialog[open] {
      padding: var(--space-3) var(--space-5);
      width: min(var(--play-sideways), 100% - 2 * var(--gap));
      gap: var(--space-2);
    }
    header,
    .controls,
    footer {
      display: flex;
      align-items: center;
      gap: var(--space-3);
    }
    header strong {
      flex: none;
    }
    header h2 {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .controls {
      flex-wrap: wrap;
    }
    .controls {
      align-items: stretch;
      gap: var(--space-2);
    }
    .maker {
      flex: 0 0 100%;
    }
    footer > :global(.button) {
      flex: 1;
    }
    .pair,
    .short {
      display: contents;
    }
    .long {
      display: none;
    }
    .controls :global(.button) {
      flex: 1 1 0;
      min-width: 0;
      flex-direction: column;
      justify-content: center;
      gap: var(--space-1);
      padding: var(--space-1);
      font-size: var(--text-sm);
      text-align: center;
    }
    .controls :global(.button .icon) {
      width: var(--icon-small);
      height: var(--icon-small);
    }
    dialog[open]:has(.report) {
      width: calc(100% - 2 * var(--gap));
    }
    .report {
      grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
      align-items: start;
    }
    .choices {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .choices b {
      grid-column: 1 / -1;
      line-height: 1.2;
    }
    .choices :global(.button) {
      padding-block: var(--space-1);
    }
    .report :global(textarea) {
      min-height: var(--play-control);
      font-size: var(--text-md);
    }
    footer {
      flex-wrap: wrap;
    }
    footer p {
      width: 100%;
    }
    .offline {
      padding: var(--space-1) var(--space-3);
    }
    .links {
      gap: var(--space-3);
    }
  }
  @media (max-height: 22rem) and (min-width: 30rem) and (orientation: landscape) {
    dialog[open]:has(.report) {
      --gap: var(--space-2);
      padding-block: var(--space-2);
      gap: var(--space-1);
    }
    .choices {
      row-gap: var(--space-1);
    }
    .report + footer :global(.button) {
      min-height: var(--play-action);
    }
  }
</style>
