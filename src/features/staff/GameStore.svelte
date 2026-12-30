<!-- One game's store (staff.html #game1, its Store tile and .storeq): off with a why, and back on. Reference: Xbox Game Pass
     tiles, and its one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import ReasonCard from "./ReasonCard.svelte";
  import { pressTeam, WHY_LONGEST } from "./rooms/people.browser.ts";
  import { dayOf, timeOf, type GameStore } from "./views.ts";

  export interface Sample {
    asking?: boolean;
    typed?: string;
    saving?: boolean;
    says?: string;
  }
  let {
    view,
    store,
    sample,
    blocked,
    asking = $bindable(false),
  }: {
    view: { slug: string; name: string };
    store: GameStore;
    /** For the catalogue. */ sample?: Sample;
    blocked: boolean;
    asking?: boolean;
  } = $props();
  const { locale } = getWords(),
    staff = pickStaffWords(locale),
    { shell } = staff,
    w = pickSellingWords(locale).off;
  const start = untrack(() => sample);
  /** As it came, until a press here changes it. */
  let off = $derived(store.off);
  let open = $state(!!start?.asking),
    typed = $state(start?.typed ?? ""),
    saving = $state(!!start?.saving),
    says = $state(start?.says ?? "");
  let tile: HTMLElement;
  $effect.pre(() => {
    asking = open;
  });
  const focus = (selector: string, inside: Document | HTMLElement = document) =>
    tick().then(() => giveFocus(inside.querySelector<HTMLElement>(selector)));

  function close() {
    [open, typed, says] = [false, "", ""];
    void focus("button", tile);
  }
  async function press(turnsOff: boolean) {
    if (saving) return;
    const why = typed.trim();
    if (turnsOff && !why) {
      says = shell.noWhy;
      return void focus("dialog textarea");
    }
    says = "";
    saving = true;
    const answer = await pressTeam<Pick<GameStore, "off">>(
      `games/${view.slug}/store`,
      "POST",
      crypto.randomUUID(),
      turnsOff ? { off: true, why } : { off: false, at: off?.at },
      staff,
    );
    saving = false;
    if (!answer.now) return void (says = answer.says);
    off = answer.now.off;
    close();
    // A press whose answer was lost was kept all the same, so only a store that isn't as they wanted it needs a word.
    if (!!off !== turnsOff) says = answer.says ?? "";
  }
</script>

<div bind:this={tile} data-game-store={off ? "off" : "on"} inert={blocked || open}>
  <Tile title={w.title}>
    <div role="status">
      {#if off}<p>{w.by(off.by ?? shell.left, `${dayOf(off.at, locale)}, ${timeOf(off.at, locale)}`)}</p>
        <p>{off.why}</p>{/if}
    </div>
    {#if says && !open}<p role="alert">{says}</p>{/if}
    {#if store.can}
      <Button
        wide
        variant="quiet"
        state={saving && !open ? "busy" : "rest"}
        busyWord={shell.saving}
        onclick={() => {
          if (off) void press(false);
          else [open, says] = [true, ""];
        }}
      >
        {off ? w.on : w.go}
      </Button>
    {/if}
  </Tile>
</div>
{#if open}
  <ReasonCard
    title={w.ask(view.name)}
    lines={[w.line(view.name, store.maker)]}
    go={w.go}
    busyWord={saving ? shell.saving : undefined}
    problem={says}
    holdsWords={!!typed.trim()}
    onpick={() => press(true)}
    onclose={close}
  >
    {#snippet more()}
      <TextArea
        label={w.why}
        hint={shell.inRecord}
        rows={3}
        most={WHY_LONGEST}
        disabled={saving}
        bind:value={typed}
        oninput={() => (says = "")}
      />
    {/snippet}
  </ReasonCard>
{/if}

<style>
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
  p + p {
    margin-top: var(--space-1);
  }
</style>
