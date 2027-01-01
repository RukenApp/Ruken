<!-- A first week (staff.html #onboard and #myweek): the steps, and the calls someone else looks over. The person whose week
     it is sees their own, and whoever runs it looks over each call and lets them work alone. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick as shown, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import KeepClear from "./KeepClear.svelte";
  import LookOver from "./LookOver.svelte";
  import { told } from "./record-lines.ts";
  import type { CodeProblem } from "./rooms/asks.browser.ts";
  import type { WeekCall, WeekView } from "./rooms/first-week.browser.ts";
  import { howAddress } from "./rooms/how.browser.ts";
  import { pressTeam, type PersonView } from "./rooms/people.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import TeamAsk from "./TeamAsk.svelte";
  import { dayOf, visit } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  export interface Sample {
    open?: string;
    not?: boolean;
    typed?: string;
    alone?: boolean;
    saving?: boolean;
    says?: string;
    said?: string;
  }
  let { view, onback, sample }: { view: WeekView; onback?: () => void; /** For the catalogue. */ sample?: Sample } =
    $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.firstWeek;
  const first = untrack(() => sample);
  let now = $state.raw(untrack(() => view)),
    open = $state.raw(untrack(() => view.calls.find(({ id }) => id === first?.open)));
  let asking = $state(!!first?.alone),
    saving = $state(!!first?.saving),
    says = $state(first?.says ?? ""),
    problem = $state<CodeProblem>();
  let toast = $state.raw<{ message: string; failed?: boolean } | undefined>(
    first?.said ? { message: first.said } : undefined,
  );
  /** What the calls to look over are under, which takes the focus when the last one goes. */
  let list = $state<HTMLElement>();
  let pending: { about: string; key: string } | undefined;

  const person = $derived(now.person),
    { own, name } = $derived(person),
    runs = $derived(!person.shut && person.firstWeek);
  /** Oldest first, as the one that has waited longest. */
  const waiting = $derived(now.calls.filter(({ look }) => !look).toReversed()),
    looked = $derived(now.calls.filter(({ look }) => look));
  const title = $derived(
    own ? (person.firstWeek ? w.mine(name) : w.allDone) : person.firstWeek ? w.of(name) : w.isAlone(name),
  );
  const steps = $derived.by(() => {
    const { done, of, same } = now.practice,
      changed = looked.filter(({ look }) => !look!.agreed).length;
    return [
      { done: person.setUp, text: w.step.app },
      {
        done: !!of && done >= of,
        text: of ? w.step.practice(done, of) : words.practice.none,
        more: done ? w.same(same, done) : "",
      },
      { done: !person.firstWeek, text: w.step.live, more: looked.length ? w.calls(looked.length, changed) : "" },
    ];
  });
  /** Working alone is the next thing to press only once there is nothing left to do before it. */
  const finished = $derived(person.setUp && now.practice.done >= now.practice.of && !waiting.length);
  const calls: Record<string, string> = words.practice.calls;
  const said = (call: string) => (Object.hasOwn(calls, call) ? calls[call]! : call);
  const thing = ({ about }: WeekView["answers"][number]) => {
    if (!about) return words.rooms.practice;
    const kinds = words.record.about,
      text = (Object.hasOwn(kinds, about.kind) ? kinds[about.kind as keyof typeof kinds] : kinds.other)(about.name);
    return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
  };
  const line = ({ line, look }: WeekCall) => {
    const why = told(line, words).why,
      day = dayOf(line.at, locale),
      by = look?.by ?? words.shell.left;
    const then = look
      ? look.agreed
        ? words.lookOver.saidYes(by)
        : words.lookOver.saidNo(by, look.why ?? "")
      : own
        ? words.lookOver.waiting
        : "";
    return [day, why, then].filter(Boolean).join(" · ");
  };

  /** Sends one press, and shows the page as it is after it. True when a card over it has nothing left to ask. */
  async function press<T extends WeekView | PersonView>(
    address: string,
    body: object,
    take: (now: T) => void,
    done: () => string,
    code?: string,
  ) {
    if (saving) return false;
    const about = address + JSON.stringify(body);
    if (pending?.about !== about) pending = { about, key: crypto.randomUUID() };
    saving = true;
    says = "";
    problem = undefined;
    toast = undefined;
    const answer = await pressTeam<WeekView | PersonView>(address, "PUT", pending.key, { ...body, code }, words);
    saving = false;
    if (answer.now) {
      take(answer.now as T);
      toast = answer.says === undefined ? { message: done() } : { message: answer.says, failed: true };
      return true;
    }
    if (answer.gone) visit(location.pathname);
    says = answer.says;
    problem = answer.code;
    return false;
  }

  async function lookOver(agreed: boolean, why?: string) {
    const at = waiting.indexOf(open!),
      { href } = open!;
    if (
      !(await press<WeekView>(
        "look-over/" + open!.id,
        { agreed, why },
        next => (now = next),
        () => (agreed ? words.lookOver.agreed : href ? words.lookOver.disagreed : words.lookOver.disagreedOnly),
      ))
    )
      return;
    open = undefined;
    await shown();
    const rows = list?.querySelectorAll<HTMLElement>("button");
    giveFocus(rows?.[at] ?? rows?.[at - 1] ?? list);
  }
  async function alone(_: object, code?: string) {
    if (
      !(await press<PersonView>(
        "people/" + person.id,
        { do: "alone", version: person.version },
        next => (now = { ...now, person: next, calls: next.firstWeek ? now.calls : [] }),
        () => w.aloneDone(name),
        code,
      ))
    )
      return;
    asking = false;
    await shown();
    giveFocus(document.querySelector<HTMLElement>("[data-week]"));
  }
  async function shut(back: string) {
    open = undefined;
    asking = false;
    says = "";
    problem = undefined;
    await shown();
    giveFocus(document.querySelector<HTMLElement>(back));
  }
</script>

{#snippet call(one: WeekCall)}<Row
    title={told(one.line, words).said}
    line={line(one)}
    href={own ? undefined : (one.href ?? undefined)}
  />{/snippet}

<KeepClear />
<StaffPage
  {onback}
  headed
  title={own ? words.rooms.first_week : words.team.title}
  room={own ? "first_week" : "people"}
  back={own ? "/staff/desk" : "/staff/people/" + person.id}
  phase={open || asking ? "asking" : saving ? "saving" : person.firstWeek ? "ready" : "alone"}
  blocked={!!open || asking}
>
  <h1 class={["title", own && "name"]} tabindex="-1" data-week>{title}</h1>
  <p>
    {own
      ? person.firstWeek
        ? w.mineLine
        : w.allDoneLine
      : person.since
        ? w.started(words.jobs[person.job].name, dayOf(person.since, locale))
        : words.jobs[person.job].name}
  </p>
  <Tile title={own ? w.yours : w.steps}>
    <ul>
      {#each steps as { done, text, more } (text)}
        <li>
          <span class="mark" class:done><Icon name={done ? "check" : "clock"} /></span><span>
            <b>{text}</b><small>{[done ? w.finished : w.notYet, more].filter(Boolean).join(" · ")}</small>
          </span>
        </li>
      {/each}
    </ul>
    {#if own && person.firstWeek && now.practice.done < now.practice.of}<Button
        wide
        onclick={() => visit("/staff/practice")}
      >
        {now.practice.done ? w.go : words.practice.title}
      </Button>{/if}
    {#if runs && !person.left}<Button
        wide
        variant={finished ? "main" : "quiet"}
        data-do="alone"
        onclick={() => {
          toast = undefined;
          asking = true;
        }}
      >
        {w.alone}
      </Button>{/if}
  </Tile>
  {#if person.firstWeek && now.pages.length}<Tile title={words.how.title}>
      <div>
        {#each now.pages as { slug, title } (slug)}<Row title={w.step.read(title)} href={howAddress(slug)} />{/each}
      </div>
    </Tile>{/if}
  {#if own && person.firstWeek}<Tile title={w.stuck}><p>{w.stuckLine}</p></Tile>{/if}
  {#snippet side()}
    <div class="side" inert={!!open || asking}>
      {#if own && now.calls.length}<Tile title={words.lookOver.yourCalls}>
          <div>
            {#each now.calls as one (one.id)}{@render call(one)}{/each}
          </div>
        </Tile>{/if}
      {#if !own && person.firstWeek}
        <div tabindex="-1" bind:this={list} data-calls>
          <Tile title={words.desk.rows.lookOver}>
            {#if !waiting.length}<p>{words.lookOver.none}</p>
            {:else if runs}<div>
                {#each waiting as one (one.id)}<Row
                    title={told(one.line, words).said}
                    line={line(one)}
                    onclick={() => {
                      toast = undefined;
                      open = one;
                    }}
                  />{/each}
              </div>
            {:else}<div>
                {#each waiting as one (one.id)}{@render call(one)}{/each}
              </div>{/if}
          </Tile>
        </div>
        {#if looked.length}<Tile title={words.lookOver.lookedOver}>
            <div>
              {#each looked as one (one.id)}{@render call(one)}{/each}
            </div>
          </Tile>{/if}
      {/if}
      {#if !own}
        <Tile title={w.answers(name)}>
          {#if !now.answers.length}<p>{w.noAnswers}</p>
          {:else}<div>
              {#each now.answers as one (one.id)}<Row
                  icon={one.call === one.team ? "check" : "close"}
                  title={thing(one)}
                  line={w.theirs(said(one.call), said(one.team))}
                />{/each}
            </div>{/if}
        </Tile>
      {/if}
    </div>
  {/snippet}
</StaffPage>
{#if open}<LookOver
    call={open}
    {name}
    not={first?.not}
    typed={first?.typed}
    {saving}
    {says}
    onsend={lookOver}
    onclose={() => {
      const at = waiting.indexOf(open!);
      void shut(`[data-calls] .row:nth-child(${at + 1})`);
    }}
  />{/if}
{#if asking}<TeamAsk
    ask={{ do: "alone" }}
    view={person}
    {saving}
    {says}
    {problem}
    onsend={alone}
    onclose={() => shut('[data-do="alone"]')}
  />{/if}
{#key toast}{#if toast}<Toast
      message={toast.message}
      kind={toast.failed ? "note" : "plain"}
      stays={!!first?.said}
      ongone={() => (toast = undefined)}
    />{/if}{/key}

<style>
  .title {
    margin: 0;
    font: var(--weight-text) var(--title-md)/var(--line-tight) var(--font-display);
    outline: none;
  }
  .side {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  [data-calls] {
    outline: none;
  }
  ul {
    display: grid;
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    gap: var(--space-3);
    line-height: var(--line-tight);
  }
  li span:last-child {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }
  .mark {
    color: var(--sage);
  }
  .done {
    color: var(--pay-light);
  }
  b {
    font-weight: var(--weight-strong);
  }
</style>
