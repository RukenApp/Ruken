<!-- One version players pick, beside the one for everyone: how it stands with a check, its answers and what sends it. Xbox Game
     Pass, studio.html#versions.editions.adult -->
<script lang="ts">
  import { untrack } from "svelte";
  import { resolve } from "$app/paths";
  import Button from "../../../lib/ui/Button.svelte";
  import ConfirmCard from "../../../lib/ui/ConfirmCard.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import StatePill from "../../../lib/ui/StatePill.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickEditionWords } from "../../../lib/words/editions/index.ts";
  import { pickVersionWords } from "../../../lib/words/versions/index.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import { post } from "../answers.ts";
  import { EDITION_LOOKS, type EditionStep, type MyEdition } from "./edition.ts";
  import "../studio.css";
  import { together } from "../../../lib/words/together.ts";

  let {
    visit = (path: string) => location.assign(path),
    slug,
    edition,
    room,
    asking = false,
    sample = "",
  }: {
    visit?: (path: string) => void;
    slug: string;
    edition: MyEdition;
    /** Where the list of them is. */ room: string;
    /** For the catalogue: whether it asks to throw it away, and what went wrong. */ asking?: boolean;
    sample?: string;
  } = $props();
  const words = getWords(),
    { page: w, card } = pickEditionWords(words.locale),
    { ago } = pickVersionWords(words.locale);
  let row = $derived(edition);
  const base = $derived("/make/" + slug + "/versions/" + row.code),
    api = $derived("/api/make/" + slug + "/editions/" + row.code);
  const waits = $derived(row.state === "waiting"),
    ready = $derived(row.state !== "live" && !waits && !row.needs.length);
  const has = $derived(!!row.files.size);
  const files = $derived(
    [
      row.files.zip ??
        (row.files.repo
          ? row.files.repo + " · " + (row.files.branch ? card.from(row.files.branch) : card.main)
          : w.filesNone),
      ...(row.files.size ? [row.files.size] : []),
    ].join(" · "),
  );
  const rows = $derived<[EditionStep, string, string][]>([
    ["words", w.words, row.line],
    ["files", w.files, files],
    ["ages", w.ages, row.age ? card.says(words.gamePage.ages[row.age]) : row.adults ? card.must : w.agesNone],
  ]);
  const pill = { draft: w.draft, waiting: w.waiting, sent_back: w.sentBack, live: w.live };
  let busy = $state<"" | "send" | "off">(""),
    problem = $state(untrack(() => sample)),
    open = $state(untrack(() => asking)),
    heading = $state<HTMLElement>();

  async function send() {
    if (busy) return;
    busy = "send";
    problem = "";
    try {
      await post(api + "/send", {}, w.failed);
      row = { ...row, state: "waiting", sentDays: 0, why: null };
    } catch (error) {
      problem = error instanceof Error ? error.message : w.failed;
    }
    busy = "";
    if (!problem) await giveLostFocus(() => heading);
  }
  async function throwAway() {
    if (busy) return;
    busy = "off";
    problem = "";
    try {
      await post(api, {}, w.failed, undefined, "DELETE");
      return visit(room);
    } catch (error) {
      problem = error instanceof Error ? error.message : w.failed;
    }
    busy = "";
    open = false;
  }
</script>

<RoomTop href={room} label={w.back} inert={open} />
<section
  class="studio rk-solid"
  data-edition-screen={row.code}
  data-state={busy ? "saving" : problem ? "failed" : row.state}
  inert={open}
>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{row.name}</h1>
    <div class="split start">
      <StatePill kind={EDITION_LOOKS[row.state]} word={pill[row.state]} />
      <span class="hint">{row.adults ? card.adults : card.all}</span>
    </div>
    {#if waits}<p role="status">
        {together(words.common.sentence(w.sent(ago(row.sentDays ?? 0))), row.adults ? w.waitingAdults : w.waitingLine)}
      </p>{/if}
    {#if row.out && row.outDays !== null}<p class="hint">
        {together(words.common.sentence(w.since(ago(row.outDays))), row.state === "draft" && w.newer)}
      </p>{/if}
  </div>
  {#if row.why}<div class="panel group" data-why>
      <h2>{w.sentBack}</h2>
      <p>{row.why}</p>
    </div>{/if}
  <div class="panel sheet">
    {#each rows as [step, title, line] (step)}
      <div class="row" data-part={step}>
        <div class="group"><b>{title}</b><span class="hint">{line}</span></div>
        <a href={resolve(`${base}/${step}`)} aria-label={card.change + ": " + title}>{card.change}</a>
      </div>
    {/each}
  </div>
  {#if row.needs.length && row.state !== "live"}
    <div class="group" data-needs>
      <h2>{w.left}</h2>
      {#each row.needs as need (need)}<p>{w.needs[need]}</p>{/each}
    </div>
  {/if}
  {#if problem && !open}<FieldError text={problem} />{/if}
  <div class="group end">
    {#if ready}<Button
        state={busy === "send" ? "busy" : busy ? "disabled" : "rest"}
        busyWord={w.sending}
        onclick={send}
      >
        {row.why ? w.again : w.send}
      </Button>{/if}
    {#if has}<Button
        variant="quiet"
        state={busy ? "disabled" : "rest"}
        onclick={() => visit(`/make/${slug}/play?version=${row.code}`)}
      >
        {w.play}
      </Button>{/if}
    <Button variant="remove" state={busy ? "disabled" : "rest"} onclick={() => (open = true)}>{w.off}</Button>
  </div>
</section>
<ConfirmCard
  bind:open
  question={w.ask(row.name)}
  line={w.askLine}
  yes={w.off}
  keep={w.keep}
  danger
  state={busy ? "busy" : "rest"}
  onyes={throwAway}
/>

<style>
  .start {
    justify-content: start;
  }
  .end {
    justify-items: start;
  }
</style>
