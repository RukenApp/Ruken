<!-- Xbox Game Pass, studio.html#check -->
<script lang="ts">
  import { invalidateAll } from "$app/navigation";
  import Button from "../../lib/ui/Button.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { post } from "./answers.ts";
  let {
    slug,
    seen,
    label,
    status = $bindable("rest"),
    disabled = false,
  }: {
    slug: string;
    /** The version this page shows. */ seen?: string | null;
    label: string;
    status?: string;
    disabled?: boolean;
  } = $props();
  const { studio: w } = pickMakerWords(getWords().locale);
  let problem = $state("");
  async function send() {
    status = "sending";
    problem = "";
    try {
      await post("/api/make/" + slug + "/send", { seen }, w.mediaFailed);
      status = "waiting";
      location.assign("/make/" + slug);
    } catch (e) {
      problem = e instanceof Error ? e.message : w.mediaFailed;
      // A copy of its files that was refused is a change too, so the page shows the newest before they try again.
      if (seen !== undefined) await invalidateAll();
      status = "failed";
    }
  }
</script>

{#if problem}<FieldError text={problem} />{/if}
<Button
  wide
  state={disabled ? "disabled" : status === "sending" || status === "waiting" ? "busy" : "rest"}
  onclick={send}
>
  {label}
</Button>
