<!-- Linktree, studio.html#lineqp: one question about one line or about held money, which a person answers -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import Card from "../../../lib/ui/Card.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickMoneyWords } from "../../../lib/words/money/index.ts";
  import { QUESTION_DAYS, QUESTION_LONGEST, QUESTIONS_A_DAY } from "../../money/money.browser.ts";
  import { ask as send, HOME, signInTo, type About } from "./ask.ts";
  import { askProblem } from "./written.ts";

  let {
    visit = (path: string) => location.assign(path),
    about,
    onsent,
    onclose,
    sample,
  }: {
    visit?: (path: string) => void;
    about: About;
    /** It is kept. The page reads itself again before the card goes. */ onsent: () => Promise<void>;
    onclose: () => void;
    /** For the catalogue: what was typed, and what the press was answered. */ sample?: {
      says?: string;
      outcome?: string;
    };
  } = $props();
  const words = getWords(),
    all = pickMoneyWords(words.locale),
    { ask: w } = all;
  let says = $state(untrack(() => sample?.says ?? "")),
    busy = $state(false),
    outcome = $state(untrack(() => sample?.outcome ?? ""));
  const problem = $derived(
    outcome === "asked" || outcome === "late" || outcome === "many"
      ? askProblem(outcome, all, QUESTION_DAYS, QUESTIONS_A_DAY)
      : outcome === "empty"
        ? w.empty
        : outcome === "gone"
          ? all.add.gone
          : outcome === "missing"
            ? all.missing
            : outcome
              ? w.failed
              : "",
  );

  async function press() {
    if (busy) return;
    outcome = says.trim() ? "" : "empty";
    if (outcome) return;
    busy = true;
    const said = await send("POST", about.earnedMonth ? "creators/questions" : "questions", {
      statement: about.statement,
      line: about.line,
      says: says.trim(),
    });
    if (said.outcome === "sent") return onsent();
    busy = false;
    ({ outcome } = said);
  }
</script>

<Card open look="solid" title={about.held ? w.held : w.title} {busy} holdsWords={!!says.trim()} {onclose}>
  <p class="about">
    <span>{about.title}</span>{#if about.amount}<strong>{about.amount}</strong>{/if}
  </p>
  <TextArea
    label={w.label}
    hint={w.line}
    placeholder={w.hint}
    most={QUESTION_LONGEST}
    disabled={busy}
    bind:value={says}
    oninput={() => (outcome = "")}
  />
  {#snippet actions()}
    {#if problem}<FieldError text={problem} />{/if}
    {#if outcome === "gone"}<Button
        wide
        onclick={() =>
          visit(
            signInTo(
              about.earnedMonth
                ? "/studio/creator/earned/" + about.earnedMonth
                : about.held
                  ? HOME
                  : HOME + "/statements/" + about.statement,
            ),
          )}
      >
        {words.common.signIn}
      </Button>
    {:else}<Button wide state={busy ? "busy" : "rest"} busyWord={w.sending} onclick={press}>{w.send}</Button>{/if}
  {/snippet}
</Card>

<style>
  .about {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: baseline;
    gap: var(--space-3);
    margin: 0;
    overflow-wrap: anywhere;
  }
  .about strong {
    font-variant-numeric: tabular-nums;
  }
</style>
