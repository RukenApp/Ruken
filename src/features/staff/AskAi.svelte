<!-- The Ask box (staff.html #desk .askai): one question about Ruken, and an answer in words that says where it looked. It
     presses nothing. Reference: Xbox Game Pass tiles. -->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import Tile from "../../lib/ui/Tile.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickStaffWords } from "../../lib/words/staff/index.ts";
  import type { Rest } from "./finding.ts";
  import type { Room } from "./jobs.ts";
  import { askAi, QUESTION_LONGEST, type AskAnswer, type DeskView } from "./rooms/desk.browser.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";

  export interface Sample {
    question?: string;
    asking?: boolean;
    answer?: AskAnswer;
    says?: string;
  }
  let {
    rest,
    quiet = false,
    sample,
  }: {
    rest: DeskView["rest"];
    /** The page has other work, so this isn't its main button. */ quiet?: boolean;
    /** For the catalogue. */ sample?: Sample;
  } = $props();
  const staff = pickStaffWords(getWords().locale),
    w = staff.ask,
    start = untrack(() => sample);
  let question = $state(start?.question ?? ""),
    asking = $state(!!start?.asking),
    says = $state(start?.says ?? ""),
    answer = $state.raw(start?.answer);
  let box: HTMLElement;
  /** Why it waits: as the page was read, or as the last question found it. */
  const said = $derived(answer?.state),
    rests = $derived(said && said in w.rests ? (said as Rest) : rest);
  const now = $derived(rests ? "off" : asking ? "asking" : (answer?.state ?? "rest"));
  /** A room by its name, and anything else the AI says it read as it says it. */
  const placeOf = (name: string) => (Object.hasOwn(staff.rooms, name) ? staff.rooms[name as Room] : name);
  const ownerOnly = (room: Room) => room === "owner" || room === "child_safety";

  async function ask(event: SubmitEvent) {
    event.preventDefault();
    if (asking) return;
    const typed = question.trim();
    [says, answer] = ["", undefined];
    if (!typed) return void (says = w.empty);
    asking = true;
    const got = await askAi(typed, staff);
    [asking, answer, says] = [false, got.answer, got.says ?? ""];
    await tick();
    if (got.answer) giveFocus(box.querySelector<HTMLElement>("[data-answer]"));
  }
  function again() {
    [question, answer] = ["", undefined];
    box.querySelector("input")?.focus();
  }
</script>

<div class="ask" data-ask-ai data-state={now} bind:this={box}>
  {#if rests}
    <Tile title={w.resting}>
      <div class="answer" data-answer role={answer ? "status" : undefined} tabindex="-1">
        {#if rests !== "off"}<b>{w.badges[rests]}</b>{/if}
        <p>{w.rests[rests]}</p>
      </div>
    </Tile>
  {:else}
    <Tile title={staff.shell.ai}>
      <form onsubmit={ask}>
        <TextField
          label={w.label}
          placeholder={w.placeholder}
          most={QUESTION_LONGEST}
          autocomplete="off"
          bind:value={question}
          error={says || undefined}
          oninput={() => {
            says = "";
            answer = undefined;
          }}
        />
        <!-- An answer has its own button. Typing the next question brings this one back. -->
        {#if !answer}<Button
            wide
            type="submit"
            variant={quiet ? "quiet" : "main"}
            state={asking ? "busy" : "rest"}
            busyWord={w.asking}
          >
            {w.send}
          </Button>{/if}
      </form>
      {#if answer}
        <div class="answer" data-answer role="status" tabindex="-1">
          {#if answer.state === "answered"}
            <p>{answer.words}</p>
            <small>{answer.looked.length ? w.from(answer.looked.map(placeOf).join(", ")) : w.kept}</small>
          {:else if answer.state === "no-role"}
            <p>{(ownerOnly(answer.room) ? w.ownerOnly : w.noRole)(staff.rooms[answer.room])}</p>
            <small>{w.kept}</small>
          {:else}<p>{w.none}</p>
            <small>{w.kept}</small>{/if}
        </div>
        <Button variant="quiet" onclick={again}>{w.another}</Button>
      {/if}
      <small>{w.readOnly}</small>
    </Tile>
  {/if}
</div>

<style>
  .ask,
  form,
  .answer {
    display: grid;
    gap: var(--space-3);
    min-width: 0;
  }
  .answer {
    overflow-wrap: anywhere;
  }
  .answer:focus {
    outline: none;
  }
  b {
    font-weight: var(--weight-strong);
  }
</style>
