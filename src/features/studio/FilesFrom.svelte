<!-- Where a game's files come from, or those of one version players pick: GitHub or a .zip. Xbox Game Pass, studio.html#q-files -->
<script lang="ts">
  import { resolve } from "$app/paths";
  import { untrack } from "svelte";
  import ChoiceList from "../../lib/ui/ChoiceList.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import ListPick from "../../lib/ui/ListPick.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickVersionWords } from "../../lib/words/versions/index.ts";
  import { post, type Form, type Project } from "./answers.ts";
  import ZipUpload from "./versions/ZipUpload.svelte";

  let {
    form = $bindable(),
    projects,
    version,
    sending = $bindable(false),
    issue = $bindable(""),
  }: {
    form: Form;
    projects: Project[];
    /** The version players pick that a .zip is for. */ version?: string;
    /** A .zip is on its way. */ sending?: boolean;
    /** Why the branches didn't come. */ issue?: string;
  } = $props();
  const { studio: w, gameFiles: g, questions: q } = pickMakerWords(getWords().locale),
    { zip } = pickVersionWords(getWords().locale);
  let branches = $state<string[]>([]);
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
      })
      .catch(e => {
        if (!signal.aborted) issue = e.message;
      });
    return () => controller.abort();
  });
</script>

<div inert={sending}>
  <ChoiceList
    label={q.files(form.name)}
    bind:value={form.source}
    choices={[
      { value: "git", title: w.git, line: w.latest },
      { value: "zip", title: zip.computer, line: zip.hint },
    ]}
  />
</div>
{#if form.source === "zip"}
  <div class="group">
    <ZipUpload slug={form.slug} {version} bind:done={form.zip} bind:busy={sending} />
    <p class="hint">{zip.limit}</p>
  </div>
{:else}
  <div class="group">
    {#if !projects.length}
      <a data-sveltekit-reload href={resolve(`/make/github?game=${form.slug}`)}>{g.connect}</a>
    {:else}
      <h2>{g.project}</h2>
      {#if projects.length <= 5}
        <ChoiceList
          label={g.project}
          choices={projects.map(p => ({ value: p.fullName, title: p.fullName }))}
          bind:value={() => form.repoFullName, select}
        />
      {:else}
        <ListPick
          label={g.project}
          choices={projects.map(p => ({ value: p.fullName, label: p.fullName }))}
          value={form.repoFullName}
          onpick={select}
        />
      {/if}
      <a data-sveltekit-reload href={resolve(`/make/github?game=${form.slug}&install=1`)}>{g.install}</a>
    {/if}
  </div>
  {#if form.repoFullName}
    {#if issue}<FieldError text={issue} />{/if}
    <ListPick
      label={w.branch}
      choices={branches.map(value => ({ value, label: value }))}
      bind:value={form.repoBranch}
    />
    <TextField label={w.folder} bind:value={form.repoFolder} hint={w.root} />
  {/if}
{/if}
