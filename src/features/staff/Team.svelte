<!-- Everyone on staff (staff.html #people), and the button to add someone. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Face from "../../lib/ui/Face.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import AddPerson, { type Sample as AddSample } from "./AddPerson.svelte";
  import KeepClear from "./KeepClear.svelte";
  import { personAddress, type TeamRow, type TeamView } from "./rooms/people.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dayOf } from "./views.ts";

  let {
    view,
    onback,
    sample,
    said = "",
  }: { view: TeamView; onback?: () => void; /** For the catalogue. */ sample?: AddSample; said?: string } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.team;
  let now = $state.raw(untrack(() => view)),
    adding = $state(untrack(() => !!sample)),
    toast = $state(untrack(() => said));
  const here = $derived(now.people.filter(({ left }) => !left)),
    left = $derived(now.people.filter(({ left }) => left));
  /** Nobody else could give a second yes, or anything else, today. */
  const solo = $derived(!here.some(({ own, paused }) => !own && !paused));

  const dot = " · ";
  /** What the job is, and what stands out about them: `bad` when they can't get in. */
  function about({ id, job, firstWeek, paused, setUp, asked, left }: TeamRow) {
    const { name, line } = words.jobs[job];
    if (left) return { text: w.leftOn(name, dayOf(left, locale)), marks: [] };
    const marks = [
      ...(asked ? [{ text: w.lost, bad: true }] : []),
      ...(paused ? [{ text: w.paused, bad: true }] : []),
      ...(setUp ? [] : [{ text: w.notYet, bad: false }]),
      ...(now.calls[id] ? [{ text: w.calls(now.calls[id]), bad: false }] : []),
    ];
    return {
      text: [firstWeek ? words.jobs.firstWeek(name) : name, ...(marks.length ? [] : [line])].join(" · "),
      marks,
    };
  }
</script>

{#snippet rows(people: TeamRow[])}
  <div>
    {#each people as person (person.id)}
      {@const { text, marks } = about(person)}
      <Row title={person.own ? w.you(person.name) : person.name} href={personAddress(person.id)}>
        {#snippet picture()}<span aria-hidden="true">
            <Face src={person.photo ?? undefined} name={person.name} />
          </span>{/snippet}
        {#snippet line()}{text}{#each marks as { text, bad } (text)}{dot}<b class:bad>{text}</b>{/each}{/snippet}
      </Row>
    {/each}
  </div>
{/snippet}

<KeepClear />
<StaffPage
  {onback}
  title={w.title}
  room="people"
  back="/staff/desk"
  phase={adding ? "adding" : "ready"}
  blocked={adding}
>
  <p>{solo ? w.soloLine : w.line}</p>
  <Button
    wide
    onclick={() => {
      toast = "";
      adding = true;
    }}
  >
    {w.add}
  </Button>
  {#if solo}<Tile title={w.first}><p>{w.firstLine}</p></Tile>{/if}
  <Tile title={words.find.states.staff}>{@render rows(here)}</Tile>
  {#if left.length}<Tile title={w.left}>{@render rows(left)}</Tile>{/if}
</StaffPage>
{#if adding}
  <AddPerson
    view={now}
    {sample}
    onclose={() => (adding = false)}
    onadded={(next, name) => {
      now = next;
      toast = w.adding.added(name);
    }}
  />
{/if}
{#if toast}<Toast message={toast} stays={!!said} ongone={() => (toast = "")} />{/if}

<style>
  b {
    color: var(--chalk);
    font-weight: var(--weight-strong);
  }
  .bad {
    color: var(--coral-light);
  }
</style>
