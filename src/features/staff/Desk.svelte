<!-- The Desk (staff.html #desk): what needs a person this morning, a question to the staff AI, and the rooms this person may
     open. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { tick, type ComponentProps } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import AskAi, { type Sample as AskAiSample } from "./AskAi.svelte";
  import AskCard, { type Sample as AskSample } from "./AskCard.svelte";
  import KeepClear from "./KeepClear.svelte";
  import type { DeskRow, DeskView } from "./rooms/desk.browser.ts";
  import type { Shell } from "./rooms/shell.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { age, dayOf, partOfDay, timeOf, toReport, visit } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  let {
    view,
    desk,
    sample,
    asked,
    onagain = async () => {},
  }: {
    view: Shell;
    desk: DeskView;
    /** Reads the page again. */ onagain?: () => Promise<void>;
    /** For the catalogue: the card of the first refund ask, and the Ask box. */ sample?: AskSample;
    asked?: AskAiSample;
  } = $props();
  const { locale } = getWords(),
    w = pickStaffWords(locale);
  const rooms = $derived(view.rooms.filter(({ id }) => id !== "desk")),
    finds = $derived(rooms.some(({ id }) => id === "find"));
  const job = $derived(view.firstWeek ? w.jobs.firstWeek(w.jobs[view.job].name) : w.jobs[view.job].name);
  let asks = $derived(desk.asks),
    said = $state({ message: "", bad: false });
  /** The ask whose card is open. */
  let open = $state<string>();
  let list: HTMLElement;
  const hello = $derived(w.desk[partOfDay(desk.now)](view.name));
  /** Everything that waits, the Owner's child safety cases with no report first. */
  const waits = $derived(desk.rows.reduce((sum, { n }) => sum + n, asks.length + (view.unreported?.count ?? 0)));
  /** Why nothing looks at new posts, for the Owner alone. While that is so, nobody reads that nothing waits. */
  const shut = $derived(desk.watch?.shut);
  /** What our AI stopped by itself. An account that can't be deleted isn't its doing. */
  const lanes = $derived(desk.watch?.stopped.filter(lane => lane !== "purge") ?? []);
  const lineOf = ({ n, of, since }: DeskRow) =>
    of !== undefined
      ? w.desk.checkLeft(n, of)
      : [w.desk.waiting(n), ...(since ? [w.desk.oldest(age(since, desk.now, locale))] : [])].join(" · ");

  const away = $derived.by(() => {
    if (!desk.away) return "";
    const { who, owner, until, cover } = desk.away,
      day = dayOf(until, locale),
      a = w.desk.away;
    return who === "own"
      ? `${a.own(day)}. ${cover ? a.ownLine(cover) : a.noCover}`
      : who === "cover"
        ? a.cover(owner, day)
        : a.other(owner, day, cover!);
  });
  const nameOf = (name: string | null) => name ?? w.shell.left;

  /** An answered ask goes, and the list takes the focus its button had. */
  const answered: ComponentProps<typeof AskCard>["onanswered"] = after => {
    asks = asks.flatMap(one => (one.id !== after.ask.id ? [one] : after.refund?.waits ? [after.refund.waits] : []));
    said = { message: after.said, bad: !after.done };
    void tick().then(() => giveFocus(list, { preventScroll: true }));
  };
  const late: ComponentProps<typeof AskCard>["onlate"] = async ({ id }) => {
    await onagain();
    await tick();
    return asks.some(one => one.id === id) ? null : pickMoneyDeskWords(locale).two.late;
  };
</script>

