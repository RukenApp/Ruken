<!-- How we do it (staff.html #howto): one page of steps for each room, what Ruken AI would change on it, and the card that
     changes it by hand. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick as shown, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import KeepClear from "./KeepClear.svelte";
  import { HOW_LONGEST, stepsOf, type HowView } from "./rooms/how.browser.ts";
  import { pressTeam } from "./rooms/people.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dayOf, visit } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Act = "edit" | "take" | "leave";
  export interface Sample {
    typed?: string;
    empty?: boolean;
    clash?: boolean;
    saving?: Act;
    says?: string;
    said?: string;
  }
  let {
    view,
    onback,
    sample,
  }: { view: HowView; onback?: () => void; /** For the catalogue. `typed` opens the card. */ sample?: Sample } =
    $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.how;
  const first = untrack(() => sample);
  let now = $state.raw(untrack(() => view)),
    open = $state(untrack(() => view.open)),
    editing = $state(first?.typed !== undefined),
    typed = $state(first?.typed ?? "");
  /** Someone else changed the page while this one was being written. */
  let clash = $state(!!first?.clash);
  let empty = $state(!!first?.empty),
    saving = $state(first?.saving),
    says = $state(first?.says ?? ""),
    language = $state(false);
  let toast = $state.raw<{ message: string; failed?: boolean } | undefined>(
    first?.said ? { message: first.said } : undefined,
  );
  let heading = $state<HTMLElement>();
  let pending: { about: string; key: string } | undefined;

  const page = $derived(now.pages.find(({ slug }) => slug === open)!),
    steps = $derived(stepsOf(page.body)),
    { suggestion } = $derived(page);
  /** Only what a suggestion changes, or all of it when it puts the same steps in another order. */
  const change = $derived.by(() => {
    const next = stepsOf(suggestion?.body ?? ""),
      gone = steps.filter(step => !next.includes(step)),
      fresh = next.filter(step => !steps.includes(step));
    return { gone, fresh: gone.length || fresh.length ? fresh : next, adds: !gone.length && !!fresh.length };
  });

  /** Sends one press, and shows the page as it is after it. */
  async function press(act: Act, body: object) {
    if (saving) return;
    const address = "how/" + page.slug,
      about = address + JSON.stringify(body);
    if (pending?.about !== about) pending = { about, key: crypto.randomUUID() };
    saving = act;
    says = "";
    clash = false;
    toast = undefined;
    const answer = await pressTeam<HowView>(address, "PUT", pending.key, { do: act, ...body }, words);
    saving = undefined;
    if (!answer.now) {
      if (answer.gone) visit(location.pathname);
      says = answer.says;
      await shown();
      if (act !== "edit") giveFocus(document.querySelector<HTMLElement>(`[data-do="${act}"]`));
      return;
    }
    now = answer.now;
    // What was typed stays when someone changed the page meanwhile, so it can be read against the page as it is now.
    if (act === "edit" && answer.says !== undefined) {
      clash = true;
      return;
    }
    toast =
      answer.says === undefined
        ? { message: { edit: w.saved, take: w.taken, leave: w.left }[act] }
        : { message: answer.says, failed: true };
    editing = false;
    await shown();
    if (act === "edit") giveFocus(document.querySelector<HTMLElement>('[data-do="edit"]'));
    else giveFocus(heading);
  }

  const since = $derived(page.changed?.at ?? null);
  function save() {
    empty = !typed.trim();
    // The same steps are no change, so nobody's name goes on one.
    if (typed.trim() && stepsOf(typed).join("\n") === steps.join("\n")) void shut();
    else if (!empty) void press("edit", { body: stepsOf(typed).join("\n"), since });
  }
  function start() {
    typed = steps.join("\n");
    empty = clash = false;
    says = "";
    toast = undefined;
    editing = true;
  }
  async function shut() {
    editing = false;
    says = "";
    await shown();
    giveFocus(document.querySelector<HTMLElement>('[data-do="edit"]'));
  }
</script>

{#snippet list(steps: string[])}<ul>
    {#each steps as step, i (i)}<li>{step}</li>{/each}
  </ul>{/snippet}

{#snippet side()}
  {#if suggestion}
    <div inert={editing}>
      <Tile title={w.suggested}>
        <small>{w.by}</small>
        {#if change.gone.length}<h3>{w.before}</h3>
          {@render list(change.gone)}{/if}
        {#if change.fresh.length}<h3>{change.adds ? w.add : w.after}</h3>
          {@render list(change.fresh)}{/if}
        {#if now.mayDecide}
          {#if says && !editing}<FieldError text={says} />{/if}
          <Button
            wide
            data-do="take"
            state={saving === "take" ? "busy" : saving ? "disabled" : "rest"}
            busyWord={words.shell.saving}
            onclick={() => press("take", { suggestion: suggestion!.id, since })}
          >
            {w.yes}
          </Button>
          <Button
            wide
            variant="quiet"
            data-do="leave"
            state={saving === "leave" ? "busy" : saving ? "disabled" : "rest"}
            busyWord={words.shell.saving}
            onclick={() => press("leave", { suggestion: suggestion!.id })}
          >
            {w.no}
          </Button>
        {:else}<p>{w.ownerOnly}</p>{/if}
      </Tile>
    </div>
  {/if}
{/snippet}

<KeepClear />
<StaffPage
  {onback}
  title={w.title}
  room="how"
  back="/staff/desk"
  phase={editing ? "editing" : saving ? "saving" : "ready"}
  blocked={editing}
  side={suggestion ? side : undefined}
>
  <p>{now.mayChange ? w.line : w.wrong}</p>
  <div inert={!!saving}>
    <Chips
      label={w.title}
      chips={now.pages.map(({ slug, title }) => ({ value: slug, label: title }))}
      value={[open]}
      onpick={slug => {
        open = slug;
        says = "";
        toast = undefined;
      }}
    />
  </div>
  <div class="page" tabindex="-1" bind:this={heading} data-how={page.slug}>
    <Tile title={page.title}>
      <ol>
        {#each steps as step, i (i)}<li><span>{step}</span></li>{/each}
      </ol>
      {#if page.changed}<small>{w.last(dayOf(page.changed.at, locale), page.changed.by)}</small>{/if}
      {#if now.mayChange}<Button
          wide
          variant="quiet"
          data-do="edit"
          state={saving ? "disabled" : "rest"}
          onclick={start}
        >
          {w.change}
        </Button>{/if}
    </Tile>
  </div>
</StaffPage>
{#if editing}
  <Card
    open
    scrolls
    beside
    look="solid"
    title={w.editing(page.title)}
    busy={!!saving}
    holdsWords={typed !== steps.join("\n")}
    onlanguage={() => (language = true)}
    onclose={shut}
  >
    <div class="typed" data-typing-field>
      <TextArea
        label={w.body}
        hint={w.hint}
        rows={8}
        most={HOW_LONGEST}
        disabled={!!saving}
        bind:value={typed}
        oninput={() => (empty = false)}
        error={empty ? w.empty : undefined}
      />
    </div>
    {#if clash}<h3>{w.before}</h3>
      {@render list(steps)}{/if}
    {#snippet actions()}
      {#if says || clash}<FieldError text={says || w.clash} />{/if}
      <Button wide state={saving ? "busy" : "rest"} busyWord={words.shell.saving} onclick={save}>{w.save}</Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}
{#key toast}{#if toast}<Toast
      message={toast.message}
      kind={toast.failed ? "note" : "plain"}
      stays={!!first?.said}
      ongone={() => (toast = undefined)}
    />{/if}{/key}

<style>
  .page {
    outline: none;
  }
  ol,
  ul {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  ol {
    counter-reset: step;
  }
  ol li {
    display: flex;
    gap: var(--space-3);
    counter-increment: step;
  }
  ol li::before {
    content: counter(step);
    flex: none;
    min-width: var(--space-4);
    color: var(--sage);
    font-weight: var(--weight-strong);
  }
  li span {
    min-width: 0;
  }
  h3 {
    margin: 0;
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .typed :global(textarea) {
      height: calc(var(--field-height) * 2);
      min-height: 0;
    }
  }
</style>
