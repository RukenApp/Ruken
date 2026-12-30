<!-- The switches for new posts in Set up (AI moderation spec, section 11). Only the Owner has them to press. One that can't go on
     yet is no switch: it says what it waits for. Reference: Xbox Game Pass tiles, and its one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import Row from "../../lib/ui/Row.svelte";
  import Switch from "../../lib/ui/Switch.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import ReasonCard from "./ReasonCard.svelte";
  import { pressTeam, WHY_LONGEST } from "./rooms/people.browser.ts";
  import {
    OFF_CODES,
    type LookKey,
    type LookSwitchRow,
    type LooksView,
    type SetUpView,
  } from "./rooms/set-up.browser.ts";
  import { dayOf, timeOf, visit } from "./views.ts";

  export interface Sample {
    asking: LookKey;
    reason?: string;
    typed?: string;
    saving?: boolean;
    says?: string;
  }
  let {
    looks,
    blocked,
    sample,
    asking = $bindable(false),
    onpressed,
  }: {
    looks: LooksView;
    blocked: boolean;
    /** For the catalogue. */ sample?: Sample;
    asking?: boolean;
    /** The room as it is after a press, and what to tell the person. */
    onpressed: (now: SetUpView, said: { message: string; bad: boolean }) => void;
  } = $props();
  const { locale } = getWords(),
    staff = pickStaffWords(locale),
    { setUp, shell } = staff,
    w = setUp.looks;
  const start = untrack(() => sample);
  let name = $state(start?.asking),
    reason = $state(start?.reason ?? ""),
    typed = $state(start?.typed ?? ""),
    saving = $state(!!start?.saving),
    says = $state(start?.says ?? "");
  $effect.pre(() => {
    asking = !!name;
  });
  const about = $derived(looks.rows.find(row => row.name === name));
  /** Hiding before the first period is over takes a reason. */
  const early = $derived(about?.name === "ai_look_hide" && !about.on && !looks.first.ready),
    writes = $derived(early || reason === "other");

  const count = (n: number) => new Intl.NumberFormat(locale).format(n);
  const first = $derived(
    looks.first.ready
      ? w.ready(count(looks.first.agreed), count(looks.first.of))
      : w.soFar(count(looks.first.days), count(looks.first.agreed), count(looks.first.of)),
  );
  /** Only the Owner has one to press, and only while it can go on or off. */
  const presses = ({ on, waits }: LookSwitchRow) => looks.owner && (on || !waits.length);

  function open(which: LookKey) {
    [name, reason, typed, says] = [which, "", "", ""];
  }
  const back = (which: LookKey) =>
    tick().then(() => {
      const row = document.querySelector<HTMLElement>(`[data-look="${which}"]`);
      // One that can't go on again just now has nothing to press, so the row itself takes the focus.
      giveFocus(row?.querySelector<HTMLElement>("button") ?? row);
    });
  function close() {
    const was = name!;
    name = undefined;
    void back(was);
  }
  async function press() {
    if (saving || !about) return;
    const { name: which, on } = about,
      why = typed.trim();
    if (writes && !why) {
      says = shell.noWhy;
      return void tick().then(() => giveFocus(document.querySelector<HTMLElement>("dialog textarea")));
    }
    says = "";
    saving = true;
    const answer = await pressTeam<SetUpView>(
      "ai/switches/" + which,
      "PUT",
      crypto.randomUUID(),
      { off: on, ...(on && { reason }), ...(writes && { why }) },
      staff,
    );
    saving = false;
    if (!answer.now) {
      if (answer.gone) visit("/staff/set-up");
      return void (says = answer.says);
    }
    name = undefined;
    // A press whose answer was lost was kept all the same, so the room says whether it is done.
    const done = answer.now.looks.rows.some(row => row.name === which && row.on !== on);
    onpressed(answer.now, {
      message: done ? (on ? setUp.isOff : w.isOn)(w.switches[which].title) : (answer.says ?? ""),
      bad: !done,
    });
    await back(which);
  }
</script>

<div inert={blocked || !!name}>
  <Tile title={w.title}>
    <p>{w.line}{looks.owner ? "" : " " + w.ownerOnly}</p>
    {#each looks.rows as row (row.name)}
      <div
        data-look={row.name}
        data-state={saving && name === row.name ? "saving" : row.on ? "on" : row.waits.length ? "waits" : "off"}
        tabindex="-1"
      >
        <!-- It moves when the server says so, and not under the finger. -->
        {#if presses(row)}<Switch
            title={w.switches[row.name].title}
            line={w.switches[row.name].line}
            bind:checked={() => row.on, () => open(row.name)}
          />
        {:else}<Row
            title={w.switches[row.name].title}
            line={w.switches[row.name].line}
            value={row.on ? setUp.on : setUp.off}
          />{/if}
        <!-- What it waits for and since when it is off are two more things than what it does, so each has a line of its own. -->
        {#if !row.on}
          <div class="how" class:inset={!presses(row)}>
            {#if row.waits.length}<p data-waits>{w.notYet(row.waits.map(wait => w.waits[wait]).join(" "))}</p>{/if}
            {#if row.last}<p data-off>
                {setUp.offSince(
                  `${dayOf(row.last.at, locale)}, ${timeOf(row.last.at, locale)}`,
                  row.last.by ?? shell.left,
                  row.last.why,
                )}
              </p>{/if}
            {#if row.name === "ai_look_hide" && !row.waits.includes("first")}<p data-first>{first}</p>{/if}
          </div>
        {/if}
      </div>
    {/each}
  </Tile>
</div>
{#if about}
  {@const k = w.switches[about.name]}
  <ReasonCard
    title={about.on ? k.ask : k.back}
    bind:reason
    problem={says}
    holdsWords={!!typed.trim()}
    onpick={press}
    onclose={close}
    lines={about.on
      ? [k.off]
      : [
          k.on,
          ...(about.name === "ai_look_hide" ? [first] : []),
          ...(early ? [w.sooner] : []),
          writes ? setUp.yours : setUp.onlyYours,
        ]}
    reasons={about.on ? OFF_CODES.map(value => ({ value, title: setUp.reasons[value] })) : undefined}
    go={about.on ? setUp.turnOff : setUp.turnOn}
    busyWord={!saving ? undefined : about.on ? setUp.turningOff : setUp.turningOn}
  >
    {#snippet more()}
      {#if writes}<TextArea
          label={setUp.why}
          hint={shell.inRecord}
          rows={3}
          most={WHY_LONGEST}
          disabled={saving}
          bind:value={typed}
          oninput={() => (says = "")}
        />{/if}
    {/snippet}
  </ReasonCard>
{/if}

<style>
  p {
    margin: 0;
  }
  .how {
    display: grid;
    gap: var(--space-2);
    font-size: var(--text-sm);
    line-height: var(--line-text);
  }
  .how p:last-child {
    padding-bottom: var(--space-2);
  }
  /* A row keeps its words this far in, and a switch doesn't. */
  .inset {
    padding-inline: var(--space-2);
  }
  /* As on the switches above. */
  [data-off] {
    color: var(--wrong);
  }
  [data-look]:focus {
    outline: none;
  }
</style>
