<!-- Xbox Game Pass, studio.html#r-version -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../../lib/ui/Button.svelte";
  import FieldError from "../../../lib/ui/FieldError.svelte";
  import Switch from "../../../lib/ui/Switch.svelte";
  import TextArea from "../../../lib/ui/TextArea.svelte";
  import TextField from "../../../lib/ui/TextField.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickVersionWords } from "../../../lib/words/versions/index.ts";
  import { post, type Zip } from "../answers.ts";
  import ZipUpload from "./ZipUpload.svelte";
  import { called, type VersionRow } from "./called.ts";
  import RoomTop from "../../shell/RoomTop.svelte";
  import "../studio.css";

  let {
    visit = (path: string) => location.assign(path),
    slug,
    name,
    live,
    next,
    git,
    zip = null,
    now = Date.now(),
    status = "rest",
    words = false,
  }: {
    visit?: (path: string) => void;
    slug: string;
    name: string;
    /** The version players have. */ live: VersionRow | null;
    /** What the new one is called. */ next: string;
    /** What is newest on GitHub: "failed" when it didn't answer, and null when the files come in a .zip. */
    git: { title: string | null; at: string } | "failed" | null;
    /** A .zip that is here and wasn't sent for a check yet. */ zip?: Zip | null;
    now?: number;
    /** For the catalogue. */ status?: "rest" | "sending" | "failed";
    words?: boolean;
  } = $props();
  const { send: w } = pickVersionWords(getWords().locale);
  const base = $derived("/make/" + slug);
  const said = untrack(() => (git && git !== "failed" ? git.title : null)) ?? "";
  let done = $state(untrack(() => zip)),
    going = $state(false);
  let posts = $state(!!said),
    editing = $state(untrack(() => words) || !said);
  let title = $state([...said].slice(0, 60).join("")),
    body = $state(said);
  let at = $state(untrack(() => status)),
    problem = $state(untrack(() => status) === "failed" ? w.failed : "");
  const ready = $derived((git !== null || !!done) && !going);

  async function send() {
    if (!ready || at === "sending") return;
    at = "sending";
    problem = "";
    try {
      await post("/api/make/" + slug + "/versions/new", { post: posts ? { title, body } : null }, w.failed);
      visit(base + "/versions");
    } catch (error) {
      problem = error instanceof Error ? error.message : w.failed;
      at = "failed";
    }
  }
</script>

<RoomTop href={base} label={name} />
<form
  id="r-version"
  class="studio rk-solid"
  data-state={at === "rest" ? "ready" : at}
  onsubmit={event => {
    event.preventDefault();
    void send();
  }}
>
  <h1>{w.title}</h1>
  <p class="hint">{w.line}</p>
  <div class="stack" inert={at === "sending"}>
    <div class="panel sheet">
      {#if live}<div class="group"><span class="hint">{w.have}</span><b>{called(live, getWords().locale)}</b></div>{/if}
      {#if git === "failed"}<p class="hint">{w.git}</p>
      {:else if git}
        <div class="group">
          <span class="hint">{w.newest(next)}</span><b>
            {w.ago(now - Date.parse(git.at)) + (git.title ? ` · "${git.title}"` : "")}
          </b>
        </div>
      {:else}<p class="hint">{w.noGit(next)}</p>{/if}
    </div>
    {#if !git}<ZipUpload {slug} bind:done bind:busy={going} />{/if}
    <div class="panel group">
      <Switch title={w.post} line={posts ? w.postLine : undefined} bind:checked={posts} />
      {#if posts && editing}
        <TextField label={w.postTitle} bind:value={title} hint={w.letters([...title].length, 60)} />
        <TextArea label={w.body} bind:value={body} hint={w.letters([...body].length, 500)} rows={3} />
      {:else if posts}
        <p class="says">"{title}"</p>
        <div><Button variant="link" onclick={() => (editing = true)}>{w.change}</Button></div>
      {/if}
    </div>
  </div>
  {#if problem}<FieldError text={problem} />{/if}
  <Button type="submit" wide state={at === "sending" ? "busy" : ready ? "rest" : "disabled"} busyWord={w.sending}>
    {at === "failed" ? w.retry : w.send}
  </Button>
</form>

<style>
  .sheet > .group + .group {
    padding-top: var(--space-4);
    border-top: var(--thin-line) solid var(--wash);
  }
  .says {
    padding: var(--space-3);
    border-radius: var(--radius-box);
    background: var(--felt);
    overflow-wrap: anywhere;
  }
</style>
