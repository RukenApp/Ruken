<!-- What staff wrote about an account, and the card to add to it (staff.html .noteq, .noted). A note is never changed or
     deleted, so there is nothing here to do that. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { NOTE_LONGEST, type Note } from "./rooms/find.browser.ts";
  import { waited } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Phase = "rest" | "asking" | "saving" | "failed" | "done";
  export interface Sample {
    phase: Phase;
    typed?: string;
  }
  let {
    id,
    own,
    notes,
    older,
    now,
    sample,
    blocked,
    asking = $bindable(false),
    onadded,
  }: {
    id: string;
    own: boolean;
    notes: Note[];
    /** The account has more than these. */ older: boolean;
    now: number;
    /** For the catalogue. */ sample?: Sample;
    blocked: boolean;
    asking?: boolean;
    onadded?: () => void;
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.staffNotes;
  const first = untrack(() => sample);
  let phase = $state<Phase>(first?.phase ?? "rest"),
    typed = $state(first?.typed ?? ""),
    says = $state(first?.typed ? words.shell.nogo : w.empty);
  let added = $state.raw<Note[]>([]),
    language = $state(false);
  const all = $derived([...added, ...notes]);
  // The same words pressed again keep the same key, so a save whose answer was lost is not a second note.
  let pending: { words: string; key: string } | undefined;

  let tile: HTMLElement;
  $effect.pre(() => {
    asking = phase === "asking" || phase === "saving" || phase === "failed";
  });
  /** The card took the focus, and the button it was opened from could not take it back while the card was up. */
  const refocus = () => void tick().then(() => giveFocus(tile?.querySelector("button"), { preventScroll: true }));

  function close() {
    typed = "";
    phase = "rest";
    refocus();
  }

  async function save() {
    const said = typed.trim();
    if (phase === "saving") return;
    if (!said) {
      says = w.empty;
      phase = "failed";
      return;
    }
    if (pending?.words !== said) pending = { words: said, key: crypto.randomUUID() };
    phase = "saving";
    try {
      const response = await send(
        "/api/staff/notes",
        { method: "POST", id: pending.key, body: { account: id, words: said } },
        ((url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_BUDGET_MS) })) as typeof fetch,
      );
      if (response.ok) {
        added = [(await response.json()) as Note, ...added];
        onadded?.();
        pending = undefined;
        typed = "";
        refocus();
      } else
        says = response.status === 429 ? words.shell.limited : response.status >= 500 ? words.failed : words.shell.nogo;
      phase = response.ok ? "done" : "failed";
    } catch {
      // It may have been kept, so nobody is told that nothing changed.
      says = words.failed;
      phase = "failed";
    }
  }
</script>

<div bind:this={tile} data-staff-notes data-state={phase} inert={blocked}>
  <Tile title={w.title}>
    {#if !own}<Button wide variant="quiet" onclick={() => (phase = "asking")}>{w.add}</Button>{/if}
    {#each all as note (note.id)}
      <article>
        <p>{note.words}</p>
        <small>{w.by(note.by ?? words.shell.left, waited(note.at, now, locale))}</small>
      </article>
    {:else}<p class="hint">{w.none}</p>{/each}
    {#if older}<p class="hint">{w.older}</p>{/if}
  </Tile>
</div>
{#if asking}
  <Card
    open
    scrolls
    beside
    look="solid"
    title={w.add}
    busy={phase === "saving"}
    holdsWords={!!typed.trim()}
    onlanguage={() => (language = true)}
    onclose={() => {
      if (phase !== "done") close();
    }}
  >
    <TextArea
      label={w.label}
      most={NOTE_LONGEST}
      bind:value={typed}
      disabled={phase === "saving"}
      oninput={() => {
        if (phase === "failed") phase = "asking";
      }}
      error={phase === "failed" && !typed.trim() ? says : undefined}
    />
    <p class="hint">{w.private} {w.hint}</p>
    {#snippet actions()}
      {#if phase === "failed" && typed.trim()}<FieldError text={says} />{/if}
      <Button wide state={phase === "saving" ? "busy" : "rest"} busyWord={words.shell.saving} onclick={save}>
        {w.save}
      </Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}
{#if phase === "done"}<Toast
    message={w.saved}
    stays={!!sample}
    ongone={() => {
      if (phase === "done") phase = "rest";
    }}
  />{/if}

<style>
  article {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-4);
    background: var(--felt);
    border-radius: var(--radius-field);
  }
  .hint {
    margin: 0;
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
