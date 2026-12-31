<!-- Every language of one game that waits for a check, read on one page and let in with one yes, laid out as a game's case is (staff.html).
     Reference: Xbox Game Pass. Each language gets its own answer, so one that can't go in stops none of the others and says why itself. -->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Card from "../../lib/ui/Card.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import LanguagePicker from "../shell/LanguagePicker.svelte";
  import PressError from "./PressError.svelte";
  import { pressed } from "./rooms/waiting.browser.ts";
  import SpokenLines from "./SpokenLines.svelte";
  import StaffPage from "./StaffPage.svelte";
  import { visit, type Languages } from "./views.ts";

  let {
    onback,
    view,
    asking: open = false,
  }: { onback?: () => void; view: Languages; /** The card that asks once is open. */ asking?: boolean } = $props();
  const { locale } = getWords(),
    { staff: w } = pickMakerWords(locale),
    { own, notCall, shell, spoken } = pickStaffWords(locale);
  type Phase = "ready" | "deciding" | "decided";
  // svelte-ignore state_referenced_locally
  let asking = $state(open);
  let phase = $state<Phase>("ready"),
    language = $state(false);
  /** What the server said about each one, by its id. One with no answer may still have gone in, so it is never said not to have. */
  type Answer = { went: "in" | "out" | "unsure"; says: string };
  let answers = $state<Record<string, Answer>>({});
  /** What was decided. The buttons that held the focus are gone, so it takes it. */
  let said = $state<HTMLElement>();
  const count = $derived(view.languages.length),
    busy = $derived(phase === "deciding");
  const that = (went: Answer["went"]) => view.languages.filter(({ id }) => answers[id]?.went === went);
  const names = (all: Languages["languages"]) => all.map(({ name }) => name).join(", ");
  const outcome = $derived.by(() => {
    const [went, out, unsure] = [that("in"), that("out"), that("unsure")];
    if (went.length === count) return spoken.allIn(count);
    return [
      went.length && spoken.someIn(went.length),
      out.length && spoken.out(names(out)),
      unsure.length && spoken.unsureOf(names(unsure)),
    ]
      .filter(Boolean)
      .join(" ");
  });

  /** One language's yes, on the version that was read here. */
  async function letIn({ id, version }: Languages["languages"][number]): Promise<Answer> {
    try {
      const response = await timedFetch("/api/staff/listings/" + id, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ version, decision: "accepted" }),
      });
      return { went: response.ok ? "in" : "out", says: String((await response.json()).says) };
    } catch {
      return { went: "unsure", says: spoken.unsure };
    }
  }
  /** One after the other: each holds the game while it is answered. */
  async function letAllIn() {
    if (busy) return;
    phase = "deciding";
    for (const one of view.languages) answers[one.id] = await letIn(one);
    phase = "decided";
    asking = false;
    pressed();
    await tick();
    giveFocus(said);
  }
</script>

<StaffPage {onback} blocked={asking} title={w.queue} room="games" back="/staff/games" {phase}>
  <h1>{view.game.name}</h1>
  <p>{spoken.ask}</p>
  {#each view.languages as one (one.id)}
    {@const answer = answers[one.id]}
    <Tile title={one.name}>
      <div class="language" data-language={one.code} data-answer={answer?.went}>
        <SpokenLines name={one.name} code={one.code} lines={one.lines} />
        {#if answer?.went === "in"}<p><b>{answer.says}</b></p>
        {:else if answer}<PressError text={answer.says} />
        {:else if !view.own}
          <Button
            wide
            variant="quiet"
            state={busy ? "disabled" : "rest"}
            onclick={() => visit(`/staff/store/${one.id}?back`)}
          >
            {spoken.back(one.name)}
          </Button>
        {/if}
      </div>
    </Tile>
  {/each}
  {#snippet side()}
    <div class="side" inert={asking}>
      <Tile title={view.own ? notCall : w.call}>
        <b>{spoken.count(count)}</b>
        <p>{view.maker}</p>
        {#if phase === "decided"}
          <p role="status" tabindex="-1" bind:this={said}>{outcome}</p>
          <Button wide onclick={() => visit("/staff/games")}>{w.queue}</Button>
        {:else if view.own}<p>{own[view.own]}</p>
        {:else}<Button wide state={busy ? "disabled" : "rest"} onclick={() => (asking = true)}>
            {spoken.accept(count)}
          </Button>{/if}
      </Tile>
    </div>
  {/snippet}
</StaffPage>
{#if asking}
  <Card
    open
    scrolls
    look="solid"
    title={shell.sure}
    {busy}
    onclose={() => (asking = false)}
    onlanguage={() => {
      // Another language loads the page again, which would leave the rest unanswered.
      if (!busy) language = true;
    }}
  >
    <p>{spoken.sure(count, view.game.name)}</p>
    <p>{names(view.languages)}</p>
    {#snippet actions()}
      <Button wide state={busy ? "busy" : "rest"} onclick={letAllIn}>{spoken.accept(count)}</Button>
    {/snippet}
  </Card>
{/if}
{#if language}<LanguagePicker bind:open={language} />{/if}

<style>
  .language {
    display: grid;
    gap: var(--space-4);
    min-width: 0;
  }
  p {
    margin: 0;
    overflow-wrap: anywhere;
  }
</style>
