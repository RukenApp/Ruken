<!-- Linktree address field, studio.html#q-name -->
<script lang="ts">
  import { untrack } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import TextField from "../../lib/ui/TextField.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { slugOf, slugProblem } from "../games/games.browser.ts";
  import { post, type Form } from "./answers.ts";

  let {
    form = $bindable(),
    slug,
    checking = $bindable(),
    as = "me",
  }: { form: Form; slug: string; checking: string; /** Whose a new game is. */ as?: string } = $props();
  const { questions: q, studio: w } = pickMakerWords(getWords().locale);
  let custom = $state(untrack(() => !!slug));
  let suggestion = $state("");
  let issue = $state("");

  $effect(() => {
    const value = form.slug;
    issue = "";
    suggestion = "";
    if (!form.draft || value === slug) {
      checking = value ? "free" : "";
      return;
    }
    if (slugProblem(value)) {
      issue = q.slug;
      checking = "failed";
      return;
    }
    checking = "checking";
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const result = await post<{ slug: string }>(
          "/api/make/new?as=" + as,
          { check: true, slug: value },
          w.failed,
          signal,
        );
        if (signal.aborted) return;
        checking = result.slug === value ? "free" : "taken";
        if (result.slug !== value) suggestion = result.slug;
      } catch (e) {
        if (signal.aborted) return;
        checking = "failed";
        issue = e instanceof Error ? e.message : w.failed;
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  });
</script>

<TextField
  label={w.name}
  bind:value={
    () => form.name,
    value => {
      form.name = value;
      if (!custom) form.slug = slugOf(value) ?? (value.trim() ? "game" : "");
    }
  }
  hint={w.letters([...form.name].length, 60)}
/>
<div class="group" aria-live="polite">
  {#if form.draft}
    <TextField
      label={w.slug}
      bind:value={
        () => form.slug,
        value => {
          custom = true;
          form.slug = value;
        }
      }
      hint={w.pageAddress(form.slug)}
    />
    {#if issue}<FieldError text={issue} />
    {:else if suggestion}
      <Button
        variant="quiet"
        onclick={() => {
          custom = true;
          form.slug = suggestion;
        }}
      >
        {q.taken(form.slug, suggestion)}
      </Button>
    {:else if checking}<strong>{checking === "free" ? q.free : w.checking}</strong>{/if}
  {:else}
    <strong>{w.pageAddress(slug)}</strong>
    <p>{q.fixed}</p>
  {/if}
</div>
