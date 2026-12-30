<!-- Steam discussion editor, Xbox Game Pass page. -->
<script lang="ts">
  import Button from "../../lib/ui/Button.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import TextArea from "../../lib/ui/TextArea.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickTalkWords } from "../../lib/words/talks/index.ts";
  import { writer, type Access, type Thread } from "./calls.browser.ts";
  let {
    slug,
    name,
    access,
    talk,
    onsaved,
    onsignin,
    initial,
  }: {
    slug: string;
    name: string;
    access: Access;
    talk?: Thread;
    onsaved: (id: string) => void;
    onsignin?: () => void;
    initial?: "no-title" | "posting" | "failed";
  } = $props();
  const w = pickTalkWords(getWords().locale);
  let title = $derived(talk?.title ?? ""),
    body = $derived(talk?.body ?? "");
  let phase = $derived(initial);
  const busy = $derived(phase === "posting");
  const save = writer((state, id) => {
    if (state === "done") onsaved(talk?.id ?? id!);
    else phase = state === "sending" ? "posting" : state;
  });
  function post() {
    if (!title.trim()) {
      phase = "no-title";
      return;
    }
    save(talk ? "/api/talks/" + talk.id : "/api/games/" + slug + "/talks", talk ? "PUT" : "POST", {
      title: title.trim(),
      body: body.trim() || null,
    });
  }
</script>

<main data-talk-form data-state={phase ?? (talk ? "changing" : "blank")}>
  <h1>{talk ? w.edit : w.start}</h1>
  {#if access === "signed-out"}<Button onclick={onsignin}>{w.signStart}</Button>
  {:else if access === "cant-yet"}<p>{w.playFirst(name)}</p>
  {:else}
    <TextField
      label={w.question}
      placeholder={w.name}
      bind:value={title}
      most={80}
      disabled={busy}
      error={phase === "no-title" ? w.missing : undefined}
      focusNow={phase === "no-title"}
      oninput={() => (phase = undefined)}
    />
    <TextArea
      label={w.body}
      placeholder={w.bodyPlaceholder}
      hint={w.bodyHint}
      bind:value={body}
      most={2000}
      rows={6}
      disabled={busy}
    />
    {#if phase === "failed"}<p role="alert">{w.failed}</p>{/if}
    <Button onclick={post} state={busy ? "busy" : phase === "failed" ? "failed" : "rest"} busyWord={w.posting}>
      {talk ? w.save : w.postTalk}
    </Button>
  {/if}
</main>

<style>
  main {
    display: grid;
    gap: var(--space-4);
    color: var(--pg-text);
    max-width: var(--talk-width);
    margin: auto;
    padding: var(--edge);
  }
  h1 {
    margin: 0;
    font: var(--weight-strong) var(--title-sm)/var(--line-tight) var(--font-text);
  }
</style>
