<!-- Xbox Game Pass, studio.html#q-files -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { untrack } from "svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import ListPick from "../../lib/ui/ListPick.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import Chips from "../../lib/ui/Chips.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickVersionWords } from "../../lib/words/versions/index.ts";
  import ZipUpload from "./versions/ZipUpload.svelte";
  import { pickTryWords } from "../../lib/words/tries/index.ts";
  import { guides } from "../../lib/guides.ts";
  import Icon from "../../lib/ui/Icon.svelte";
  import { chips, post, type Form, type Project } from "./answers.ts";

  let { form = $bindable(), projects, saving, copied, problem, sending = $bindable(false) }: {
    form: Form; /** A .zip is on its way. */ sending?: boolean; projects: Project[]; saving: boolean; copied: boolean; problem: string;
  } = $props();
  const { studio: w, gameFiles: g, questions: q } = pickMakerWords(getWords().locale), t = pickTryWords(getWords().locale);
  const { zip } = pickVersionWords(getWords().locale);
  let branches = $state<string[]>([]);
  let issue = $state("");
  const guide = $derived(form.madeWith in guides ? guides[form.madeWith as keyof typeof guides] : undefined);
  const help = $derived("/help/" + (guide ?? "topic/making"));
  const status = $derived(form.source === "zip" ? "zip" : saving ? "copying" : issue ? "failed" : problem ? "refused" : copied ? "copied" :
    !projects.length ? "not-linked" : form.repoFullName ? "pick-branch" : "pick-project");
  function select(repo: string) {
    form.repoFullName = repo;
    form.repoBranch = projects.find(p => p.fullName === repo)?.defaultBranch ?? "";
  }

  $effect(() => {
    const repo = form.repoFullName;
    if (!repo) return;
    const controller = new AbortController();
    const { signal } = controller;
    const current = untrack(() => form.repoBranch);
    branches = current ? [current] : [];
    issue = "";
    post<string[]>("/api/make/" + form.slug + "/branches", { repo }, g.unavailable, signal)
      .then(result => {
        if (signal.aborted) return;
        branches = result;
        if (!branches.includes(current)) form.repoBranch = branches[0] ?? "";
        if (!branches.length) issue = g.noBranch;
      }).catch(e => { if (!signal.aborted) issue = e.message; });
    return () => controller.abort();
  });
</script>

<div class="stack" data-files="" data-state={status}>
  <div inert={sending}>
    <ChoiceList label={q.files(form.name)} bind:value={form.source}
      choices={[{ value: "git", title: w.git, line: w.latest }, { value: "zip", title: zip.computer, line: zip.hint }]} />
  </div>
  {#if form.source === "zip"}
    <div class="group"><ZipUpload slug={form.slug} bind:done={form.zip} bind:busy={sending} /><p class="hint">{zip.limit}</p></div>
  {:else}
  <div class="group">
    {#if !projects.length}
      <a data-sveltekit-reload href={resolve(`/make/github?game=${form.slug}`)}>{g.connect}</a>
    {:else}
      <h2>{g.project}</h2>
      {#if projects.length <= 5}
        <ChoiceList label={g.project} choices={projects.map(p => ({ value: p.fullName, title: p.fullName }))}
          bind:value={() => form.repoFullName, select} />
      {:else}
        <ListPick label={g.project} choices={projects.map(p => ({ value: p.fullName, label: p.fullName }))}
          value={form.repoFullName} onpick={select} />
      {/if}
      <a data-sveltekit-reload href={resolve(`/make/github?game=${form.slug}&install=1`)}>{g.install}</a>
    {/if}
  </div>
  {#if form.repoFullName}
    {#if issue}<FieldError text={issue} />{/if}
    <ListPick label={w.branch} choices={branches.map(value => ({ value, label: value }))} bind:value={form.repoBranch} />
    <TextField label={w.folder} bind:value={form.repoFolder} hint={w.root} />
  {/if}
  {/if}
  <div class="group">
    <h2>{q.madeWith}</h2>
    <Chips label={q.madeWith} chips={chips(q.tools)} value={[form.madeWith]} onpick={id => form.madeWith = id} />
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
</div>
