<!-- Adds someone to staff (staff.html #addp): their address, who that is, and what they will do. Reference: Xbox Game
     Pass's one card with one main action. -->
<script lang="ts">
  import { onDestroy, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { timedFetch } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import CodeBox from "./money/CodeBox.svelte";
  import type { CodeProblem } from "./rooms/asks.browser.ts";
  import { handleIn, type Found, type PersonFound } from "./rooms/find.browser.ts";
  import { ADDED_JOBS, pressTeam, type TeamView } from "./rooms/people.browser.ts";
  import { monthOf } from "./views.ts";

  /** `looking` until someone types an address and the answer is back. `unsure` is when it never came. */
  type Look = "blank" | "looking" | "found" | "none" | "unsure";
  export interface Sample {
    typed?: string;
    found?: PersonFound;
    look?: Look;
    job?: string;
    saving?: boolean;
    says?: string;
    code?: string;
    problem?: CodeProblem;
  }
  let {
    view,
    sample,
    onadded,
    onclose,
  }: {
    view: TeamView;
    /** For the catalogue. */ sample?: Sample;
    onadded: (now: TeamView, name: string) => void;
    onclose: () => void;
  } = $props();
  const members = getWords(),
    { locale } = members;
  const words = pickStaffWords(locale),
    w = words.team.adding;
  const first = untrack(() => sample);
  let typed = $state(first?.typed ?? ""),
    look = $state<Look>(first?.look ?? (first?.found ? "found" : "blank")),
    found = $state.raw(first?.found);
  let job = $state(first?.job ?? ""),
    saving = $state(first?.saving ?? false),
    says = $state(first?.says ?? ""),
    code = $state(first?.code ?? ""),
    problem = $state(first?.problem),
    open = $state(true),
    language = $state(false);
  let turn = 0,
    timer: ReturnType<typeof setTimeout> | undefined;
  // The same press sent again keeps its key, so one whose answer was lost is not refused as someone already on staff.
  let pending: { about: string; key: string } | undefined;
  onDestroy(() => clearTimeout(timer));

  const jobs = $derived(
    ADDED_JOBS.map(value => {
      const off = value === "lead" && !view.makesLeads;
      return { value, title: words.jobs[value].name, line: off ? w.lead : words.jobs[value].line, off };
    }),
  );
  /** Why the person found can't be added. The press asks again. */
  const not = $derived(
    !found
      ? ""
      : view.people.some(({ id, left }) => id === found!.id && left)
        ? w.was
        : { staff: w.already, paused: w.held, gone: w.held, leaving: w.leaving, member: "", maker: "" }[found.state],
  );
  const since = $derived(found && monthOf(found.since, locale));

  function type() {
    clearTimeout(timer);
    turn++;
    found = undefined;
    says = "";
    look = handleIn(typed) ? "looking" : "blank";
    if (look === "looking") timer = setTimeout(() => void find(), 250);
  }

  async function find() {
    const mine = ++turn,
      handle = handleIn(typed);
    look = "looking";
    says = "";
    let next: Look = "unsure",
      person: PersonFound | undefined,
      no = words.shell.loadFailed;
    try {
      // The sign in front says it is an address, so one made of numbers is never looked for as a phone number.
      const response = await send("/api/staff/find", { method: "POST", body: { q: "@" + handle } }, timedFetch);
      if (response.ok) {
        person = ((await response.json()) as Found).people.find(one => one.handle === handle);
        next = person ? "found" : "none";
      } else if (response.status === 429) no = words.shell.limited;
    } catch {
      /* It stays unsure, and the button tries again. */
    }
    // Someone typed on meanwhile.
    if (mine !== turn) return;
    found = person;
    look = next;
    if (next === "unsure") says = no;
  }

  async function add() {
    if (saving || !found || not || !job || code.length < 6) return;
    const { id, name } = found,
      about = id + job;
    if (pending?.about !== about) pending = { about, key: crypto.randomUUID() };
    saving = true;
    says = "";
    problem = undefined;
    const answer = await pressTeam<TeamView>("people", "POST", pending.key, { account: id, job, code }, words);
    saving = false;
    if (!answer.now) {
      // Numbers count once, so the next try takes new ones.
      if (answer.code) [code, problem] = ["", answer.code];
      says = answer.says;
      return;
    }
    onadded(answer.now, name);
    open = false;
  }
</script>

<Card
  bind:open
  scrolls
  beside
  look="solid"
  title={w.title}
  busy={saving}
  onlanguage={() => (language = true)}
  {onclose}
>
  <div class="who" data-typing-field data-add-person data-state={look} inert={saving}>
    <TextField
      label={w.label}
      placeholder={members.field.addressStart}
      inputmode="url"
      autocomplete="off"
      bind:value={typed}
      oninput={type}
    />
    <div aria-live="polite">
      {#if look === "looking"}<p>{words.shell.loading}</p>
      {:else if look === "none"}<p>{w.none}</p>
      {:else if found}
        <Row title={found.name}>
          {#snippet line()}{(not || w.since(since!)) + (found!.strikeCount ? " · " : "")}{#if found!.strikeCount}<b
                data-strikes
              >
                {words.standing.count(found!.strikeCount)}
              </b>{/if}{/snippet}
          {#snippet picture()}<span aria-hidden="true">
              <Face src={found!.photo ?? undefined} name={found!.name} />
            </span>{/snippet}
        </Row>
      {/if}
    </div>
  </div>
  <div class="job" inert={saving}>
    <h3>{w.job}</h3>
    <ChoiceList label={w.job} choices={jobs} bind:value={job} />
  </div>
  <p class="hint">{w.hint}</p>
  <CodeBox bind:value={code} {problem} busy={saving} line={words.person.codeLine} />
  {#snippet actions()}
    {#if says}<FieldError text={says} />{/if}
    {#if look === "unsure"}<Button wide onclick={find}>{words.shell.retry}</Button>
    {:else}<Button
        wide
        state={saving ? "busy" : found && !not && job && code.length === 6 ? "rest" : "disabled"}
        busyWord={words.shell.saving}
        onclick={add}
      >
        {w.go}
      </Button>{/if}
  {/snippet}
</Card>
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .who,
  .job {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
  b {
    color: var(--chalk);
    font-weight: var(--weight-strong);
  }
  h3,
  p {
    margin: 0;
  }
  h3 {
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
