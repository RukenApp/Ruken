<!-- Set up (staff.html #switches with .offq and .onq, and #upnow): what staff can turn off for everyone, and whether each part of
     Ruken works. Reference: Xbox Game Pass tiles, and its one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import AskCard from "./AskCard.svelte";
  import KeepClear from "./KeepClear.svelte";
  import LookSwitches, { type Sample as LookSample } from "./LookSwitches.svelte";
  import ReasonCard from "./ReasonCard.svelte";
  import { needsTwo } from "./rooms/asks.browser.ts";
  import { pressTeam, WHY_LONGEST } from "./rooms/people.browser.ts";
  import {
    OFF_CODES,
    SERVICES,
    switchWords,
    type SetUpView,
    type SwitchKey,
    type SwitchRow,
  } from "./rooms/set-up.browser.ts";
  import StaffPage from "./StaffPage.svelte";
  import { dayOf, serviceLine, timeOf, visit } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  interface Sample {
    checking?: boolean;
    asking?: SwitchKey;
    reason?: string;
    typed?: string;
    saving?: boolean;
    says?: string;
    said?: string;
    look?: LookSample;
  }
  let {
    view,
    closed,
    onback,
    onagain,
    sample,
  }: {
    view: SetUpView;
    /** What people read while joining, buying, payouts, or sending a game, is off. */ closed: {
      signUps: string;
      buying: string;
      payouts: string;
      newGames: string;
    };
    onback?: () => void;
    /** Reads the room again. */ onagain: () => Promise<void>;
    /** For the catalogue. */ sample?: Sample;
  } = $props();
  const { locale } = getWords(),
    staff = pickStaffWords(locale),
    { setUp: w, shell, secondYes } = staff,
    { up } = w,
    desk = pickMoneyDeskWords(locale),
    named = switchWords(staff, desk);
  const start = untrack(() => sample);
  let now = $derived(view),
    checking = $state(!!start?.checking),
    looking = $state(!!start?.look);
  /** The ask whose card is open. */
  let answering = $state<string>();
  /** The switch whose card is open, and what is filled in there. */
  let asking = $state(start?.asking),
    reason = $state(start?.reason ?? ""),
    typed = $state(start?.typed ?? "");
  let saving = $state(!!start?.saving),
    says = $state(start?.says ?? ""),
    toast = $state({ message: start?.said ?? "", bad: false });
  const about = $derived(now.switches.find(({ name }) => name === asking));
  /** This one comes back with a second yes, so the press asks. */
  const asks = $derived(!!about?.off && needsTwo(about.name));
  const askFor = (name: SwitchKey) => now.asks.find(({ kind }) => kind === name);
  /** Payouts are here only where somebody can be paid. */
  const two = $derived(now.switches.some(({ name }) => name === "payouts") ? desk.payouts.two : w.lineTwo);
  /** What doesn't answer comes first. */
  const parts = $derived(
    [...SERVICES].sort((a, b) => Number(now.up.services[b] === "down") - Number(now.up.services[a] === "down")),
  );
  const SEES: Partial<Record<SwitchKey, string>> = $derived({
    sign_ups: w.theySee.sign_ups(closed.signUps),
    live_streams: named.live_streams.theySee,
    // Where nobody takes payments, nobody sees a store.
    ...(now.sells && { buying: w.theySee.buying(closed.buying) }),
    payouts: desk.payouts.theySee(closed.payouts),
    new_games: w.theySee.new_games(closed.newGames),
  });

  const lineOf = ({ name, off }: SwitchRow) =>
    off
      ? w.offSince(`${dayOf(off.at, locale)}, ${timeOf(off.at, locale)}`, off.by ?? shell.left, off.why)
      : name === "buying" && !now.sells
        ? w.buyingRests
        : named[name].line;
  const stateOf = ({ name, off }: SwitchRow) =>
    asking === name
      ? saving
        ? "busy"
        : off
          ? "on-asking"
          : "off-asking"
      : !off
        ? "on"
        : askFor(name)
          ? "on-asked"
          : "off";

  async function again() {
    checking = true;
    try {
      await onagain();
    } finally {
      checking = false;
    }
  }
  const focus = (selector: string) => tick().then(() => giveFocus(document.querySelector<HTMLElement>(selector)));
  function open(name: SwitchKey) {
    // It is asked for already, and the ask is above.
    const ask = askFor(name);
    if (ask) return void focus(`[data-ask="${ask.id}"] button`);
    [asking, reason, typed, says, toast] = [name, "", "", "", { message: "", bad: false }];
  }
  async function press() {
    if (saving || !about) return;
    const { name } = about,
      off = !about.off,
      asked = asks,
      why = typed.trim(),
      writes = asked || reason === "other";
    if (writes && !why) {
      says = shell.noWhy;
      return void focus("dialog textarea");
    }
    says = "";
    saving = true;
    const answer = await pressTeam<SetUpView>(
      "switches/" + name,
      "PUT",
      crypto.randomUUID(),
      { off, ...(off && { reason }), ...(writes && { why }) },
      staff,
    );
    saving = false;
    if (!answer.now) {
      if (answer.gone) visit("/staff/set-up");
      return void (says = answer.says);
    }
    now = answer.now;
    asking = undefined;
    // A press whose answer was lost was kept all the same, so the room says whether it is done.
    const { title } = named[name],
      ask = asked ? askFor(name) : undefined,
      done = asked ? !!ask?.mine : now.switches.some(one => one.name === name && !!one.off === off);
    toast = {
      message: !done
        ? (answer.says ?? "")
        : !asked
          ? (off ? w.isOff : w.isOn)(title)
          : ask!.seat === "alone"
            ? ""
            : w.askedOn,
      bad: !done,
    };
    await focus(ask ? `[data-ask="${ask.id}"] button` : `[data-switch="${name}"] button`);
  }
</script>

<KeepClear />
<StaffPage
  {onback}
  title={w.title}
  room="set_up"
  back="/staff/desk"
  phase={checking ? "loading" : asking || answering || looking ? "asking" : "ready"}
  blocked={!!asking}
>
  {#if now.asks.length}
    <h2>{secondYes.title}</h2>
    {#each now.asks as ask (ask.id)}
      <AskCard
        {ask}
        now={now.up.checkedAt}
        blocked={!!asking || !!answering}
        bind:asking={
          () => answering === ask.id,
          on => {
            if (on) answering = ask.id;
            else if (answering === ask.id) answering = undefined;
          }
        }
        onanswered={({ ask: { id, kind }, said, done }) => {
          const yes = done === "yes";
          now = {
            ...now,
            asks: now.asks.filter(one => one.id !== id),
            switches: now.switches.map(row => (yes && row.name === kind ? { ...row, off: null } : row)),
          };
          toast = { message: said, bad: !done };
          void focus(`[data-switch="${kind}"] button`);
          // Somebody else was first, so only the room itself says how it is.
          if (!done) void again();
        }}
      />
    {/each}
  {/if}
  <Tile title={w.tabs.switches}>
    <p>{w.line}{now.solo ? "" : " " + two}</p>
    {#if now.up.services.decisions === "resting"}<p>{w.aiRests}</p>{/if}
    {#each now.switches as row (row.name)}
      <div data-switch={row.name} data-state={stateOf(row)} class:off={!!row.off}>
        <!-- It moves when the server says so, and not under the finger. -->
        <Switch title={named[row.name].title} line={lineOf(row)} bind:checked={() => !row.off, () => open(row.name)} />
      </div>
    {/each}
  </Tile>
  <LookSwitches
    looks={now.looks}
    blocked={!!asking || !!answering}
    sample={start?.look}
    bind:asking={looking}
    onpressed={(room, said) => {
      now = room;
      toast = said;
    }}
  />
  <Tile title={up.title}>
    <div data-up>
      {#each parts as name (name)}<div class:down={now.up.services[name] === "down"}>
          <Row
            title={up[name]}
            line={serviceLine(name, now.up.services[name], up, now.up.services.database === "down")}
          />
        </div>{/each}
    </div>
    <small role="status">{up.checked(timeOf(now.up.checkedAt, locale))}</small>
    <Button wide variant="quiet" state={checking ? "busy" : "rest"} busyWord={up.checking} onclick={again}>
      {up.again}
    </Button>
  </Tile>
</StaffPage>
{#if about}
  {@const { name, off } = about}{@const k = named[name]}
  <ReasonCard
    title={off ? k.back : k.ask}
    bind:reason
    problem={says}
    holdsWords={!!typed.trim()}
    onpick={press}
    onclose={() => {
      asking = undefined;
    }}
    lines={off
      ? [k.on, !asks ? w.onlyYours : now.solo ? secondYes.solo : w.two]
      : [k.off, SEES[name] ?? "", needsTwo(name) && !now.solo ? w.two : w.one].filter(Boolean)}
    reasons={off ? undefined : OFF_CODES.map(value => ({ value, title: w.reasons[value] }))}
    go={asks ? w.askOn : off ? w.turnOn : w.turnOff}
    busyWord={saving ? (asks ? shell.saving : off ? w.turningOn : w.turningOff) : undefined}
  >
    {#snippet more()}
      {#if asks || reason === "other"}
        <TextArea
          label={w.why}
          hint={shell.inRecord}
          rows={3}
          most={WHY_LONGEST}
          disabled={saving}
          bind:value={typed}
          oninput={() => (says = "")}
        />
      {/if}
    {/snippet}
  </ReasonCard>
{/if}
{#if toast.message}<Toast
    message={toast.message}
    kind={toast.bad ? "note" : "plain"}
    stays={!!start?.said}
    ongone={() => (toast = { message: "", bad: false })}
  />{/if}

<style>
  .off :global(small),
  .down :global(.line) {
    color: var(--wrong);
  }
  .down :global(.line) {
    font-weight: var(--weight-strong);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) var(--title-md)/var(--line-tight) var(--font-display);
  }
</style>
