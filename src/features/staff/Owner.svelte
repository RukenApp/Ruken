<!-- The Owner room (staff.html #owner, .away, .handq, .gave, .solo): what only the Owner can do, who does everything else, when
     they are away, and what Ruken uses. Reference: Xbox Game Pass tiles, and its one card with one main action. -->
<script lang="ts">
  import { tick as drawn, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Calendar from "../../lib/ui/Calendar.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import AskCard from "./AskCard.svelte";
  import Invites from "./Invites.svelte";
  import CodeBox from "./money/CodeBox.svelte";
  import type { CodeProblem } from "./rooms/asks.browser.ts";
  import { inJob, TICK_ROOMS, type Tick } from "./jobs.ts";
  import type { OwnerView, Worker } from "./rooms/owner.browser.ts";
  import { personAddress, pressTeam } from "./rooms/people.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dayOf, dollars, visit } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  /** `asking` is the card that is open: away, or the room somebody is about to be given. */
  interface Sample {
    asking?: "away" | Tick;
    picked?: string;
    from?: string;
    until?: string;
    saving?: boolean;
    says?: string;
    /** The card that makes an invite. */ invite?: { places?: string; made?: string };
  }
  let {
    view,
    onback,
    onagain,
    sample,
  }: {
    view: OwnerView;
    onback?: () => void;
    /** Reads the room again. */ onagain: () => Promise<void>;
    /** For the catalogue. */ sample?: Sample;
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    w = words.owner,
    start = untrack(() => sample);
  /** The card that makes an invite is open, and which of the wait list's or the links' presses is being sent. */
  let inviting = $state(!!start?.invite),
    sending = $state("");
  let asking = $state(start?.asking),
    picked = $state(start?.picked ?? ""),
    saving = $state(!!start?.saving),
    says = $state(start?.says ?? ""),
    toast = $state({ message: "", bad: false }),
    /** The six numbers that giving a room takes, and why the last ones didn't count. */
    code = $state(""),
    problem = $state<CodeProblem>(),
    language = $state(false);
  let from = $state(start?.from),
    until = $state(start?.until),
    shown = $state(untrack(() => (start?.from ?? view.today).slice(0, 7)));
  /** Time away that is set and hasn't started. */
  const later = $derived(!!view.away && Date.parse(view.away.from) > view.now);
  /** The ask whose card is open. */
  let open = $state<string>();
  const leads = $derived(view.people.filter(({ job }) => job === "lead")),
    room = $derived(asking === "away" ? undefined : asking);
  const has = ({ job, ticks }: Worker, tick: Tick) => inJob(job, tick) || ticks.includes(tick);
  /** Whoever has the room by their job keeps it, so only a tick can be given or taken. */
  const takers = $derived(room ? view.people.filter(({ job }) => !inJob(job, room)) : []);
  const taker = $derived(takers.find(({ id }) => id === picked)),
    takes = $derived(!!taker && !!room && taker.ticks.includes(room)),
    gives = $derived(!!taker && !takes);
  const holders = (tick: Tick) =>
    view.people
      .filter(one => has(one, tick))
      .map(({ name }) => name)
      .join(", ") || w.who.nobody;
  const dayIn = (day?: string) => (day ? dayOf(day, locale) : "");

  function ask(what: "away" | Tick) {
    [asking, picked, says, toast, from, until, shown] = [
      what,
      what === "away" && leads.length === 1 ? leads[0]!.id : "",
      "",
      { message: "", bad: false },
      undefined,
      undefined,
      view.today.slice(0, 7),
    ];
    [code, problem] = ["", undefined];
  }
  async function focusOn(name: string) {
    await drawn();
    giveFocus(document.querySelector<HTMLElement>(`[data-change="${name}"]`));
  }
  /** Sends one press. The room is read again whatever came of it, as a press whose answer was lost was kept all the same. */
  async function press(name: string, path: string, body: object, said: string) {
    if (saving) return;
    [saving, says, problem] = [true, "", undefined];
    const answer = await pressTeam<object>(path, "PUT", crypto.randomUUID(), body, words);
    await onagain();
    saving = false;
    if (!answer.now && answer.code) return void ([code, problem] = ["", answer.code]);
    if (answer.says !== undefined)
      return void (asking ? (says = answer.says) : (toast = { message: answer.says, bad: true }));
    asking = undefined;
    toast = { message: said, bad: false };
    await focusOn(name);
  }
  /** The same for the wait list and the invite links. Letting someone in can empty what waits, so the list of rooms counts again. */
  async function pressInvites(name: string, body: object, said: string) {
    if (saving || sending) return false;
    [sending, says, toast] = [name, "", { message: "", bad: false }];
    const answer = await pressTeam<{ told?: boolean }>("owner/invites", "PUT", crypto.randomUUID(), body, words);
    await onagain();
    sending = "";
    if (answer.says !== undefined) {
      if (inviting) says = answer.says;
      else toast = { message: answer.says, bad: true };
      return false;
    }
    if (answer.now?.told === false) toast = { message: w.waiting.untold, bad: true };
    else if (said) toast = { message: said, bad: false };
    if (!inviting) await focusOn(document.querySelector(`[data-change="${name}"]`) ? name : "invites");
    return true;
  }
  const leave = () => {
    if (!from || !until) return;
    if (!picked) says = w.away.noCover;
    else
      void press(
        "away",
        "owner/away",
        { do: "away", from, until, cover: picked },
        from > view.today ? w.away.savedLater(dayIn(from)) : w.away.saved,
      );
  };
  function hand() {
    if (!taker || !room) return;
    const { name } = words.ticks[room];
    void press(
      room,
      "people/" + taker.id,
      { do: "tick", tick: room, on: !takes, version: taker.version, ...(!takes && { code }) },
      takes ? w.hand.took(name, taker.name) : w.hand.gave(name, taker.name),
    );
  }
</script>

<StaffPage
  {onback}
  title={w.title}
  room="owner"
  back="/staff/desk"
  phase={asking || open || inviting ? "asking" : saving || sending ? "saving" : "ready"}
  blocked={!!asking}
>
  <p>{view.people.length ? w.line : w.soloLine}</p>
  <div class="tiles" data-change="only" tabindex="-1">
    {#each view.asks as one (one.id)}
      <AskCard
        ask={one}
        now={view.now}
        linked
        blocked={!!asking || !!open}
        bind:asking={
          () => open === one.id,
          on => {
            if (on) open = one.id;
            else if (open === one.id) open = undefined;
          }
        }
        onanswered={async ({ said, done }) => {
          toast = { message: said, bad: !done };
          await onagain();
          await focusOn("only");
        }}
      />
    {/each}
    <Tile title={w.only}>
      <div data-lost>
        {#each view.lost as { id, name } (id)}<Row
            title={w.lost(name)}
            line={w.lostLine}
            href={personAddress(id)}
            fresh
          />{/each}
      </div>
      {#if !view.asks.length && !view.lost.length}<p>{w.none}</p>{/if}
      <Row
        title={words.ai.title}
        line={words.ai.spent(dollars(view.ai.spent, locale), dollars(view.ai.limit, locale))}
        href="/staff/ai"
      />
      <small>{w.always}</small>
    </Tile>
    <Invites
      view={view.invites}
      saving={sending}
      {says}
      onpress={pressInvites}
      onlanguage={() => (language = true)}
      bind:asking={inviting}
      sample={start?.invite}
    />
    <Tile title={w.away.title}>
      {#if view.away && later}
        <p data-away="later">
          {w.away.later(dayOf(view.away.from, locale), dayOf(view.away.until, locale))}{view.away.cover
            ? " · " + w.away.covers(view.away.cover.name)
            : ". " + words.desk.away.noCover}
        </p>
        <Button
          wide
          variant="quiet"
          data-change="away"
          state={saving && !asking ? "busy" : "rest"}
          busyWord={words.shell.saving}
          onclick={() => press("away", "owner/away", { do: "back" }, w.away.cancelled)}
        >
          {w.away.cancel}
        </Button>
      {:else if view.away}
        <p data-away="on">
          {view.away.cover
            ? w.away.on(dayOf(view.away.until, locale), view.away.cover.name)
            : words.desk.away.own(dayOf(view.away.until, locale)) + ". " + words.desk.away.noCover}
        </p>
        <Button
          wide
          data-change="away"
          state={saving && !asking ? "busy" : "rest"}
          busyWord={words.shell.saving}
          onclick={() => press("away", "owner/away", { do: "back" }, w.away.ended)}
        >
          {w.away.end}
        </Button>
      {:else}
        <p data-away="off">
          {!leads.length ? w.away.noLead : leads.length === 1 ? w.away.line(leads[0]!.name) : w.away.cover}
        </p>
        <Button
          wide
          variant="quiet"
          data-change="away"
          onclick={() => (leads.length ? ask("away") : visit("/staff/people"))}
        >
          {leads.length ? w.away.title : view.people.length ? w.away.addLead : words.desk.solo.hire}
        </Button>
      {/if}
    </Tile>
    <Tile title={view.people.length ? w.who.title : w.who.solo}>
      {#if view.people.length}
        <p>{w.who.line}</p>
        {#each TICK_ROOMS as tick (tick)}
          <div class="room" data-room={tick}>
            <span id="room-{tick}"><b>{words.ticks[tick].name}</b><small>{holders(tick)}</small></span>
            <Button variant="quiet" data-change={tick} aria-describedby="room-{tick}" onclick={() => ask(tick)}>
              {w.who.change}
            </Button>
          </div>
        {/each}
      {:else}
        <p>{words.desk.solo.line}</p>
        <Button wide variant="quiet" onclick={() => visit("/staff/people")}>{words.desk.solo.hire}</Button>
      {/if}
    </Tile>
    <Tile title={w.looks.title}>
      {#if !view.looks.length}<p>{w.looks.none}</p>{/if}
      <div data-looks>
        {#each view.looks as { id, name, n } (id)}<Row
            title={name ?? words.shell.left}
            line={w.looks.line(n)}
            href={personAddress(id)}
          />{/each}
      </div>
    </Tile>
    <Tile title={w.services.title} more={words.setUp.up.title} onmore={() => visit("/staff/set-up")}>
      <div data-services>
        {#each view.services as { name, use } (name)}
          <Row
            title={w.services.names[name]}
            line={use === "notUsed"
              ? w.services.notUsed
              : w.services.set + " · " + (use === "free" ? w.services.plan : w.services.own)}
          />
        {/each}
        <Row
          title={w.services.ai}
          line={w.services.month +
            " · " +
            words.ai.spent(dollars(view.ai.spent, locale), dollars(view.ai.limit, locale))}
        />
      </div>
    </Tile>
  </div>
</StaffPage>
{#if asking}
  <Card
    open
    scrolls
    beside={!room || !!takers.length}
    look="solid"
    title={room ? w.hand.title(words.ticks[room].name) : w.away.title}
    busy={saving}
    onlanguage={() => (language = true)}
    onclose={() => (asking = undefined)}
  >
    <div class="tiles" inert={saving}>
      {#if room}
        <p>{w.hand.line}</p>
        {#if takers.length}
          <ChoiceList
            label={w.hand.title(words.ticks[room].name)}
            bind:value={picked}
            choices={takers.map(({ id, name, job, ticks }) => ({
              value: id,
              title: name,
              line: ticks.includes(room) ? w.hand.has : words.jobs[job].name,
            }))}
          />
        {/if}
        {#if gives}<CodeBox bind:value={code} {problem} busy={saving} line={words.person.codeLine} />{/if}
        <Button wide variant="quiet" onclick={() => visit("/staff/people")}>{w.hand.add}</Button>
      {:else}
        <Calendar
          label={w.away.title}
          range
          first={view.today}
          bind:shown
          bind:from
          bind:to={until}
          onpick={() => (says = "")}
        />
        <p role="status">
          {from
            ? w.away.from +
              ": " +
              dayIn(from) +
              (until ? " · " + w.away.until + ": " + dayIn(until) : ". " + w.away.wrong)
            : w.away.pick}
        </p>
        <h2>{w.away.cover}</h2>
        <ChoiceList
          label={w.away.cover}
          choices={leads.map(({ id, name }) => ({ value: id, title: name }))}
          bind:value={picked}
        />
      {/if}
    </div>
    {#snippet actions()}
      {#if says}<FieldError text={says} />{/if}
      {#if !room}
        {#if picked}<p class="cover">{w.away.covers(leads.find(({ id }) => id === picked)?.name ?? "")}</p>{/if}
        <Button
          wide
          state={saving ? "busy" : from && until ? "rest" : "disabled"}
          busyWord={words.shell.saving}
          onclick={leave}
        >
          {w.away.save}
        </Button>
      {:else if takers.length}
        <Button
          wide
          state={saving ? "busy" : taker && (!gives || code.length === 6) ? "rest" : "disabled"}
          busyWord={words.shell.saving}
          onclick={hand}
        >
          {!taker ? w.who.change : takes ? w.hand.take(taker.name) : w.hand.go(taker.name)}
        </Button>
      {/if}
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}
{#if toast.message}<Toast
    message={toast.message}
    kind={toast.bad ? "note" : "plain"}
    ongone={() => (toast = { message: "", bad: false })}
  />{/if}

<style>
  .tiles {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .tiles:focus {
    outline: none;
  }
  /* A control that takes the focus stays clear of the top row and of a message at the foot. */
  .tiles :global(:is(button, a)) {
    scroll-margin-block: calc(var(--top-row-height) + var(--space-2)) var(--space-3);
  }
  :global(body:has(.toast)) .tiles {
    padding-bottom: calc(var(--toast-bottom) + 2 * var(--target));
  }
  :global(body:has(.toast)) .tiles :global(:is(button, a)) {
    scroll-margin-bottom: calc(var(--toast-bottom) + 2 * var(--target));
  }
  .room {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    padding-top: var(--space-3);
    border-top: var(--thin-line) solid var(--wash);
  }
  .room span {
    display: grid;
    flex: 1 1 10rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  b {
    font-weight: var(--weight-strong);
  }
  small {
    color: var(--sage);
  }
  .cover {
    margin: 0;
  }
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-md)/var(--line-tight) var(--font-display);
  }
</style>
