<!-- One message from /contact: what they wrote, what the law or Ruken asks for, and the answer that closes it. The answer goes to
     them by email. Reference: Xbox Game Pass tiles, with one main action. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { outcomesOf, type Outcome } from "../letters/letters.browser.ts";
  import { pagesIn, REPLY_LONGEST, type LetterView } from "./rooms/letters.browser.ts";
  import { pressTeam } from "./rooms/people.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dueLine, momentOf } from "./views.ts";

  let {
    view: read,
    onback,
    sample,
  }: {
    view: LetterView;
    onback?: () => void;
    /** For the catalogue. */ sample?: { outcome?: Outcome | "asked"; says?: string };
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    w = words.letters,
    start = untrack(() => sample);
  /** What the answer to an outcome starts with, where everyone is told the same. */
  const startOf = (outcome: string) => {
    const said = outcome && outcome !== "asked" && w.outcomes[outcome as Outcome];
    return said && "start" in said ? said.start : "";
  };
  let now = $state<LetterView>();
  const view = $derived(now ?? read);
  const outcomes = $derived(outcomesOf(view.kind));
  let outcome = $state<string>(start?.outcome ?? ""),
    typed = $state(untrack(() => startOf(outcome))),
    saving = $state(false),
    says = $state(start?.says ?? "");
  /** The words a choice begins with, until somebody writes their own. */
  let begun = untrack(() => typed);
  let receipt = "",
    sent = "";

  const pages = $derived(pagesIn(view.where)),
    language = $derived(new Intl.DisplayNames(locale, { type: "language" }).of(view.language) ?? view.language);
  const known = $derived(
    [
      [w.facts.number, view.number],
      [w.facts.came, momentOf(view.at, locale)],
      [w.facts.name, view.name],
      [w.facts.email, view.email],
      [w.facts.phone, view.phone],
      [w.facts.address, view.address],
      [w.facts.language, language],
    ].filter((one): one is [string, string] => !!one[1]),
  );

  function pick(value: string) {
    outcome = value;
    if (typed !== begun) return;
    typed = begun = startOf(value);
  }
  async function answer() {
    if (saving || !outcome || !typed.trim()) return;
    saving = true;
    says = "";
    const body = { outcome, words: typed.trim() };
    // The same answer sent again is the same press. A changed one is a new one.
    if (sent !== JSON.stringify(body)) [receipt, sent] = [crypto.randomUUID(), JSON.stringify(body)];
    const done = await pressTeam<LetterView>("letters/" + view.id, "PUT", receipt, body, words);
    saving = false;
    if (done.now) {
      now = done.now;
      outcome = typed = begun = "";
    }
    says = done.says ?? "";
  }
</script>

<StaffPage
  title={words.rooms.letters}
  room="letters"
  back="/staff/letters"
  phase={view.answeredAt ? "answered" : "waits"}
  {onback}
>
  <h1 class="name">{w.kinds[view.kind]}</h1>
  {#if view.dueAt && !view.answeredAt}
    <p class="due" class:late={Date.parse(view.dueAt) < view.now}>
      {dueLine({ kind: view.kind, dueAt: view.dueAt }, view.now, locale, w)}
    </p>
  {/if}
  <Tile title={w.wrote}>
    {#each [[w.facts.work, view.work], [w.facts.where, view.where], [w.facts.words, view.words]] as [name, said] (name)}
      {#if said}<div>
          <small>{name}</small>
          <p class="wrote">{said}</p>
        </div>{/if}
    {/each}
    {#each pages as path (path)}
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- An address they wrote, on this site. -->
      <a href={path} target="_blank" rel="noopener noreferrer">{w.open("ruken.io" + path)}</a>
    {/each}
    {#if view.signed}<small>{w.signed}</small>{/if}
  </Tile>
  {#if view.answeredAt && view.outcome}
    <Tile title={w.outcomes[view.outcome].did}>
      <p>{momentOf(view.answeredAt, locale)}</p>
      <p class="wrote">{view.answer}</p>
      {#if !view.told}<FieldError text={w.untold(view.email)} />{/if}
    </Tile>
  {:else}
    {#if view.askedAt}
      <Tile title={w.asked}>
        <p>{momentOf(view.askedAt, locale)}</p>
        <p class="wrote">{view.asked}</p>
        {#if !view.told}<FieldError text={w.untold(view.email)} />{/if}
      </Tile>
    {/if}
    <Tile title={w.todo}>
      <ol>
        {#each w.steps[view.kind] as step (step)}<li>{step}</li>{/each}
      </ol>
    </Tile>
    <Tile title={w.reply}>
      <div inert={saving}>
        <ChoiceList
          label={w.reply}
          choices={[
            { value: "asked", title: w.ask },
            ...outcomes.map(value => ({ value, title: w.outcomes[value].did })),
          ]}
          bind:value={() => outcome, pick}
        />
      </div>
      <TextArea
        label={outcome === "asked" ? w.question : w.answer}
        hint={w.answerLine(language)}
        rows={6}
        most={REPLY_LONGEST}
        disabled={saving}
        bind:value={typed}
      />
      {#if says}<FieldError text={says} />{/if}
      <Button
        wide
        state={saving ? "busy" : outcome && typed.trim() ? "rest" : "disabled"}
        busyWord={words.shell.saving}
        onclick={answer}
      >
        {outcome === "asked" ? w.sendAsk : w.send}
      </Button>
    </Tile>
  {/if}
  {#snippet side()}
    <Tile title={w.who}>
      <dl>
        {#each known as [name, value] (name)}
          <div>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        {/each}
      </dl>
    </Tile>
  {/snippet}
</StaffPage>

<style>
  .name {
    margin: 0;
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  p {
    margin: 0;
  }
  .due {
    font-weight: var(--weight-strong);
  }
  .late {
    color: var(--wrong);
  }
  small,
  dt {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  .wrote {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    user-select: text;
  }
  a {
    display: inline-grid;
    align-items: center;
    min-height: var(--target);
    color: var(--pay-light);
    overflow-wrap: anywhere;
  }
  ol {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding-inline-start: var(--space-5);
  }
  dl {
    display: grid;
    gap: var(--space-3);
    margin: 0;
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
    user-select: text;
  }
</style>