{#snippet harm()}<Row
    title={w.rooms.child_safety}
    href={rooms.find(({ id }) => id === "child_safety")?.href}
    line={toReport(view.unreported!, w)}
    fresh
  />{/snippet}
{#snippet side()}
  {#if rooms.length}
    <div class="rooms" inert={!!open}>
      <Tile title={w.shell.rooms}>
        <div>
          {#each rooms as { id, href } (id)}{#if id === "child_safety" && view.unreported}{@render harm()}{:else}<Row
                title={w.rooms[id]}
                {href}
              />{/if}{/each}
        </div>
      </Tile>
    </div>
  {/if}
{/snippet}

<KeepClear />
<StaffPage
  headed
  title={w.rooms.desk}
  room="desk"
  phase={rooms.length || asks.length ? "ready" : "empty"}
  side={rooms.length ? side : undefined}
>
  <h1 class="name">{hello}</h1>
  {#if waits || !shut}<p>{waits ? w.desk.waits(waits) : view.firstWeek ? w.desk.firstDays : w.desk.calm}</p>{/if}
  <small>
    {rooms.length && !(view.ticked && view.job === "read_only") ? `${job} · ${w.jobs[view.job].line}` : job}
  </small>
  {#if shut}<a data-shut href={resolve("/staff/ai")}>
      <Icon name="info" /><span><b>{w.desk.shut.title}</b><br />{w.desk.shut[shut]}</span><Icon name="next" />
    </a>{/if}
  <div class="list" tabindex="-1" bind:this={list}>
    {#if !rooms.length && !asks.length}<EmptyState
        icon="clock"
        title={w.desk.noRooms.title}
        line={w.desk.noRooms.line}
      />{/if}
    {#if away}<Tile title={desk.away!.who === "own" ? w.owner.away.title : w.desk.away.title(desk.away!.owner)}>
        <p data-away={desk.away!.who}>{away}</p>
      </Tile>{/if}
    {#if desk.rows.length || view.unreported}
      <Tile title={w.desk.brief.title}>
        <div data-morning>
          {#if view.unreported}{@render harm()}{/if}
          {#each desk.rows as row (row.id)}<Row
              title={w.desk.rows[row.id]}
              href={row.href}
              line={lineOf(row)}
              fresh={row.id === "care"}
            />{/each}
        </div>
        <small>{w.desk.brief.counts}</small>
      </Tile>
    {/if}
    {#if asks.length}
      <h2>{w.secondYes.title}</h2>
      {#each asks as ask, i (ask.id)}
        <AskCard
          {ask}
          now={desk.now}
          linked={finds}
          whole
          onlate={late}
          sample={i ? undefined : sample}
          blocked={!!open}
          bind:asking={
            () => open === ask.id,
            on => {
              if (on) open = ask.id;
              else if (open === ask.id) open = undefined;
            }
          }
          onanswered={answered}
        />
      {/each}
    {/if}
    {#if view.firstWeek}
      <Tile title={w.desk.week.title}>
        <p>{w.desk.week.line}</p>
        <Button wide onclick={() => visit("/staff/practice")}>{w.desk.week.go}</Button>
      </Tile>
    {/if}
    <AskAi rest={desk.rest} quiet={!!waits || !!shut || view.firstWeek} sample={asked} />
    {#if lanes.length}
      <Tile title={w.rooms.ai} more={w.shell.open} onmore={() => visit("/staff/ai")}>
        <div class="lines" data-ai-stopped>
          {#each lanes as lane (lane)}<p><b>{w.desk.stopped[lane]}</b></p>{/each}
        </div>
      </Tile>
    {/if}
    {#if desk.watch}
      <Tile title={w.desk.signIns.title} more={w.shell.open} onmore={() => visit("/staff/record?show=sign_ins")}>
        <div class="lines" data-watch>
          {#if desk.watch.stopped.includes("purge")}<p><b>{w.desk.stopped.purge}</b></p>{/if}
          {#each desk.watch.locked as { name, at }, i (i)}<p>
              <b>{w.desk.signIns.locked(nameOf(name), timeOf(at, locale))}</b>
            </p>{/each}
          {#each desk.watch.looks as { id, name, n } (id)}<p><b>{w.desk.looks(nameOf(name), n)}</b></p>{/each}
          {#each desk.watch.signIns as { name, at }, i (i)}<p>
              {w.desk.signIns.line(nameOf(name), at.map(one => timeOf(one, locale)).join(", "))}
            </p>{:else}<p>{w.desk.signIns.none}</p>{/each}
        </div>
      </Tile>
    {/if}
    {#if desk.solo && view.job === "owner"}
      <Tile title={w.desk.solo.title}>
        <p>{w.desk.solo.line}</p>
        <Button wide variant="quiet" onclick={() => visit("/staff/people")}>{w.desk.solo.hire}</Button>
      </Tile>
    {/if}
  </div>
</StaffPage>
{#if said.message}<Toast
    message={said.message}
    kind={said.bad ? "note" : "plain"}
    ongone={() => (said = { message: "", bad: false })}
  />{/if}

<style>
  .list {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .list:focus {
    outline: none;
  }
  /* The list of rooms can be taller than the screen, and one that sticks would keep its last rows out of reach. */
  :global([data-staff-room="desk"] main aside) {
    position: static;
  }
  /* The list on the left has them from here. */
  @media (min-width: 62.5rem) {
    .rooms {
      display: none;
    }
  }
  [data-shut] {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
    min-height: var(--target-big);
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-field);
    background: color-mix(in srgb, var(--coral) 22%, transparent);
    box-shadow: inset 0 0 0 var(--line) var(--coral);
    color: var(--chalk);
    text-decoration: none;
  }
  [data-shut] :global(.icon) {
    color: var(--coral-light);
  }
  .lines {
    display: grid;
    gap: var(--space-2);
  }
  b {
    font-weight: var(--weight-strong);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-md)/var(--line-tight) var(--font-display);
  }
</style>
