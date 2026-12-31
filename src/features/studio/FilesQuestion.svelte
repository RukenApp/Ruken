<!-- Xbox Game Pass, studio.html#q-files -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { hides } from "../../lib/ui/hides.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickTryWords } from "../../lib/words/tries/index.ts";
  import { guides } from "../../lib/guides.ts";
  import Icon from "../../lib/ui/Icon.svelte";
  import FilesFrom from "./FilesFrom.svelte";
  import EditionList from "./versions/EditionList.svelte";
  import type { MyEdition } from "./versions/edition.ts";
  import { chips, type Form, type Project } from "./answers.ts";

  let {
    form = $bindable(),
    projects,
    editions,
    saving,
    copied,
    problem,
    sending = $bindable(false),
  }: {
    form: Form;
    /** A .zip is on its way. */ sending?: boolean;
    projects: Project[];
    /** The versions players pick beside this one. Null when they didn't load, and nothing where there can be none. */ editions?:
      MyEdition[] | null;
    saving: boolean;
    copied: boolean;
    problem: string;
  } = $props();
  const { studio: w, gameFiles: g, questions: q } = pickMakerWords(getWords().locale),
    t = pickTryWords(getWords().locale);
  let issue = $state("");
  const guide = $derived(form.madeWith in guides ? guides[form.madeWith as keyof typeof guides] : undefined);
  const tools = $derived(
    chips(q.tools).filter(({ value }) => value !== "unreal" || form.madeWith === "unreal" || !hides("unreal")),
  );
  const help = $derived("/help/" + (guide ?? "topic/making"));
  const status = $derived(
    form.source === "zip"
      ? "zip"
      : saving
        ? "copying"
        : issue
          ? "failed"
          : problem
            ? "refused"
            : copied
              ? "copied"
              : !projects.length
                ? "not-linked"
                : form.repoFullName
                  ? "pick-branch"
                  : "pick-project",
  );
</script>

<div class="stack" data-files="" data-state={status}>
  <FilesFrom bind:form {projects} bind:sending bind:issue />
  <div class="group">
    <h2>{q.madeWith}</h2>
    <Chips label={q.madeWith} chips={tools} value={[form.madeWith]} onpick={id => (form.madeWith = id)} />
    {#if form.madeWith}
      <p class="hint">{q.hints[form.madeWith as keyof typeof q.hints]}</p>
      <!-- In a tab of its own, so nothing they typed here is lost. -->
      <a target="_blank" rel="noopener" href={resolve(help)}>{guide ? t.guide : t.askUs}<Icon name="next" /></a>
    {/if}
  </div>
  <TextArea label={w.sites(form.name)} bind:value={form.hosts} hint={w.hosts} rows={2} />
  {#if form.source === "zip"}<!-- The .zip says itself how it went. -->
  {:else if saving || copied}<strong role="status">{saving ? g.copying : g.copied}</strong>
  {:else if problem}<div class="group"><strong>{g.refused}</strong><FieldError text={problem} /></div>{/if}
  {#if editions !== undefined && form.slug}
    <EditionList
      slug={form.slug}
      {editions}
      from={form.source === "git" && form.repoFullName ? form.repoBranch || null : undefined}
    />
  {/if}
</div>
