<!-- Steam reply editor. On a phone the active editor takes the whole page. -->
<script lang="ts">
  import Icon from "../../lib/ui/Icon.svelte";
  import IconButton from "../../lib/ui/IconButton.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickTalkWords } from "../../lib/words/talks/index.ts";
  import { writer, type Access, type Answer } from "./talks.browser.ts";
  let {
    access,
    game,
    maker,
    closed,
    talk,
    target,
    editing,
    focusNow = false,
    onsaved,
    oncancel,
    onsignin,
    initial,
  }: {
    access: Access;
    game: string;
    maker: string;
    closed: boolean;
    talk: string;
    target?: Answer;
    editing?: boolean;
    focusNow?: boolean;
    onsaved: () => void;
    oncancel: () => void;
    onsignin: () => void;
    initial?: "failed" | "sending";
  } = $props();
  const w = pickTalkWords(getWords().locale);
  let text = $derived(editing ? (target?.words ?? "") : "");
  let phase = $derived(initial);
  let active = $state(false);
  const writing = $derived(!!(active || target || editing || text || phase));
  const view = $derived(
    phase ?? (editing ? "changing" : closed ? "closed" : access !== "rest" ? access : writing ? "replying" : "rest"),
  );
  const save = writer(status => {
    if (status === "done") {
      text = "";
      active = false;
      phase = undefined;
      onsaved();
    } else phase = status;
  });
  function submit() {
    const words = text.trim();
    if (editing && target) save("/api/replies/" + target.id, "PUT", { words });
    else save("/api/talks/" + talk + "/replies", "POST", { words, under: target?.id ?? null });
  }
  function cancel() {
    active = false;
    text = "";
    phase = undefined;
    oncancel();
  }
</script>

<section data-reply-box data-state={view} data-writing={writing}>
  {#if view === "closed"}<strong><Icon name="lock" size="small" />{w.closedBy(maker)}</strong>
  {:else if view === "signed-out"}<Button onclick={onsignin}>{w.signIn}</Button>
  {:else if view === "cant-yet"}<p>{w.players(game)}</p>
  {:else}
    {#if target}
      <div class="replyto">
        <Icon name={editing ? "edit" : "reply"} size="small" />
        {editing ? w.changing : w.replying(target.writer.name)}
        <IconButton icon="close" label={w.stop} disabled={phase === "sending"} onclick={cancel} />
      </div>
    {/if}
    <div
      class="editor"
      onfocusin={event => {
        if (event.target instanceof HTMLTextAreaElement) active = true;
      }}
    >
      <TextArea
        label={w.write}
        placeholder={w.write}
        bind:value={text}
        rows={writing ? 3 : 1}
        most={2000}
        disabled={phase === "sending"}
        {focusNow}
      />
      {#if phase === "failed"}<p role="alert">{w.failed}</p>{/if}
      <div class="actions">
        {#if writing && !target}<Button
            variant="plain"
            state={phase === "sending" ? "disabled" : "rest"}
            onclick={cancel}
          >
            {w.cancel}
          </Button>{/if}
        <Button
          onclick={submit}
          state={phase === "sending" ? "busy" : !text.trim() ? "disabled" : phase === "failed" ? "failed" : "rest"}
        >
          {editing ? w.save : w.send}
        </Button>
      </div>
    </div>
  {/if}
</section>

<style>
  section {
    --field-bg: var(--pg-bg);
    position: sticky;
    bottom: var(--space-3);
    z-index: calc(var(--layer-top) - 1);
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3);
    background: var(--pg-card);
    color: var(--pg-text);
    border-radius: var(--radius-tile);
  }
  strong,
  .replyto,
  .actions {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .replyto {
    color: var(--pg-soft);
  }
  .replyto :global(button) {
    margin-inline-start: auto;
  }
  .actions {
    flex-wrap: wrap;
    justify-content: end;
  }
  .editor {
    display: grid;
    gap: var(--space-2);
  }
  .editor :global(.label) {
    position: absolute;
    width: var(--thin-line);
    height: var(--thin-line);
    overflow: hidden;
    clip-path: inset(50%);
  }
  [data-writing="false"] .editor {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
  }
  [data-writing="false"] :global(textarea) {
    min-height: var(--target);
  }
  [data-writing="false"] :global(.under) {
    display: none;
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    [data-writing="true"] {
      position: static;
      z-index: auto;
      scroll-margin-top: calc(var(--top-row-height) + var(--space-3));
    }
    [data-writing="true"] :global(textarea) {
      scroll-margin-top: calc(var(--top-row-height) + var(--space-7));
    }
  }
  @media (max-height: 31.25rem) {
    [data-writing="true"] {
      padding: var(--space-2);
      gap: var(--space-1);
    }
    [data-writing="true"] :global(textarea) {
      min-height: var(--target);
      height: var(--target);
    }
  }
</style>
