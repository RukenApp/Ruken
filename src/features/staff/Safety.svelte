<!-- Safety (staff.html #desk "Suspended and gone"): what waits for a second yes, then who is suspended or gone for good, and
     who was. Each opens their account, where a suspension is lifted. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack, type ComponentProps } from "svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import EmptyState from "../../lib/ui/EmptyState.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import AskCard, { type Sample as AskSample } from "./AskCard.svelte";
  import LookAgainRow from "./LookAgainRow.svelte";
  import type { LooksWaiting } from "./rooms/appeals.browser.ts";
  import { accountAddress } from "./rooms/find.browser.ts";
  import type { SafetyRow, SafetyView } from "./rooms/safety.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dayOf } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Sample = { answer?: AskSample; ended?: boolean };
  let {
    view,
    again,
    sample,
    onback,
  }: {
    view: SafetyView;
    /** The asks to look again that wait. */ again?: LooksWaiting;
    /** For the catalogue. Its answer is to the first ask. */ sample?: Sample;
    onback?: () => void;
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale),
    w = words.safety,
    { reasons } = words.standing;
  let asks = $derived(view.asks),
    held = $derived(view.held);
  let show = $state<string>(untrack(() => sample?.ended) ? "ended" : "now"),
    said = $state("");
  /** The ask whose card is open. */
  let open = $state<string>();
  let list: HTMLElement;

  const gone = $derived(held.filter(({ until }) => !until));
  /** Someone gone for good can still have days to run, which say nothing more about them. */
  const suspended = $derived(held.filter(one => one.until && !gone.some(({ account }) => account === one.account)));
  const empty = $derived(show === "ended" ? !view.ended.length : !held.length);
  const who = (name: string | null) => name ?? words.shell.left;

  /** Who said yes, or both people when there were two. */
  const yesBy = ({ by, yes }: SafetyRow) =>
    yes &&
    [
      yes.alone && yes.by === by ? words.secondYes.yes(who(by)) : w.two(who(by), who(yes.by)),
      yes.alone && words.shell.alone,
    ]
      .filter(Boolean)
      .join(" · ");

  /** An answered ask goes, and an account it closed joins the others. The list takes the focus its button had. */
  const answered: ComponentProps<typeof AskCard>["onanswered"] = after => {
    const { ask, standing, done } = after,
      hold = standing?.hold;
    asks = asks.flatMap(one => (one.id !== ask.id ? [one] : standing?.ask ? [standing.ask] : []));
    if (done === "yes" && hold && !hold.until)
      held = [
        {
          ...hold,
          account: ask.about.id,
          name: who(ask.about.name),
          by: ask.by,
          lifted: null,
          yes: { why: ask.why, by: view.you, alone: ask.seat === "alone" },
        },
        ...held,
      ];
    said = after.said;
    void tick().then(() => giveFocus(list, { preventScroll: true }));
  };
</script>

<StaffPage
  title={words.rooms.safety}
  room="safety"
  back="/staff/desk"
  phase={empty && !asks.length ? "empty" : "ready"}
  {onback}
>
  {#if again?.n}<LookAgainRow {...again} />{/if}
  <div class="list" tabindex="-1" bind:this={list}>
    {#if asks.length}
      <h2>{words.secondYes.title}</h2>
      {#each asks as ask, i (ask.id)}
        <AskCard
          {ask}
          now={view.now}
          linked
          sample={i ? undefined : sample?.answer}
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
      <h2>{w.title}</h2>
    {/if}
    <Chips
      label={w.title}
      chips={[
        { value: "now", label: w.now },
        { value: "ended", label: w.ended },
      ]}
      bind:value={
        () => [show],
        ([value]) => {
          if (value) show = value;
        }
      }
    />
    {#if empty}<EmptyState
        icon="check"
        title={show === "ended" ? w.noneEnded : w.none}
        line={show === "ended" ? undefined : w.noneLine}
      />
    {:else if show === "ended"}
      <Tile title={w.ended}>
        <div>
          {#each view.ended as { id, account, name, reason, until, lifted } (id)}
            <Row
              icon="you"
              title={name}
              line={reasons[reason] +
                " · " +
                (lifted ? w.lifted(who(lifted.by), dayOf(lifted.at, locale)) : w.endedOn(dayOf(until!, locale)))}
              href={accountAddress(account)}
            />
          {/each}
        </div>
      </Tile>
    {:else}
      {#if suspended.length}
        <Tile title={w.suspended}>
          <div>
            {#each suspended as { id, account, name, reason, until, by } (id)}
              <Row
                icon="lock"
                title={name}
                line={w.line(reasons[reason], dayOf(until!, locale), who(by))}
                href={accountAddress(account)}
              />
            {/each}
          </div>
        </Tile>
      {/if}
      {#if gone.length}
        <Tile title={w.gone}>
          {#if gone.every(({ yes }) => yes && !yes.alone)}<p class="hint">{w.goneLine}</p>{/if}
          <div>
            {#each gone as row (row.id)}
              <Row
                icon="block"
                title={row.name}
                line={w.goneBy(reasons[row.reason], dayOf(row.at, locale))}
                href={accountAddress(row.account)}
                below={row.yes ? both : undefined}
              />
              {#snippet both()}{row.yes!.why}<br />{yesBy(row)}{/snippet}
            {/each}
          </div>
        </Tile>
      {/if}
    {/if}
  </div>
</StaffPage>
{#if said}<Toast message={said} ongone={() => (said = "")} />{/if}

<style>
  .list {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  .list:focus {
    outline: none;
  }
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-md) / var(--line-tight) var(--font-display);
  }
  .hint {
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
