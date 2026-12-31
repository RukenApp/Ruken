<!-- Xbox Game Pass, studio.html#q-name through #q-when -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import ConfirmCard from "../../lib/ui/ConfirmCard.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import ProgressBar from "../../lib/ui/ProgressBar.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { giveLostFocus } from "../../lib/ui/give-focus.ts";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickKindWords } from "../../lib/words/kinds/index.ts";
  import { ageFrom, counterOf, QUESTIONS, questionBefore, type QuestionId } from "../games/games.browser.ts";
  import { answerFor, answers, chips, fileAnswer, post, type Initial, type Project } from "./answers.ts";
  import NameQuestion from "./NameQuestion.svelte";
  import FilesQuestion from "./FilesQuestion.svelte";
  import ClipsQuestion from "./ClipsQuestion.svelte";
  import FactsQuestion from "./FactsQuestion.svelte";
  import ContentQuestion from "./ContentQuestion.svelte";
  import WhenQuestion from "./WhenQuestion.svelte";
  import type { MyEdition } from "./versions/edition.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";
  import { together } from "../../lib/words/together.ts";

  let {
    visit = (path: string) => location.assign(path),
    question,
    initial = {},
    projects = [],
    editions,
    today = "",
    agreed = false,
    onechange = false,
    returnTo = "",
    confirm = false,
    as = "me",
    edits = false,
  }: {
    visit?: (path: string) => void;
    question: QuestionId;
    initial?: Initial;
    projects?: Project[];
    /** For the files question: the versions players pick beside this one. */ editions?: MyEdition[] | null;
    today?: string;
    agreed?: boolean;
    onechange?: boolean;
    returnTo?: string;
    confirm?: boolean;
    /** Whose a new game is: a studio, or `me`. */ as?: string;
    /** They can edit a studio's game: its files and the agreement are an Owner's. */ edits?: boolean;
  } = $props();
  const { questions: q, studio: w, gameFiles } = pickMakerWords(getWords().locale);
  const original = untrack(() => answers(initial));
  let form = $state(answers(original));
  const slug = original.slug;
  const path = "/api/make/" + slug;
  const step = $derived(counterOf(question));
  const title = $derived(question === "whats-in" ? q.whatsIn : q[question]);
  const refused = $derived(question === "whats-in" && ageFrom(form.contentAnswers) === "refused");
  let problem = $state("");
  let saving = $state(false);
  let saved = $state(false);
  let uploading = $state(false);
  let checking = $state("");
  let asking = $state(untrack(() => confirm));
  let copied = $state(original.copied ? JSON.stringify(fileAnswer(original)) : "");
  let copyProblem = $state(original.refusal ?? "");
  /** A .zip is sent and checked as soon as it is picked, so there is nothing to copy. */
  const zipped = $derived(question === "files" && form.source === "zip");
  const needsZip = $derived(zipped && !form.zip);
  const needsCopy = $derived(question === "files" && !zipped && copied !== JSON.stringify(fileAnswer(form)));
  const changed = $derived(JSON.stringify(form) !== JSON.stringify(original));
  const status = $derived(
    saving ? "saving" : saved ? "saved" : problem ? "failed" : checking || (changed || slug ? "typing" : "blank"),
  );
  const later = "/make?saved";
  let heading = $state<HTMLElement>();

  $effect(() => {
    $state.snapshot(form);
    problem = "";
  });

  function back() {
    const before = questionBefore(question),
      previous = edits && before === "files" ? questionBefore(before) : before;
    visit(onechange ? "/make/" + slug + returnTo : previous ? "/make/" + slug + "/" + previous : "/make");
  }

  /** What comes after this question. Files are for an Owner, so someone who can edit goes past them. */
  function after() {
    const next = edits && QUESTIONS[step.n] === "files" ? QUESTIONS[step.n + 1] : QUESTIONS[step.n];
    return next ?? (agreed ? "check" : "agreement");
  }

  async function save(finish = false) {
    if (saving || saved || uploading) return;
    const untouched = !changed;
    if (finish && (untouched || question === "clips" || refused || (zipped && (!form.zip || !form.madeWith))))
      return visit(slug ? later : "/make");
    if (refused || needsZip) return;
    problem = "";
    copyProblem = "";
    const at = document.activeElement as HTMLElement | null;
    saving = true;
    try {
      const copy = needsCopy;
      const input = answerFor(question, form);
      const result =
        question === "files" && !copy && !zipped
          ? { slug }
          : await post<{ slug: string }>(slug ? path + "/answers" : "/api/make/new?as=" + as, input, w.failed);
      if (copy) {
        copied = JSON.stringify(input);
        if (!finish) return;
      }
      saved = true;
      visit(finish ? later : "/make/" + result.slug + (onechange ? returnTo : "/" + after()));
    } catch (e) {
      const message = e instanceof Error ? e.message : w.failed;
      if (question === "files" && !zipped) {
        copied = "";
        copyProblem = message;
      } else problem = message;
    } finally {
      saving = false;
    }
    // What had the focus was shut away while it saved.
    if (problem || copyProblem) await giveLostFocus(() => (at?.isConnected && at !== document.body ? at : heading));
  }

  async function discard() {
    saving = true;
    try {
      if (slug) await post(path + "/state", { action: "throw-away" }, w.failed);
      visit("/make");
    } catch {
      problem = w.failed;
      saving = false;
      asking = false;
    }
  }
