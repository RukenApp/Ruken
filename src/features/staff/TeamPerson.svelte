<!-- One person on staff (staff.html #person1): their job, what is ticked for them, their sign-in and Stop access.
     Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick as shown, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { StaffJob } from "./jobs.ts";
  import { pressTeam, type PersonView } from "./rooms/people.browser.ts";
  import KeepClear from "./KeepClear.svelte";
  import StaffPage from "./StaffPage.svelte";
  import TeamAsk, { type Ask, type Picked } from "./TeamAsk.svelte";
  import { dayOf, monthOf, visit, waited } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  export interface Sample {
    ask?: Ask;
    picked?: Picked;
    saving?: string;
    says?: string;
    said?: string;
  }
  type Change = { do: string; tick?: string; on?: boolean; job?: string };
  let { view, onback, sample }: { view: PersonView; onback?: () => void; /** For the catalogue. */ sample?: Sample } =
    $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.person;
  const first = untrack(() => sample);
  let now = $state.raw(untrack(() => view)),
    ask = $state.raw(first?.ask);
  /** Which control is on its way, by its `data-do`. */
  let saving = $state(first?.saving ?? ""),
    says = $state(first?.says ?? "");
  let toast = $state.raw<{ message: string; failed?: boolean } | undefined>(
    first?.said ? { message: first.said } : undefined,
  );
  // The same press sent again keeps its key, so one whose answer was lost is not refused as a change someone else made.
  let pending: { body: string; key: string } | undefined;

  const job = $derived(words.jobs[now.job].name),
    left = $derived(now.off),
    changes = $derived(!now.shut && !left);
  const has = $derived(now.ticks.filter(({ state }) => state !== "off"));
  const facts = $derived.by(() => {
    if (left) return [w.offSince(dayOf(now.left!, locale), left.by ?? words.shell.left, left.why ?? "")];
    const since = now.since && monthOf(now.since, locale);
    const does = now.firstWeek ? words.jobs.firstWeek(job) : job;
    return [since ? w.since(does, since) : does, ...(now.pausedAt ? [w.pausedOn(dayOf(now.pausedAt, locale))] : [])];
  });
  const ticked = ({ state, by, at }: PersonView["ticks"][number]) =>
    state === "inJob" ? w.inJob : at ? w.ticked(by ?? words.shell.left, dayOf(at, locale)) : w.notTicked;

  /** What was done, in the words of the page as it is now. */
  const saidOf = ({ do: act, job }: Change, { name }: PersonView) =>
    ({
      job: w.made(name, words.jobs[job as StaffJob]?.name ?? ""),
      tick: w.saved,
      reset: w.resetDone(name),
      pause: w.isPaused(name),
      "let-back": w.letBackDone(name),
      end: w.isOff(name),
      "put-back": w.putBackDone(name),
    })[act] ?? w.saved;
  const nameOf = (change: Change) => (change.tick ? "tick-" + change.tick : change.do);

  /** The control that was pressed, or the first one under Stop access when the press took it away. */
  async function refocus(name: string) {
    await shown();
    // Under the page's own top row, whose buttons change nothing here.
    const page = document.querySelector('[data-staff-room="people"] main')!;
    const at = page.querySelector(`[data-do="${name}"]`) ?? page.querySelector("[data-stop]");
    const control = at?.closest("button") ?? at?.querySelector("button") ?? page.querySelector("button");
    giveFocus(control, { preventScroll: true });
    // The page can be longer than it was, as it is for someone put back.
    control?.scrollIntoView({ block: "nearest" });
  }

  function open(next: Ask) {
    if (saving) return;
    toast = undefined;
    says = "";
    ask = next;
  }
  function close() {
    if (!ask) return;
    const name = nameOf(ask);
    ask = undefined;
    void refocus(name);
  }

  async function press(change: Change) {
    if (saving) return;
    const body = { ...change, version: now.version },
      text = JSON.stringify(body),
      name = nameOf(change);
    if (pending?.body !== text) pending = { body: text, key: crypto.randomUUID() };
    saving = name;
    says = "";
    toast = undefined;
    const answer = await pressTeam<PersonView>("people/" + now.id, "PUT", pending.key, body, words);
    saving = "";
    if (!answer.now && answer.gone) return visit("/staff/people/" + now.id);
    if (answer.now) now = answer.now;
    if (answer.says !== undefined) {
      // The card was about the page as it was, so it goes once that is new.
      if (answer.now) ask = undefined;
      if (ask) says = answer.says;
      else {
        toast = { message: answer.says, failed: true };
        await refocus(name);
      }
      return;
    }
    ask = undefined;
    toast = { message: saidOf(change, now) };
    await refocus(name);
  }
</script>

<KeepClear />
<StaffPage
  {onback}
  title={words.team.title}
  room="people"
  back="/staff/people"
  phase={ask ? "asking" : saving ? "saving" : "ready"}
  blocked={!!ask}
>
  <h1>{now.own ? words.team.you(now.name) : now.name}</h1>
  <div>
    {#each facts as fact (fact)}<p>{fact}</p>{/each}
  </div>
  {#if now.shut}<p>{w[now.job === "owner" ? "owner" : now.shut]}</p>{/if}
  {#if now.shut === "own" && now.job === "owner"}<p>{w.ownPhone}</p>{/if}
  {#if now.firstWeek && !left}<Tile title={words.jobs.firstWeek(job)}>
      <Row
        title={words.firstWeek.of(now.name)}
        line={words.desk.rows.lookOver}
        href="/staff/people/{now.id}/first-week"
      />
    </Tile>{/if}
  {#if changes}<Button wide variant="quiet" data-do="job" onclick={() => open({ do: "job" })}>{w.change}</Button>{/if}
  {#if !left}
    <Tile title={w.can}>
      <p class="hint">{w.canLine}</p>
      <div>
        {#each changes ? now.ticks : has as one (one.room)}
          {@const { name } = words.ticks[one.room]}
          {@const line =
            one.room === "money" && now.pays ? pickMoneyDeskWords(locale).tick.line : words.ticks[one.room].line}
          {#if one.state === "inJob" || !changes}<div class="has">
              <span><b>{name}</b><small>{line + ". " + ticked(one)}</small></span><Icon name="check" />
            </div>
          {:else}
            <div data-do="tick-{one.room}">
              <Switch
                title={name}
                line={line + ". " + ticked(one)}
                state={saving === "tick-" + one.room ? "saving" : "rest"}
                bind:checked={() => one.state === "on", () => {}}
                onchange={on =>
                  on ? open({ do: "tick", tick: one.room }) : void press({ do: "tick", tick: one.room, on: false })}
              />
            </div>
          {/if}
        {/each}
      </div>
    </Tile>
  {/if}
  {#snippet side()}
    {#if !left}
      <Tile title={words.rooms.sign_in}>
        <p>
          {!now.setUp
            ? words.team.notYet
            : now.lastHere
              ? w.lastSeen(waited(now.lastHere, now.now, locale))
              : w.noSignIns}
        </p>
        {#if now.asked}<p class="asked">{w.asked}</p>{/if}
        {#if changes && now.setUp}<Button wide variant="quiet" data-do="reset" onclick={() => open({ do: "reset" })}>
            {w.lost}
          </Button>{/if}
      </Tile>
    {/if}
    {#if !now.shut}
      <div data-stop>
        <Tile title={left ? words.team.left : w.stop}>
          {#if left}
            <p>{w.putBackLine(job)}</p>
            <Button
              wide
              data-do="put-back"
              state={saving === "put-back" ? "busy" : "rest"}
              busyWord={words.shell.saving}
              onclick={() => press({ do: "put-back" })}
            >
              {w.putBack}
            </Button>
          {:else}
            {#if now.paused}<Button
                wide
                data-do="let-back"
                state={saving === "let-back" ? "busy" : "rest"}
                busyWord={words.shell.saving}
                onclick={() => press({ do: "let-back" })}
              >
                {w.letBack}
              </Button>
            {:else}<Button wide variant="quiet" data-do="pause" onclick={() => open({ do: "pause" })}>
                {w.pause}
              </Button>{/if}
            <Button wide variant="remove" data-do="end" onclick={() => open({ do: "end" })}>{w.off}</Button>
          {/if}
        </Tile>
      </div>
    {/if}
  {/snippet}
</StaffPage>
{#if ask}
  <TeamAsk
    {ask}
    view={now}
    picked={first?.picked}
    saving={!!saving}
    {says}
    onclose={close}
    onsend={change => press({ ...(change as Change), ...((change as Change).do === "tick" && { on: true }) })}
  />
{/if}
{#key toast}{#if toast}<Toast
      message={toast.message}
      kind={toast.failed ? "note" : "plain"}
      stays={!!first?.said}
      ongone={() => (toast = undefined)}
    />{/if}{/key}

<style>
  /* In line with the switches round it, with the tick where they have theirs. */
  .has {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: var(--target-big);
    padding: var(--space-2) var(--space-3) var(--space-2) 0;
    line-height: var(--line-tight);
  }
  .has span {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }
  b {
    font-weight: var(--weight-strong);
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
  /* The usual coral is hard to read on a tile. */
  [data-stop] :global(.remove) {
    color: var(--coral-light);
  }
  .asked {
    color: var(--coral-light);
    font-weight: var(--weight-strong);
  }
</style>
