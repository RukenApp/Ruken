<!-- One question about a version players pick: what it's called and who it's for, where its files come from, or what's in it. Without
     a version it adds one. Xbox Game Pass, studio.html#q-files.edition -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import ChoiceList from "../../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import { giveLostFocus } from "../../../lib/ui/give-focus.ts";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickEditionWords } from "../../../lib/words/editions/index.ts";
  import { pickMakerWords } from "../../../lib/words/maker/index.ts";
  import { ageFrom } from "../../games/games.browser.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import { answers, post, type Project } from "../answers.ts";
  import ContentQuestion from "../ContentQuestion.svelte";
  import FilesFrom from "../FilesFrom.svelte";
  import type { EditionStep, MyEdition } from "./edition.ts";
  import "../studio.css";
  import { together } from "../../../lib/words/together.ts";

  let {
    visit = (path: string, instead = false) => (instead ? location.replace(path) : location.assign(path)),
    slug,
    name: game,
    room,
    step,
    edition = null,
    projects = [],
    grown = false,
    sample = "",
  }: {
    /** `instead` leaves this page out of the way back. */ visit?: (path: string, instead?: boolean) => void;
    slug: string;
    /** The game's. */ name: string;
    /** Where the list of them is. */ room: string;
    step: EditionStep;
    /** Null for a new one. */ edition?: MyEdition | null;
    projects?: Project[];
    /** Whether its maker may have one for grown-ups. */ grown?: boolean;
    /** For the catalogue: what went wrong. */ sample?: string;
  } = $props();
  const { locale } = getWords(),
    { add: w, page, card, wrong } = pickEditionWords(locale),
    { studio } = pickMakerWords(locale);
  const was = untrack(() => edition);
  let name = $state(was?.name ?? ""),
    line = $state(was?.line ?? ""),
    who = $state(was ? (was.adults ? "adults" : "everyone") : "");
  let form = $state(
    answers({
      slug: untrack(() => slug),
      name: was?.name ?? "",
      source: was?.files.zip ? "zip" : "git",
      zip: was?.files.zip && was.files.size ? { name: was.files.zip } : null,
      repoFullName: was?.files.repo ?? "",
      repoBranch: was?.files.branch ?? "",
      repoFolder: was?.files.folder ?? "",
      contentAnswers: was?.content ?? undefined,
      contentNote: was?.note ?? "",
    }),
  );
  const home = $derived(edition ? "/make/" + slug + "/versions/" + edition.code : room),
    api = $derived("/api/make/" + slug + "/editions");
  const title = $derived(
    !edition ? w.title : step === "words" ? page.words : step === "files" ? page.files : page.ages,
  );
  const age = $derived(ageFrom(form.contentAnswers));
  /** Why these answers can't be this version's, said before they are saved. */
  const mismatch = $derived(
    step !== "ages" || !edition || age === "refused" || (age === "age_18") === edition.adults
      ? ""
      : edition.adults
        ? wrong.young
        : wrong.old,
  );
  const untouched = JSON.stringify(untrack(() => form.contentAnswers)),
    touched = $derived(JSON.stringify(form.contentAnswers) !== untouched);
  const zipped = $derived(step === "files" && form.source === "zip");
  let busy = $state(false),
    uploading = $state(false),
    issue = $state(""),
    problem = $state(untrack(() => sample)),
    heading = $state<HTMLElement>();
  const ready = $derived(
    !uploading &&
      (step === "words"
        ? !!name.trim() && !!line.trim() && !!who
        : step === "files"
          ? zipped
            ? !!form.zip
            : !!form.repoFullName && !!form.repoBranch
          : age !== "refused" && !mismatch),
  );
  // What was wrong goes as soon as they change something.
  let first = true;
  $effect(() => {
    void [name, line, who, $state.snapshot(form)];
    if (first) first = false;
    else problem = "";
  });

  async function save() {
    if (busy || !ready) return;
    const held = document.activeElement as HTMLElement | null;
    busy = true;
    problem = "";
    try {
      if (!edition) {
        const { code } = await post<{ code: string }>(api, { name, line, adults: who === "adults" }, page.failed);
        return visit("/make/" + slug + "/versions/" + code, true);
      }
      // A .zip is this version's as soon as it is here.
      if (step === "files") {
        if (!zipped)
          await post(
            api + "/" + edition.code + "/files",
            { repoFullName: form.repoFullName, repoBranch: form.repoBranch, repoFolder: form.repoFolder },
            page.failed,
          );
      } else
        await post(
          api + "/" + edition.code,
          step === "words" ? { name, line } : { content: form.contentAnswers, note: form.contentNote },
          page.failed,
          undefined,
          "PATCH",
        );
      visit(home, true);
    } catch (error) {
      problem = error instanceof Error ? error.message : page.failed;
      busy = false;
      // What had the focus was shut away while it saved.
      await giveLostFocus(() => (held?.isConnected && held !== document.body ? held : heading));
    }
  }
</script>

<RoomTop onback={() => visit(home)} say={studio.back} inert={busy || uploading} />
<form
  class="studio question rk-solid"
  data-edition-question={edition ? step : "add"}
  data-state={busy ? "saving" : problem ? "failed" : ready ? "ready" : "blank"}
  onsubmit={event => {
    event.preventDefault();
    void save();
  }}
>
  <div class="group">
    <h1 bind:this={heading} tabindex="-1">{title}</h1>
    <span class="hint">{edition ? edition.name : game}</span>
  </div>
  <div class="stack" inert={busy}>
    {#if step === "words"}
      <TextField label={w.name} bind:value={name} hint={together(w.nameHint, studio.letters([...name].length, 40))} />
      <TextField label={w.line} bind:value={line} hint={together(w.lineHint, studio.letters([...line].length, 60))} />
      {#if edition}<p class="hint">{edition.adults ? w.adultsLine : w.everyoneLine}</p>
      {:else}
        <div class="group">
          <h2>{w.who}</h2>
          <ChoiceList
            label={w.who}
            bind:value={who}
            choices={[
              { value: "everyone", title: w.everyone, line: w.everyoneLine },
              { value: "adults", title: w.adults, line: grown ? w.adultsLine : w.young, off: !grown },
            ]}
          />
        </div>
      {/if}
    {:else if step === "files"}
      <FilesFrom bind:form {projects} version={edition?.code} bind:sending={uploading} bind:issue />
    {:else}
      <ContentQuestion bind:form />
      {#if mismatch && (edition?.content || touched)}<FieldError text={mismatch} />{:else if edition?.adults}<p
          class="hint"
        >
          {card.must}
        </p>{/if}
    {/if}
  </div>
  {#if problem}<FieldError text={problem} />{/if}
  <div class="split">
    <Button variant="plain" state={busy || uploading ? "disabled" : "rest"} onclick={() => visit(home)}>
      {studio.cancel}
    </Button>
    <Button
      type="submit"
      state={busy ? "busy" : ready ? "rest" : "disabled"}
      busyWord={step === "files" && !zipped ? page.getting : studio.saving}
    >
      {!edition ? w.go : step === "files" && !zipped ? page.get : page.save}
    </Button>
  </div>
</form>
