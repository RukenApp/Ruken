<!-- Personal details behind a why (staff.html .whyq, .whypick, .seen). They are asked for when a reason is picked, are
     kept nowhere, and go when the page is left. Reference: Xbox Game Pass's one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { timedFetch } from "../../lib/machines/budget.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSettingsWords } from "../../lib/words/settings/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import { send } from "../actions/actions.browser.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { WHYS, type Details, type Why } from "./rooms/find.browser.ts";
  import { waited } from "./views.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  type Phase = "closed" | "asking" | "open" | "failed";
  export interface Sample {
    phase: Phase;
    why?: Why;
    details?: Details;
    busy?: boolean;
  }
  let {
    id,
    own,
    law,
    bought,
    now,
    sample,
    blocked,
    asking = $bindable(false),
  }: {
    id: string;
    own: boolean;
    law: boolean;
    /** The page has a row about extras. */ bought: boolean;
    now: number;
    /** For the catalogue. */ sample?: Sample;
    blocked: boolean;
    asking?: boolean;
  } = $props();
  const members = getWords(),
    settings = pickSettingsWords(members.locale),
    words = pickStaffWords(members.locale),
    w = words.details;
  const first = untrack(() => sample);
  let phase = $state<Phase>(first?.phase ?? "closed"),
    why = $state<string>(first?.why ?? ""),
    says = $state(w.failed);
  let details = $state.raw(first?.details),
    busy = $state(first?.busy ?? false),
    language = $state(false);
  /** The reason that went with the press, which is the one in the record. */
  let sent = $state<Why | "">(first?.why ?? "");
  let tile: HTMLElement,
    list = $state<HTMLElement>();
  $effect.pre(() => {
    asking = phase === "asking" || phase === "failed";
  });
  /** The card took the focus, and the button it was opened from could not take it back while the card was up. */
  const refocus = () => void tick().then(() => giveFocus(tile?.querySelector("button"), { preventScroll: true }));
  // Walking down to the button can scroll the pick away on a short screen, so each failure shows what is asked again.
  $effect(() => {
    if (phase === "failed" && !busy) list?.querySelector("[aria-checked=true]")?.scrollIntoView({ block: "nearest" });
  });
  const choices = $derived(
    WHYS.filter(one => one !== "law" || law).map(value => ({
      value,
      title: w.why[value],
      line: value === "law" ? w.why.lead : undefined,
    })),
  );

  function hide() {
    details = undefined;
    why = "";
    phase = "closed";
  }

  async function show() {
    if (busy || !why) return;
    busy = true;
    sent = why as Why;
    try {
      const response = await send(
        `/api/staff/accounts/${id}/details`,
        { method: "POST", body: { why: sent } },
        timedFetch,
      );
      says = response.status === 429 ? words.shell.limited : w.failed;
      details = response.ok ? ((await response.json()) as Details) : undefined;
      phase = details ? "open" : "failed";
      if (details) refocus();
    } catch {
      says = w.failed;
      phase = "failed";
    } finally {
      busy = false;
    }
  }
</script>

<!-- A browser can keep a left page to show again on Back, so it is left with nothing on it. -->
<svelte:window onpagehide={hide} />

<div bind:this={tile} data-why-gate data-state={phase} inert={blocked}>
  <Tile title={w.title}>
    {#if phase === "open" && details}
      <Button
        wide
        variant="quiet"
        onclick={() => {
          hide();
          refocus();
        }}
      >
        {w.hide}
      </Button>
      <Row title={details.phone ?? w.noPhone} line={details.phone ? w.phone : undefined} />
      {#if details.email}<Row title={details.email} line={w.email} />{/if}
      <div class="places">
        <p>{w.signsIn}</p>
        {#each details.places as { id, device, place, at } (id)}
          <Row
            title={place || settings.unknown}
            line={settings.device[device] + " · " + waited(at, now, members.locale)}
          />
        {:else}<p class="hint">{w.noPlaces}</p>{/each}
      </div>
      {#if details.extras.length}
        <div class="places">
          <p>{w.bought}</p>
          {#each details.extras as name, i (i)}<Row title={name} />{/each}
        </div>
      {/if}
      {#if sent}<p class="hint" role="status">{w.seen(w.why[sent])}</p>{/if}
    {:else}
      <p class="hint">{own ? (bought ? w.ownBoughtLine : w.ownLine) : bought ? w.boughtLine : w.line}</p>
      <Button
        wide
        variant="quiet"
        onclick={() => {
          why = "";
          phase = "asking";
        }}
      >
        {w.show}
      </Button>
    {/if}
  </Tile>
</div>
{#if asking}
  <Card
    open
    scrolls
    look="solid"
    title={w.question}
    {busy}
    onlanguage={() => (language = true)}
    onclose={() => {
      if (phase !== "open") {
        hide();
        refocus();
      }
    }}
  >
    <div bind:this={list} inert={busy}><ChoiceList label={w.question} {choices} bind:value={why} /></div>
    {#snippet actions()}
      <p class="hint">{w.hint}</p>
      {#if phase === "failed"}<FieldError text={says} />{/if}
      <Button wide state={busy ? "busy" : why ? "rest" : "disabled"} busyWord={words.shell.loading} onclick={show}>
        {w.show}
      </Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .places {
    margin-top: var(--space-2);
  }
  .hint {
    margin: 0;
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
