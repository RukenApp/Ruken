<!-- The card each change to someone on staff opens (staff.html #person1 .roleq, .moneyq, .resetq, .pauseq, .outq). It says
     what will happen, and takes a job, a reason or a why. Reference: Xbox Game Pass's one card with one main action. -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import CodeBox from "./money/CodeBox.svelte";
  import type { CodeProblem } from "./rooms/asks.browser.ts";
  import type { Tick } from "./jobs.ts";
  import { ADDED_JOBS, OFF_REASONS, WHY_LONGEST, type PersonView } from "./rooms/people.browser.ts";

  export type Ask =
    { do: "job" | "reset" | "pause" | "end" | "alone" | "let-back" | "put-back" } | { do: "tick"; tick: Tick };
  export interface Picked {
    job?: string;
    reason?: string;
    typed?: string;
    code?: string;
  }
  let {
    ask,
    view,
    picked,
    saving,
    says,
    problem,
    onsend,
    onclose,
  }: {
    ask: Ask;
    view: PersonView;
    /** For the catalogue. */ picked?: Picked;
    saving: boolean;
    /** Why the last try changed nothing. */
    says: string;
    /** Why the six numbers of the last try didn't count. */ problem?: CodeProblem;
    onsend: (change: object, code?: string) => void;
    onclose: () => void;
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    w = words.person,
    pays = pickMoneyDeskWords(locale).tick;
  const start = untrack(() => picked);
  let job = $state(start?.job ?? ""),
    reason = $state(start?.reason ?? ""),
    typed = $state(start?.typed ?? ""),
    code = $state(start?.code ?? ""),
    noWhy = $state(false),
    language = $state(false);

  const { name } = $derived(view);
  const jobs = $derived(
    ADDED_JOBS.map(value => {
      const lead = value === "lead" && !view.makesLeads,
        now = value === view.job;
      return {
        value,
        title: words.jobs[value].name,
        line: now ? w.now : lead ? words.team.adding.lead : words.jobs[value].line,
        off: now || lead,
      };
    }),
  );
  const reasons = OFF_REASONS.map(value => ({ value, title: w.offReasons[value] }));
  /** The tick that lets someone move money says so, and whose money they can't. */
  const moves = $derived(ask.do === "tick" && ask.tick === "money" && !!view.pays);
  const newJob = $derived(ADDED_JOBS.find(one => one === job));
  const card = $derived(
    {
      job: {
        title: w.changing(name),
        line: w.changeLine,
        go: newJob ? w.make(name, words.jobs[newJob].name) : w.change,
      },
      tick: moves
        ? { title: pays.ask(name), line: w.tickLine, go: pays.yes(name) }
        : { title: ask.do === "tick" ? w.tick(words.ticks[ask.tick].name, name) : "", line: w.tickLine, go: w.tickYes },
      reset: { title: w.reset(name), line: w.resetLine, go: w.resetGo },
      pause: { title: w.pausing(name), line: w.pauseLine, go: w.pauseGo(name) },
      alone: {
        title: words.firstWeek.aloneAsk(name),
        line: words.firstWeek.aloneLine,
        go: words.firstWeek.aloneYes(name),
      },
      "let-back": { title: w.lettingBack(name), line: w.letBackLine, go: w.letBackGo(name) },
      "put-back": {
        title: w.puttingBack(name),
        line: w.putBackLine(words.jobs[view.job].name),
        go: w.putBackGo(name),
      },
      end: { title: w.taking(name), line: w.offLine, go: w.offGo(name) },
    }[ask.do],
  );
  const writes = $derived(ask.do === "pause" || (ask.do === "end" && reason === "other"));
  /** What gives someone more, or lets a new phone in as them, takes new numbers. */
  const coded = $derived(ask.do !== "pause" && ask.do !== "end");
  const waits = $derived(
    ask.do === "end" ? !reason : (ask.do === "job" && !job) || (coded && code.length < 6 && !saving),
  );
  // Numbers count once, so the next try takes new ones.
  $effect(() => {
    if (problem) code = "";
  });

  /** "Something else" is the last choice, so the box it asks for can come up below the card's foot. */
  const shows = (box: HTMLElement) => box.scrollIntoView({ block: "end" });

  function go() {
    noWhy = writes && !typed.trim();
    if (noWhy) return;
    onsend(
      {
        ...ask,
        ...(ask.do === "job" && { job }),
        ...(ask.do === "end" && { reason }),
        ...(writes && { why: typed.trim() }),
      },
      coded ? code : undefined,
    );
  }
</script>

<Card
  open
  scrolls
  beside
  look="solid"
  title={card.title}
  busy={saving}
  holdsWords={!!typed.trim()}
  onlanguage={() => (language = true)}
  {onclose}
>
  {#if ask.do === "tick"}<p>{moves ? pays.does(name) : words.ticks[ask.tick].line + "."}</p>{/if}
  <p>{card.line}</p>
  {#if ask.do === "job" || ask.do === "end"}
    <div class="choices" inert={saving}>
      {#if ask.do === "job"}<ChoiceList label={card.title} choices={jobs} bind:value={job} />{:else}<ChoiceList
          label={card.title}
          choices={reasons}
          bind:value={reason}
        />{/if}
    </div>
  {/if}
  {#if writes}
    <div class="typed" data-typing-field {@attach shows}>
      <TextArea
        label={w.sayWhy}
        rows={3}
        most={WHY_LONGEST}
        disabled={saving}
        bind:value={typed}
        oninput={() => (noWhy = false)}
        error={noWhy ? words.shell.noWhy : undefined}
      />
    </div>
  {/if}
  {#if coded}<CodeBox bind:value={code} {problem} busy={saving} line={w.codeLine} />{/if}
  {#snippet actions()}
    {#if says}<FieldError text={says} />{/if}
    <Button
      wide
      variant={ask.do === "end" ? "danger" : "main"}
      state={saving ? "busy" : waits ? "disabled" : "rest"}
      busyWord={words.shell.saving}
      onclick={go}
    >
      {card.go}
    </Button>
  {/snippet}
</Card>
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .choices {
    min-width: 0;
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .typed :global(textarea) {
      height: calc(var(--field-height) * 1.25);
      min-height: 0;
    }
  }
</style>
