<!-- One ask that waits for a second yes (staff.html #heldpay .yes2): who asks for what and why, then yes or no, or taking
     back one's own. It is on the account it is about and in the Safety room. Reference: Xbox Game Pass's one card with one
     main action. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Row from "../../lib/ui/Row.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import { ASK_WHY_LONGEST, ASK_WORDS, sendAsk, type AskRow } from "./rooms/asks.browser.ts";
  import { accountAddress } from "./rooms/find.browser.ts";
  import type { Standing } from "./rooms/safety.browser.ts";
  import { waited } from "./views.ts";

  type Answer = "yes" | "no" | "take-back";
  export interface Sample { answer: Answer; typed?: string; saving?: boolean; says?: string }
  let { ask, now, linked = false, sample, blocked, asking = $bindable(false), onanswered }: {
    ask: AskRow; now: number; /** Shows the way to the account, where this isn't its page. */ linked?: boolean;
    /** For the catalogue. */ sample?: Sample; blocked: boolean; asking?: boolean;
    /** The ask was answered, or it changed meanwhile. `said` is what to tell the person. */
    onanswered: (after: { ask: AskRow; standing: Standing | null; said: string; done: Answer | null }) => void;
  } = $props();
  const { locale } = getWords();
  const words = pickStaffWords(locale), w = words.secondYes;
  const first = untrack(() => sample);
  let answer = $state<Answer | undefined>(first?.answer), typed = $state(first?.typed ?? ""), saving = $state(!!first?.saving), says = $state(first?.says ?? ""), language = $state(false);
  let tile: HTMLElement;
  $effect.pre(() => { asking = !!answer; });

  const k = $derived(w.asks[ASK_WORDS[ask.kind]]), decides = $derived(ask.seat === "second" || ask.seat === "alone");
  const seat = $derived({ second: w.second, alone: w.solo, own: w.own, first: w.first, job: w.notYours }[ask.seat]);
  const card = $derived({
    yes: { title: words.shell.sure, line: k.does, go: k.yes }, no: { title: w.whyNo, line: "", go: k.no },
    "take-back": { title: words.shell.sure, line: words.shell.inRecord, go: w.takeBack },
  });

  function close() {
    const was = answer;
    answer = undefined;
    typed = says = "";
    void tick().then(() => tile?.querySelector<HTMLElement>(`[data-answer=${was}]`)?.focus({ preventScroll: true }));
  }
  async function press() {
    if (saving || !answer) return;
    if (answer === "no" && !typed.trim()) {
      says = words.shell.noWhy;
      return;
    }
    const done = answer, about = ask;
    saving = true;
    const { now: standing, says: problem = "" } = await sendAsk(about.id, done === "no" ? { do: done, why: typed.trim() } : { do: done }, words);
    saving = false;
    says = problem;
    if (standing === undefined) return;
    answer = undefined;
    typed = says = "";
    // The page takes this away with the ask, before the effect above could say the card has gone.
    asking = false;
    onanswered({ ask: about, standing, done: problem ? null : done,
      said: problem || { yes: words.standing.banned, no: w.refused, "take-back": w.takenBack }[done] });
  }
</script>

<div bind:this={tile} data-ask={ask.id} data-state={saving ? "saving" : answer ? "asking" : "rest"} inert={blocked || !!answer}>
  <Tile title={k.ask(ask.by ?? words.shell.left, ask.about.name ?? words.shell.left)}>
    <p>{words.standing.reasons[ask.reason]} · {waited(ask.at, now, locale)}</p>
    <p>{w.reason(ask.why)}</p>
    <p class="hint">{seat}</p>
    {#if decides}
      <Button wide variant="danger" data-answer="yes" onclick={() => answer = "yes"}>{k.yes}</Button>
      {#if !ask.mine}<Button wide variant="quiet" data-answer="no" onclick={() => answer = "no"}>{k.no}</Button>{/if}
    {/if}
    {#if ask.mine}<Button wide variant="quiet" data-answer="take-back" onclick={() => answer = "take-back"}>{w.takeBack}</Button>{/if}
    {#if linked}<div><Row icon="you" title={words.safety.open} href={accountAddress(ask.about.id)} /></div>{/if}
  </Tile>
</div>
{#if answer}
  <Card open scrolls beside look="solid" title={card[answer].title} busy={saving} holdsWords={!!typed.trim()} onlanguage={() => language = true} onclose={close}>
    <p>{k.ask(ask.by ?? words.shell.left, ask.about.name ?? words.shell.left)}</p>
    {#if card[answer].line}<p>{card[answer].line}</p>{/if}
    {#if answer === "no"}
      <TextArea label={w.whyNo} most={ASK_WHY_LONGEST} disabled={saving} bind:value={typed} oninput={() => says = ""} />
    {/if}
    {#snippet actions()}
      {#if answer === "yes"}<p class="hint">{seat}</p>{:else if answer === "no"}<p class="hint">{words.shell.inRecord}</p>{/if}
      {#if says}<FieldError text={says} />{/if}
      <Button wide variant={answer === "yes" ? "danger" : "main"} state={saving ? "busy" : "rest"} busyWord={words.shell.saving} onclick={press}>{card[answer!].go}</Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .hint { color: var(--sage); font-size: var(--text-sm); }
</style>
