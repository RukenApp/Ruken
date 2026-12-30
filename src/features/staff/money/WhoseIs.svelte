<!-- Whose account played, or who paid, behind a why (staff.html .whyq, .whypick, .seen, as WhyGate has them). It says a name and where the account opens, and nothing else about them. It is
     asked for when a reason is picked, is kept nowhere, and goes when the page is left. Reference: Xbox Game Pass's one card with one main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import { giveFocus } from "../../../lib/ui/give-focus.ts";
  import Row from "../../../lib/ui/Row.svelte";
  import Tile from "../../../lib/ui/Tile.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyDeskWords } from "../../../lib/words/moneydesk/index.ts";
  import { pickStaffWords } from "../../../lib/words/staff/index.ts";
  import LanguagePicker from "../../shell/LanguagePicker.svelte";
  import { WHYS, type Why } from "../rooms/find.browser.ts";
  import { whoPaidIt } from "../rooms/payments.browser.ts";
  import { whoseIs, type Whose } from "../rooms/plays.browser.ts";

  /** For the catalogue. */
  export interface Sample {
    why?: Why;
    whose?: Whose;
    says?: string;
    busy?: boolean;
  }
  let {
    row,
    payment,
    law,
    sample,
    blocked,
    asking = $bindable(false),
  }: {
    /** Which row of the page it is about. */ row?: { studio: string; month: string; game: string; account: string };
    /** Or which payment. */ payment?: string;
    law: boolean;
    sample?: Sample;
    blocked: boolean;
    asking?: boolean;
  } = $props();
  const { locale } = getWords(),
    words = pickStaffWords(locale),
    desk = pickMoneyDeskWords(locale),
    d = words.details,
    first = untrack(() => sample);
  let open = $state(!!first && !first.whose),
    why = $state<string>(first?.why ?? ""),
    whose = $state.raw(first?.whose),
    says = $state(first?.says ?? ""),
    busy = $state(!!first?.busy),
    language = $state(false);
  let tile: HTMLElement;
  const w = $derived(payment ? desk.payment.whose : desk.plays.whoseIs);
  $effect.pre(() => {
    asking = open;
  });
  /** The card took the focus, and the button it was opened from could not take it back while the card was up. */
  const refocus = () => void tick().then(() => giveFocus(tile?.querySelector("button"), { preventScroll: true }));
  const choices = $derived(
    WHYS.filter(one => one !== "law" || law).map(value => ({
      value,
      title: d.why[value],
      line: value === "law" ? d.why.lead : undefined,
    })),
  );

  function hide() {
    [open, whose, why, says] = [false, undefined, "", ""];
  }
  async function show() {
    if (busy || !why) return;
    [busy, says] = [true, ""];
    const answer = payment
      ? await whoPaidIt(payment, why as Why, words)
      : await whoseIs({ ...row!, why: why as Why }, words);
    busy = false;
    if ("says" in answer) {
      says = answer.says;
      return;
    }
    [whose, open] = [answer, false];
    refocus();
  }
</script>

<!-- A browser can keep a left page to show again on Back, so it is left with nothing on it. -->
<svelte:window onpagehide={hide} />

<div bind:this={tile} data-whose data-state={whose ? "open" : open ? "asking" : "closed"} inert={blocked}>
  <Tile title={w.title}>
    {#if whose}
      <Button
        wide
        variant="quiet"
        onclick={() => {
          hide();
          refocus();
        }}
      >
        {d.hide}
      </Button>
      <Row
        icon="you"
        title={whose.name}
        line={whose.href ? words.openAccount : undefined}
        href={whose.href ?? undefined}
      />
      <p class="hint" role="status">{w.seen(d.why[why as Why])}</p>
    {:else}
      <p class="hint">{w.line}</p>
      <Button
        wide
        variant="quiet"
        onclick={() => {
          why = "";
          open = true;
        }}
      >
        {w.show}
      </Button>
    {/if}
  </Tile>
</div>
{#if open}
  <Card
    open
    scrolls
    look="solid"
    title={w.question}
    {busy}
    onlanguage={() => (language = true)}
    onclose={() => {
      hide();
      refocus();
    }}
  >
    <div inert={busy}>
      <ChoiceList
        label={w.question}
        {choices}
        bind:value={
          () => why,
          one => {
            why = one;
            says = "";
          }
        }
      />
    </div>
    {#snippet actions()}
      <p class="hint">{d.hint}</p>
      {#if says}<FieldError text={says} />{/if}
      <Button wide state={busy ? "busy" : why ? "rest" : "disabled"} busyWord={words.shell.loading} onclick={show}>
        {w.show}
      </Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .hint {
    margin: 0;
    color: var(--sage);
    font-size: var(--text-sm);
  }
</style>