</script>

{#if onechange}
  <RoomTop onback={back} say={w.back} inert={asking || saving || uploading} />
{:else}
  <RoomTop inert={asking || saving || uploading}>
    {#snippet buttons()}<Button variant="plain" onclick={() => save(true)}>{w.later}</Button>{/snippet}
  </RoomTop>
{/if}
<form
  inert={asking}
  class="studio question rk-solid"
  class:onechange
  id={"q-" + question}
  data-question={question}
  data-state={status}
  onsubmit={event => {
    event.preventDefault();
    void save();
  }}
>
  {#if !onechange}
    <ProgressBar value={step.n / step.of} label={w.counter(step.n, step.of)} />
    <strong class="hint">{w.counter(step.n, step.of)}</strong>
  {/if}
  <h1 bind:this={heading} tabindex="-1">{typeof title === "string" ? title : title(form.name)}</h1>
  <div class="stack" inert={saving}>
    {#if question === "name"}
      <NameQuestion bind:form {slug} {as} bind:checking />
    {:else if question === "line"}
      <TextField
        label={w.line}
        bind:value={form.oneLine}
        hint={together(w.under, w.letters([...form.oneLine].length, 60))}
      />
    {:else if question === "files"}
      <FilesQuestion
        bind:form
        {projects}
        {editions}
        {saving}
        copied={!needsCopy}
        problem={copyProblem}
        bind:sending={uploading}
      />
    {:else if question === "clips"}
      <ClipsQuestion {slug} bind:busy={uploading} />
    {:else if question === "about"}
      <TextArea
        label={w.about}
        bind:value={form.about}
        hint={together(w.onPage, w.letters([...form.about].length, 280))}
      />
    {:else if question === "kind"}
      <p>{w.kinds}</p>
      <Chips many label={q.kind} chips={chips(pickKindWords(getWords().locale))} bind:value={form.kind} />
    {:else if question === "facts"}
      <FactsQuestion bind:form />
    {:else if question === "whats-in"}
      <ContentQuestion bind:form />
    {:else}
      <WhenQuestion {today} bind:release={form.release} />
    {/if}
  </div>
  {#if problem}<FieldError text={problem} />{/if}
  <div class="split">
    <Button variant="plain" state={saving || uploading ? "disabled" : "rest"} onclick={back}>
      {onechange ? w.cancel : w.back}
    </Button>
    <Button
      type="submit"
      state={saving ? "busy" : refused || uploading || needsZip ? "disabled" : "rest"}
      busyWord={w.saving}
    >
      {needsCopy ? (copyProblem ? gameFiles.retry : w.copy) : onechange ? w.save : w.next}
    </Button>
  </div>
  {#if form.draft && !onechange && slug && !edits}
    <Button variant="remove" state={saving || uploading ? "disabled" : "rest"} onclick={() => (asking = true)}>
      {w.discard}
    </Button>
  {/if}
</form>
<ConfirmCard
  bind:open={asking}
  question={w.confirm}
  line={w.lost}
  yes={w.throw}
  keep={w.keep}
  danger
  state={saving ? "busy" : "rest"}
  onyes={discard}
/>
