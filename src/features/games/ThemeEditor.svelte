<!-- Linktree's live preview beside the solid game.html#edit controls. -->
<script module lang="ts">
  type Step = "rest" | "colours" | "swap" | "font" | "banner";
  export type EditorState = Step | "adding" | "saving" | "saved" | "held" | "failed" | "leave";
</script>

<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import LanguageButton from "../../lib/ui/LanguageButton.svelte";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import ConfirmCard from "../../lib/ui/ConfirmCard.svelte";
  import { hides } from "../../lib/ui/hides.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickReviewWords } from "../../lib/words/reviews/index.ts";
  import { pickChangesWords } from "../../lib/words/changes/index.ts";
  import AchievementsList from "./AchievementsList.svelte";
  import GamePageScreen from "./GamePageScreen.svelte";
  import { fonts, preview, original, type Editor, type Look } from "./game-theme.ts";
  import type { GamePage } from "./page.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";

  let {
    game,
    editor,
    soon,
    initial = "rest",
    onclose,
  }: {
    game: GamePage;
    editor: Editor;
    soon?: boolean;
    initial?: EditorState;
    onclose: () => void;
  } = $props();
  const words = getWords(),
    w = pickMakerWords(words.locale).look;
  const choices = Object.keys(fonts) as Look["font"][];
  const steps = ["colours", "swap", "font", "banner"] as const;
  let now = $state<EditorState>(untrack(() => initial));
  let step: Step = "rest";
  const room = $derived(steps.find(key => key === now));
  let draft = $state<Look>(untrack(() => editor.look));
  let unsent = $state(false);
  let saved = $state<Look>(untrack(() => editor.look));
  let held = $state(untrack(() => editor.held));
  let rejected = $state(untrack(() => editor.rejected));
  let file = $state<File>();
  let image = $state("");
  let problem = $state("");
  let picked = $state<number>();
  let language = $state(false);
  let exiting = false;
  let input = $state<HTMLInputElement>();
  let body: HTMLDivElement;
  const look = $derived(preview(draft, editor.sets)!);
  const current = $derived(editor.sets.find(set => set.set === draft.set));
  const quickSets = $derived(
    current && !editor.sets.slice(0, 4).includes(current)
      ? [current, ...editor.sets.slice(0, 3)]
      : editor.sets.slice(0, 4),
  );
  const dirty = $derived(!!file || JSON.stringify(draft) !== JSON.stringify(saved));
  const busy = $derived(now === "saving" || now === "adding");
  const done = $derived(now === "saved" || now === "held");
  const shown = $derived({
    ...game,
    look: !draft.set && draft.font === "young" ? null : look,
    banner: image || game.banner,
  });

  $effect(() => {
    const url = image;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  });

  async function open(next: Step) {
    now = next;
    picked = undefined;
    problem = "";
    await tick();
    body.scrollTop = 0;
    giveFocus(body.querySelector("button"), { preventScroll: true });
  }
  function choose(set: number) {
    draft = { set, order: original.order, font: draft.font };
    void open("rest");
  }
  function swap(job: number) {
    problem = "";
    if (picked === undefined) {
      picked = job;
      return;
    }
    const order = [...draft.order];
    [order[picked], order[job]] = [order[job]!, order[picked]!];
    picked = undefined;
    const next = { ...draft, order };
    if (preview(next, editor.sets)) draft = next;
    else {
      problem = w.contrast;
      body.scrollTop = 0;
    }
  }
  function add(picture?: File) {
    if (!picture) return;
    if (input) input.value = "";
    if (picture.size > 5_000_000) {
      problem = w.size;
      return;
    }
    file = picture;
    image = URL.createObjectURL(picture);
    void open("rest");
  }
  async function save() {
    if (busy) return;
    problem = "";
    now = file ? "adding" : "saving";
    const json = JSON.stringify(draft);
    try {
      const response = await (file ? fetch : timedFetch)("/api/make/" + game.slug + "/look" + (file ? "/banner" : ""), {
        method: "POST",
        body: file ?? json,
        headers: file ? { "x-game-look": json } : { "content-type": "application/json" },
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        problem = error?.problem ?? w.failed;
        now = "failed";
      } else {
        // In a studio it can wait with what someone else changed, for an Owner to send.
        unsent = !!(
          response.status === 200 && ((await response.json().catch(() => null)) as { unsent?: boolean } | null)?.unsent
        );
        saved = draft;
        now = file ? "held" : "saved";
        if (file) {
          held = true;
          rejected = false;
          file = undefined;
          image = "";
        }
      }
    } catch {
      now = "failed";
    }
    body.scrollTop = 0;
  }
  export function confirmLeave() {
    if (exiting) return false;
    if (now === "leave") return true;
    if (busy) return true;
    if (!dirty) return false;
    step = room ?? "rest";
    now = "leave";
    return true;
  }
  function close() {
    if (!confirmLeave()) onclose();
  }
  function back(event: KeyboardEvent) {
    if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
    if (room) void open("rest");
    else close();
  }
</script>

<svelte:window onkeydown={back} />
<div class="editor" data-theme-editor="" data-state={now}>
  <div class="preview" inert>
    <GamePageScreen
      game={shown}
      reviewWords={pickReviewWords(words.locale)}
      own
      editing
      {soon}
      Achievements={hides("store") ? undefined : AchievementsList}
    />
  </div>
  <aside class="rk-solid" aria-label={w.title} inert={now === "leave"}>
    <header>
      {#if room}<IconButton
          icon="back"
          data-pad-back=""
          size="small"
          label={words.common.back}
          onclick={() => open("rest")}
        />{/if}
      <h2>{room ? w[room] : w.title}</h2>
      <LanguageButton onCard onclick={() => (language = true)} />
      <IconButton
        icon="close"
        data-pad-back={room ? undefined : ""}
        size="small"
        label={words.common.close}
        onclick={close}
      />
    </header>
    <div class="body" bind:this={body} inert={busy}>
      {#if problem || now === "failed"}<p role="alert">{problem || w.failed}</p>{/if}
      {#if done}<p role="status">
          {editor.edits
            ? pickChangesWords(words.locale).mine.saved
            : unsent
              ? pickChangesWords(words.locale).mine.unsent
              : now === "held"
                ? w.waiting
                : w.saved}
        </p>{/if}
      {#if !room || room === "colours"}
        {#if !room}<strong class="colors">{w.colors}</strong>{:else}<p>{w.book}</p>{/if}
        <div class="sets">
          {#each room ? editor.sets : quickSets as item (item.set)}
            <Button
              variant="quiet"
              aria-label={w.set(item.set)}
              aria-pressed={draft.set === item.set}
              onclick={() => choose(item.set)}
            >
              <span class="swatch">
                {#each item.colours as color, i (i)}<i style:background={color}></i>{/each}
              </span>
            </Button>
          {/each}
        </div>
      {/if}
      {#if !room}
        {#each steps as key (key)}
          <Button wide variant="plain" onclick={() => open(key)}>
            <span>{w[key]}</span>
            {#if key === "font"}<small>{w.fonts[draft.font]}</small>
            {:else if key === "banner"}<small>{file?.name ?? (held ? w.held : w.change)}</small>{/if}
            <Icon name="next" size="small" />
          </Button>
        {/each}
        {#if rejected && !file}<p>{w.rejected}</p>{/if}
      {:else if room === "swap"}
        {#if draft.set}
          <p>{w.choose}</p>
          {#each w.jobs as label, i (i)}
            <Button wide variant="plain" aria-pressed={picked === i} onclick={() => swap(i)}>
              <i style:background={[look.bg, look.card, look.text, look.accent][i]}></i>
              <span>{label}</span>{#if picked === i}<Icon name="check" size="small" />{/if}
            </Button>
          {/each}
        {:else}
          <p>{w.first}</p>
          <Button wide variant="quiet" onclick={() => open("colours")}>{w.colours}</Button>
        {/if}
      {:else if room === "font"}
        {#each choices as font (font)}
          <Button
            wide
            variant="plain"
            aria-pressed={draft.font === font}
            onclick={() => {
              draft = { ...draft, font };
              void open("rest");
            }}
          >
            <span class="sample" style:font-family={fonts[font]} style:font-weight={font === "bold" ? 800 : 400}>
              {w.fonts[font]}
            </span>
            {#if draft.font === font}<Icon name="check" size="small" />{/if}
          </Button>
        {/each}
      {:else}
        <p>{w.check}</p>
        {#if rejected}<p>{w.rejected}</p>{:else if held}<strong>{w.held}</strong>{/if}
        <p>{w.size}</p>
        <input
          hidden
          type="file"
          accept="image/jpeg,image/png,image/webp"
          bind:this={input}
          onchange={() => add(input?.files?.[0])}
        />
        <Button wide variant="quiet" onclick={() => input?.click()}><Icon name="up" />{w.add}</Button>
      {/if}
    </div>
    <footer>
      {#if !done}
        <Button
          state={busy ? "busy" : "rest"}
          busyWord={now === "adding" ? w.adding : words.common.saving}
          onclick={save}
        >
          {now === "failed" ? words.common.tryAgain : w.save}
        </Button>
      {/if}
      <Button variant={done ? "main" : "quiet"} state={busy ? "disabled" : "rest"} onclick={close}>
        {done ? words.common.done : w.later}
      </Button>
    </footer>
  </aside>
</div>
{#if language}<LanguagePicker solid bind:open={language} />{/if}
{#if now === "leave"}
  <ConfirmCard
    open
    question={words.card.leaveTitle}
    line={words.card.leaveLine}
    yes={words.card.leave}
    keep={words.card.keepEditing}
    onyes={() => {
      exiting = true;
      onclose();
    }}
    onclose={() => open(step)}
  />
{/if}

<style>
  .editor {
    height: 100dvh;
    padding-top: var(--window-top);
    display: grid;
    grid-template-columns: minmax(0, 1fr) min(42vw, var(--help-width-sideways));
    grid-template-rows: minmax(0, 1fr);
  }
  .preview {
    overflow: hidden;
  }
  /* The editor has no menu, so the page in it keeps no room for one. */
  .preview :global(.screen) {
    padding-left: 0;
  }
  .preview :global(.bento) {
    padding-top: var(--space-3);
  }
  aside {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    padding: var(--space-3);
    gap: var(--space-2);
    background: var(--felt);
    color: var(--chalk);
    box-shadow: var(--card-shadow);
    z-index: var(--layer-menu);
  }
  header,
  footer {
    display: flex;
    gap: var(--space-2);
    align-items: center;
  }
  header :global(.lang.card) {
    min-width: var(--target-small);
    min-height: var(--target-small);
  }
  h2 {
    font: var(--weight-text) var(--title-sm)/var(--line-tight) var(--font-display);
    margin: 0;
    flex: 1;
  }
  .body {
    overflow: auto;
    padding: var(--space-2);
  }
  p {
    margin: 0 0 var(--space-3);
    line-height: var(--line-text);
    color: var(--sage);
  }
  [role="alert"] {
    color: var(--wrong);
  }
  [role="status"] {
    color: var(--chalk);
    font-weight: var(--weight-strong);
  }
  strong {
    display: block;
    margin-bottom: var(--space-2);
  }
  .sets {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-3);
    margin-bottom: var(--space-2);
  }
  .body :global(.button),
  footer :global(.button) {
    padding-inline: var(--space-2);
    font-size: var(--text-md);
    gap: var(--space-2);
    line-height: var(--line-tight);
  }
  .body :global(.button.plain) {
    min-height: var(--target-small);
    border-radius: var(--radius-chip);
  }
  .body :global(.button.plain[aria-pressed="true"]) {
    background: var(--felt-raised);
  }
  .body :global(.button.plain > span) {
    flex: 1;
    text-align: left;
  }
  .sample {
    font-size: var(--text-lg);
  }
  small {
    max-width: 48%;
    overflow-wrap: anywhere;
    text-align: right;
    color: var(--sage);
    font: var(--weight-text) var(--text-sm)/var(--line-tight) var(--font-text);
  }
  .sets :global(.button) {
    padding: var(--space-1);
    min-height: var(--target-small);
    border-radius: var(--radius-chip);
  }
  .sets :global(.button[aria-pressed="true"]) {
    box-shadow: inset 0 0 0 var(--ring-width) var(--chalk);
  }
  .swatch {
    display: grid;
    width: 100%;
    grid-template-columns: repeat(4, 1fr);
    overflow: hidden;
    border-radius: var(--radius-chip);
    height: var(--face-small);
  }
  i {
    display: block;
    width: var(--icon);
    height: var(--icon);
    border-radius: var(--radius-round);
  }
  .swatch i {
    width: 100%;
    height: 100%;
    border-radius: var(--radius-none);
  }
  footer :global(.button) {
    flex: 1;
  }
  footer :global(.button.main) {
    flex: 2;
  }
  @media (orientation: portrait), (max-width: 43rem) {
    .editor {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr) min(72dvh, max(24rem, 48dvh));
    }
    aside {
      width: min(100%, var(--card-width-tablet));
      justify-self: center;
      border-top-left-radius: var(--radius-card);
      border-top-right-radius: var(--radius-card);
      padding-inline: var(--space-4);
    }
    .preview :global(.heading) {
      order: -1;
    }
    .preview :global(.banner) {
      order: -2;
      max-height: 16dvh;
    }
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    .colors {
      display: none;
    }
    aside {
      gap: var(--space-1);
      padding-block: var(--space-2);
    }
    .preview :global(.banner) {
      max-height: clamp(var(--target-small), calc(100dvh - 34rem), 15dvh);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    aside {
      padding: var(--space-2);
      gap: var(--space-1);
    }
    .preview :global(.hero) {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: var(--space-3);
    }
    .preview :global(.hero > section) {
      align-self: stretch;
      margin-bottom: 0;
    }
    .preview :global(.heading) {
      order: -1;
    }
    .preview :global(.banner) {
      max-height: 30dvh;
    }
    .body {
      padding-block: var(--space-1);
    }
    footer :global(.button) {
      min-height: var(--target-small);
    }
  }
  @media (max-height: 22rem) and (min-width: 30rem) and (orientation: landscape) {
    .body {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-content: start;
    }
    .body > :global(:not(.button.plain)) {
      grid-column: 1 / -1;
    }
    .body :global(.button.plain) {
      min-height: var(--target);
      padding: var(--space-1);
      font-size: var(--text-sm);
    }
    .body :global(.button.plain:has(small)) {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 0;
      text-align: left;
    }
    .body :global(.button.plain > small) {
      grid-column: 1;
      max-width: 100%;
      text-align: left;
    }
    .body :global(.button.plain:has(small) .icon) {
      grid-column: 2;
      grid-row: 1 / 3;
    }
    .body :global(.button.plain > i) {
      flex: none;
    }
    .body :global(.button.plain > span) {
      overflow-wrap: anywhere;
    }
  }
</style>
